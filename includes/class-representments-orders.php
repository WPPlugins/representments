<?php
/**
 * The store's own records: average order value, the facts behind a dispute, and
 * the orders the fraud checks read.
 *
 * @package Representments
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

/** WooCommerce order reads. HPOS-safe: everything goes through wc_get_orders. */
class Representments_Orders {

	const ATV_DAYS = 90;
	const ATV_MAX  = 1000;

	/**
	 * Average order value over 90 days, in the store's currency. Null with no history.
	 *
	 * @return float|null
	 */
	public static function average_order_value() {
		$orders = wc_get_orders(
			array(
				'limit'        => self::ATV_MAX,
				'status'       => array( 'wc-processing', 'wc-completed' ),
				'date_created' => '>' . ( time() - self::ATV_DAYS * DAY_IN_SECONDS ),
				'type'         => 'shop_order',
				'return'       => 'objects',
			)
		);
		if ( empty( $orders ) ) {
			return null;
		}
		$total = 0.0;
		foreach ( $orders as $order ) {
			$total += (float) $order->get_total();
		}
		return round( $total / count( $orders ), 2 );
	}

	/**
	 * The order WooPayments charged, found by the charge or payment intent it
	 * stored on the order. Never by the display number, which a sequential-number
	 * plugin makes differ from the order id.
	 *
	 * @param array $dispute Dispute object from WooPayments.
	 * @return WC_Order|null
	 */
	public static function order_for_dispute( array $dispute ) {
		$charge = $dispute['charge'] ?? '';
		$charge = is_array( $charge ) ? (string) ( $charge['id'] ?? '' ) : (string) $charge;
		$intent = $dispute['payment_intent'] ?? ( is_array( $dispute['charge'] ?? null ) ? ( $dispute['charge']['payment_intent'] ?? '' ) : '' );
		$intent = is_array( $intent ) ? (string) ( $intent['id'] ?? '' ) : (string) $intent;
		foreach ( array( '_charge_id' => $charge, '_intent_id' => $intent ) as $key => $value ) {
			if ( '' === $value ) {
				continue;
			}
			$found = wc_get_orders(
				array(
					'limit'      => 1,
					'meta_key'   => $key, // phpcs:ignore WordPress.DB.SlowDBQuery.slow_db_query_meta_key
					'meta_value' => $value, // phpcs:ignore WordPress.DB.SlowDBQuery.slow_db_query_meta_value
				)
			);
			if ( ! empty( $found ) && $found[0] instanceof WC_Order ) {
				return $found[0];
			}
		}
		return null;
	}

	/**
	 * The facts the order holds for one dispute. Empty when the order is gone.
	 *
	 * @param array $dispute Dispute object from WooPayments.
	 * @return array
	 */
	public static function facts_for_dispute( array $dispute ): array {
		$order = self::order_for_dispute( $dispute );
		if ( ! $order instanceof WC_Order ) {
			return array();
		}
		$customer_id = (int) $order->get_customer_id();
		$facts       = array(
			'orderNumber' => (string) $order->get_order_number(),
			'orderId'     => (string) $order->get_id(),
			'purchaseIp'  => (string) $order->get_customer_ip_address(),
			'lineItems'   => self::line_items( $order ),
			'fulfilments' => self::fulfilments( $order ),
		);
		if ( $customer_id > 0 ) {
			$facts['customerId'] = (string) $customer_id;
			$customer            = new WC_Customer( $customer_id );
			$created             = $customer->get_date_created();
			if ( $created ) {
				$facts['customerCreatedDate'] = $created->date( 'Y-m-d' );
			}
		}
		return array_filter( $facts );
	}

