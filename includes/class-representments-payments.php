<?php
/**
 * Reads and writes WooPayments through its own REST routes, in process. These
 * routes are the ones its dashboard uses. Nothing here touches another plugin's
 * stored credentials.
 *
 * @package Representments
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

/** WooPayments access. */
class Representments_Payments {

	const NS            = '/wc/v3/payments/';
	const MAX_DETAILS   = 50;
	const REPORT_PAGES  = 40;
	const REPORT_PERPAGE = 100;

	/**
	 * The WooPayments (Stripe) account id, which names the store when its URL
	 * changes. Empty when it cannot be read. Read through WooPayments' own
	 * account service; unverified on a live install.
	 */
	public static function account_id(): string {
		if ( ! self::active() || ! method_exists( 'WC_Payments', 'get_account_service' ) ) {
			return '';
		}
		try {
			$service = WC_Payments::get_account_service();
			$id      = is_object( $service ) && method_exists( $service, 'get_stripe_account_id' ) ? (string) $service->get_stripe_account_id() : '';
		} catch ( Throwable $e ) {
			$id = '';
		}
		return preg_match( '/^acct_[A-Za-z0-9]+$/', $id ) ? $id : '';
	}

	/** Whether WooPayments is active here. */
	public static function active(): bool {
		return class_exists( 'WC_Payments' );
	}

	/**
	 * Whether the WooCommerce Stripe Gateway plugin is active here. Its
	 * chargebacks live in the merchant's Stripe account, which the plugin does
	 * not read, so the screens point the merchant to the Stripe app instead.
	 * Reads only what WordPress already loaded: no request is made.
	 */
	public static function stripe_gateway_active(): bool {
		if ( class_exists( 'WC_Stripe' ) ) {
			return true;
		}
		$file = 'woocommerce-gateway-stripe/woocommerce-gateway-stripe.php';
		if ( in_array( $file, (array) get_option( 'active_plugins', array() ), true ) ) {
			return true;
		}
		return is_multisite() && isset( ( (array) get_site_option( 'active_sitewide_plugins', array() ) )[ $file ] );
	}

	/**
	 * One in-process request.
	 *
	 * @param string $method HTTP method.
	 * @param string $route  Route after /wc/v3/payments/.
	 * @param array  $params Parameters.
	 * @param array  $files  File parameters.
	 * @return array|WP_Error
	 */
	private static function call( string $method, string $route, array $params = array(), array $files = array() ) {
		$actor_needed = 0 === get_current_user_id();
		if ( $actor_needed ) {
			// Cron has no user. WooPayments' routes check manage_woocommerce, so a
			// scheduled read runs as whoever connected the site, and only while that
			// user still exists and still holds manage_woocommerce.
			$actor = (int) get_option( 'representments_actor_user_id', 0 );
			if ( $actor <= 0 || ! user_can( $actor, 'manage_woocommerce' ) ) {
				return new WP_Error( 'representments_no_actor', __( 'The user who connected this store can no longer manage WooCommerce. Reconnect from the Chargebacks page.', 'representments' ) );
			}
			wp_set_current_user( $actor );
		}
		$request = new WP_REST_Request( $method, self::NS . $route );
		foreach ( $params as $key => $value ) {
			$request->set_param( $key, $value );
		}
		if ( $files ) {
			$request->set_file_params( $files );
		}
		try {
			$response = rest_do_request( $request );
		} catch ( Throwable $e ) {
			// WooPayments throws on a request it rejects, rather than returning an error.
			$response = new WP_Error( 'representments_wcpay_threw', $e->getMessage() );
		}
		if ( $actor_needed ) {
			wp_set_current_user( 0 );
		}
		if ( is_wp_error( $response ) ) {
			return $response;
		}
		if ( $response->is_error() ) {
			return $response->as_error();
		}
		$data = $response->get_data();
		return is_array( $data ) ? $data : array();
	}

	/**
	 * Every dispute's summary row.
	 *
	 * @return array|WP_Error
	 */
	public static function list_disputes() {
		$out = array();
		for ( $page = 1; $page <= 10; $page++ ) {
			$rows = self::call(
				'GET',
				'disputes',
				array(
					'page'     => $page,
					'per_page' => 100,
					'sort'      => 'created',
					'direction' => 'desc',
				)
			);
			if ( is_wp_error( $rows ) ) {
				return $rows;
			}
			$data = isset( $rows['data'] ) && is_array( $rows['data'] ) ? $rows['data'] : array();
			$out  = array_merge( $out, $data );
			if ( count( $data ) < 100 ) {
				break;
			}
		}
		return $out;
	}

	/**
	 * One dispute in full, with its charge and order.
	 *
	 * @param string $id Dispute id.
	 * @return array|WP_Error
	 */
	public static function get_dispute( string $id ) {
		return self::call( 'GET', 'disputes/' . rawurlencode( $id ) );
	}

	/**
	 * Full dispute objects, newest first, up to the cap. Cached for an hour,
	 * because each one is a remote call.
	 *
	 * @param bool $fresh Skip the cache.
	 * @return array|WP_Error
	 */
	public static function disputes_detailed( bool $fresh = false ) {
		$cached = $fresh ? false : get_transient( 'representments_disputes_cache' );
		if ( is_array( $cached ) ) {
			return $cached;
		}
		$rows = self::list_disputes();
		if ( is_wp_error( $rows ) ) {
			return $rows;
		}
		// Open disputes first, newest first within each group, so the cap only ever drops closed ones.
		usort(
			$rows,
			function ( $a, $b ) {
				$open = function ( $r ) {
					return in_array( (string) ( $r['status'] ?? '' ), array( 'needs_response', 'warning_needs_response' ), true ) ? 0 : 1;
				};
				return array( $open( $a ), -strtotime( (string) ( $a['created'] ?? '' ) ) ) <=> array( $open( $b ), -strtotime( (string) ( $b['created'] ?? '' ) ) );
			}
		);
		$out = array();
		foreach ( array_slice( $rows, 0, self::MAX_DETAILS ) as $row ) {
			$id = isset( $row['dispute_id'] ) ? (string) $row['dispute_id'] : ( isset( $row['id'] ) ? (string) $row['id'] : '' );
			if ( '' === $id ) {
				continue;
			}
			$full = self::get_dispute( $id );
			if ( ! is_wp_error( $full ) ) {
				$out[] = $full;
			}
		}
		set_transient( 'representments_disputes_cache', $out, HOUR_IN_SECONDS );
		return $out;
	}

	/**
	 * Settled card sales per month, aggregated here so no row leaves this function.
	 *
	 * Settled means the deposit date, the same definition the engine uses on
	 * Stripe. Non-card sources count toward nothing.
	 *
	 * @param string[] $months Months as YYYY-MM.
	 * @return array|WP_Error
	 */
	public static function monthly_volumes( array $months ) {
		sort( $months );
		$totals = array();
		foreach ( $months as $month ) {
			$totals[ $month ] = array(
				'month'              => $month,
				'settledCount'       => 0,
				'settledAmountCents' => 0,
				'byNetwork'          => array(),
			);
		}
		$after = $months[0] . '-01 00:00:00';
		for ( $page = 1; $page <= self::REPORT_PAGES; $page++ ) {
			$rows = self::call(
				'GET',
				'reports/transactions',
				array(
					'page'       => $page,
					'per_page'   => self::REPORT_PERPAGE,
					'type'       => 'charge',
					'date_after' => $after,
				)
			);
			if ( is_wp_error( $rows ) ) {
				return $rows;
			}
			foreach ( $rows as $row ) {
				self::add_row( $totals, is_array( $row ) ? $row : array() );
			}
			if ( count( $rows ) < self::REPORT_PERPAGE ) {
				break;
			}
		}
		return array_values( $totals );
	}

	/**
	 * Adds one report row to the month it settled in.
	 *
	 * @param array $totals Totals by month.
	 * @param array $row    Report row.
	 */
	private static function add_row( array &$totals, array $row ): void {
		$settled = isset( $row['deposit_date'] ) ? (string) $row['deposit_date'] : '';
		$month   = substr( $settled, 0, 7 );
		$brand   = strtolower( (string) ( $row['payment_method']['type'] ?? '' ) );
		$map     = array(
			'visa'             => 'visa',
			'mastercard'       => 'mastercard',
			'american express' => 'amex',
			'amex'             => 'amex',
			'discover'         => 'discover',
		);
		if ( ! isset( $totals[ $month ] ) || ! isset( $map[ $brand ] ) ) {
			return;
		}
		$network = $map[ $brand ];
		++$totals[ $month ]['settledCount'];
		$totals[ $month ]['settledAmountCents'] += (int) ( $row['amount'] ?? 0 );
		$totals[ $month ]['byNetwork'][ $network ] = ( $totals[ $month ]['byNetwork'][ $network ] ?? 0 ) + 1;
	}

	/**
	 * How many early fraud warnings are active. Null when the read fails, because
	 * a failed read is not zero.
	 *
	 * @return int|null
	 */
	public static function active_fraud_warnings() {
		$rows = self::call( 'GET', 'early_fraud_warnings/active' );
		if ( is_wp_error( $rows ) ) {
			return null;
		}
		return isset( $rows['data'] ) && is_array( $rows['data'] ) ? count( $rows['data'] ) : count( $rows );
	}

	/**
	 * Uploads the response file.
	 *
	 * @param string $path     Temp file path.
	 * @param string $filename File name.
	 * @return string|WP_Error File id.
	 */
	public static function upload_evidence( string $path, string $filename ) {
		$file = self::call(
			'POST',
			'file',
			array( 'purpose' => 'dispute_evidence' ),
			array(
				'file' => array(
					'name'     => $filename,
					'type'     => 'application/pdf',
					'tmp_name' => $path,
					'error'    => 0,
					'size'     => filesize( $path ),
				),
			)
		);
		if ( is_wp_error( $file ) ) {
			return $file;
		}
		if ( empty( $file['id'] ) ) {
			return new WP_Error( 'representments_upload_failed', __( 'WooPayments returned no file id.', 'representments' ) );
		}
		return (string) $file['id'];
	}

	/**
	 * Submits the response to the card network. This cannot be undone or repeated.
	 *
	 * @param string $id       Dispute id.
	 * @param array  $evidence Evidence fields.
	 * @return array|WP_Error
	 */
	public static function submit( string $id, array $evidence ) {
		return self::call(
			'POST',
			'disputes/' . rawurlencode( $id ),
			array(
				'dispute_id' => $id,
				'evidence'   => $evidence,
				'submit'     => true,
				'metadata'   => array(),
			)
		);
	}
}