	/**
	 * What each chargeback carries for the product and repeat-customer views:
	 * up to five product titles, and a customer key hashed here on the site
	 * from the customer's id, or the billing email when there is no id. The
	 * browser reads these on the free screens and the paid read sends them to
	 * the server. That same paid read also sends recent orders with the raw
	 * customer id and checkout IP (for_detection), so the customer id does
	 * leave the site. The key is an HMAC keyed by this site's id, so the same
	 * shopper at two stores gets unrelated keys.
	 *
	 * @param array $dispute Dispute object from WooPayments.
	 * @return array
	 */
	public static function stage0_facts( array $dispute ): array {
		$order = self::order_for_dispute( $dispute );
		if ( ! $order instanceof WC_Order ) {
			return array();
		}
		$titles = array();
		foreach ( $order->get_items() as $item ) {
			$title = trim( (string) $item->get_name() );
			if ( '' !== $title ) {
				$titles[] = $title;
			}
			if ( count( $titles ) >= 5 ) {
				break;
			}
		}
		$customer_id = (int) $order->get_customer_id();
		$email       = strtolower( trim( (string) $order->get_billing_email() ) );
		$ref         = $customer_id > 0 ? 'id:' . $customer_id : ( '' !== $email ? 'email:' . $email : '' );
		$facts       = array( 'products' => $titles );
		if ( '' !== $ref ) {
			$facts['customerKey'] = substr( hash_hmac( 'sha256', $ref, 'rr-customer-key:v1:' . Representments_Store::site_id() ), 0, 32 );
		}
		return $facts;
	}

	/**
	 * Items on the order.
	 *
	 * @param WC_Order $order Order.
	 * @return array
	 */
	private static function line_items( WC_Order $order ): array {
		$out = array();
		foreach ( $order->get_items() as $item ) {
			$quantity = (int) $item->get_quantity();
			if ( $quantity < 1 ) {
				continue;
			}
			$out[] = array(
				'title'           => (string) $item->get_name(),
				'quantity'        => $quantity,
				'unitAmountMinor' => (int) round( (float) $item->get_total() / $quantity * ( 10 ** wc_get_price_decimals() ) ),
			);
		}
		return $out;
	}

	/**
	 * Tracking, from the two named sources: the Shipment Tracking extension's
	 * order meta, then core fulfillment meta. A tracking number without a known
	 * delivery reads as in transit; only a recorded delivery reads as delivered.
	 *
	 * @param WC_Order $order Order.
	 * @return array
	 */
	private static function fulfilments( WC_Order $order ): array {
		$out   = array();
		$items = $order->get_meta( '_wc_shipment_tracking_items', true );
		if ( is_array( $items ) ) {
			foreach ( $items as $item ) {
				$number  = isset( $item['tracking_number'] ) ? (string) $item['tracking_number'] : '';
				$carrier = (string) ( $item['tracking_provider'] ?? ( $item['custom_tracking_provider'] ?? '' ) );
				if ( '' !== $number && '' !== $carrier ) {
					$out[] = array(
						'carrier'        => $carrier,
						'trackingNumber' => $number,
						'status'         => 'in_transit',
					);
				}
			}
		}
		$number  = (string) $order->get_meta( '_tracking_number', true );
		$carrier = (string) $order->get_meta( '_tracking_provider', true );
		if ( ! $out && '' !== $number && '' !== $carrier ) {
			$out[] = array(
				'carrier'        => $carrier,
				'trackingNumber' => $number,
				'status'         => 'in_transit',
			);
		}
		return $out;
	}

	/**
	 * Recent orders for the fraud checks, in the engine's shape.
	 *
	 * @param int $days Days back.
	 * @return array
	 */
	public static function for_detection( int $days = 30 ): array {
		$orders = wc_get_orders(
			array(
				'limit'        => 500,
				'date_created' => '>' . ( time() - $days * DAY_IN_SECONDS ),
				'type'         => 'shop_order',
				'return'       => 'objects',
			)
		);
		$out = array();
		foreach ( $orders as $order ) {
			$created = $order->get_date_created();
			$out[]   = array(
				'orderId'               => (string) $order->get_id(),
				'createdAt'             => $created ? $created->date( 'c' ) : '',
				'amountCents'           => (int) round( (float) $order->get_total() * 100 ),
				'customerId'            => $order->get_customer_id() ? (string) $order->get_customer_id() : null,
				'clientIp'              => $order->get_customer_ip_address() ?: null,
				'riskLevel'             => null,
				'riskRecommendation'    => null,
				'cancelledAsFraud'      => false,
				'customerPriorDisputes' => 0,
				'gateways'              => array_filter( array( (string) $order->get_payment_method() ) ),
			);
		}
		return $out;
	}
}
