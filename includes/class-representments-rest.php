<?php
/**
 * The plugin's REST routes. Everything but the connect callback needs
 * manage_woocommerce. The browser talks to these and never to our server.
 *
 * @package Representments
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

/** REST routes. */
class Representments_Rest {

	const NS = 'representments/v1';

	/** Fight operations passed through to the server as they are. */
	const FIGHT_OPS = array( 'list', 'dispute', 'answer', 'build', 'business-fact' );

	/** The text fields the letter and filing routes read, by their exact names. */
	const MULTIPART_FIELDS = array( 'disputeId', 'letterId' );

	/** Registers the routes. */
	public static function register_routes(): void {
		register_rest_route(
			self::NS,
			'/connect/verify',
			array(
				'methods'             => 'GET',
				'callback'            => array( __CLASS__, 'connect_verify' ),
				// Public on purpose: our server calls it during Connect to prove it is
				// talking to this site. It only echoes a single-use nonce that lives 5 minutes.
				'permission_callback' => '__return_true',
			)
		);
		$admin = array(
			'connect'     => array( 'POST', 'connect' ),
			'disconnect'  => array( 'POST', 'disconnect' ),
			'data'        => array( 'GET', 'data' ),
			'quote'       => array( 'POST', 'quote' ),
			'checkout'    => array( 'POST', 'checkout' ),
			'portal'      => array( 'POST', 'portal' ),
			'bundle'      => array( 'POST', 'bundle' ),
			'fight/open'  => array( 'POST', 'fight_open' ),
			'fight/letter' => array( 'POST', 'fight_letter' ),
			'fight/file'  => array( 'POST', 'fight_file' ),
			'marlo/visit' => array( 'POST', 'marlo_visit' ),
			'marlo/note'  => array( 'POST', 'marlo_note' ),
		);
		foreach ( $admin as $route => $spec ) {
			register_rest_route(
				self::NS,
				'/' . $route,
				array(
					'methods'             => $spec[0],
					'callback'            => array( __CLASS__, $spec[1] ),
					'permission_callback' => array( __CLASS__, 'can_manage' ),
				)
			);
		}
		register_rest_route(
			self::NS,
			'/fight/(?P<op>[a-z-]+)',
			array(
				'methods'             => array( 'GET', 'POST' ),
				'callback'            => array( __CLASS__, 'fight_proxy' ),
				'permission_callback' => array( __CLASS__, 'can_manage' ),
			)
		);
	}

	/**
	 * Marlo: records an app open and returns the visit record (stays on this site).
	 *
	 * @param WP_REST_Request $request Request with open, the ids open on the screens.
	 */
	public static function marlo_visit( WP_REST_Request $request ) {
		return Representments_Marlo::visit( $request->get_param( 'open' ), time() );
	}

	/**
	 * Marlo: saves what was shown and the "Don't open by itself" switch.
	 *
	 * @param WP_REST_Request $request Request with said, told, topics, welcomed, introduced or quiet.
	 */
	public static function marlo_note( WP_REST_Request $request ) {
		$patch = array();
		foreach ( array( 'said', 'told', 'topics', 'welcomed', 'introduced', 'quiet' ) as $key ) {
			if ( null !== $request->get_param( $key ) ) {
				$patch[ $key ] = $request->get_param( $key );
			}
		}
		return Representments_Marlo::note( $patch, time() );
	}

	/** Only someone who runs the store. */
	public static function can_manage(): bool {
		return current_user_can( 'manage_woocommerce' );
	}

	/**
	 * Our server calling back with the nonce this site just sent, proving it.
	 * Answers only a live nonce, once.
	 *
	 * @param WP_REST_Request $request Request.
	 */
	public static function connect_verify( WP_REST_Request $request ) {
		$given = (string) $request->get_param( 'nonce' );
		$held  = (string) get_transient( 'representments_connect_nonce' );
		if ( '' === $held || ! hash_equals( $held, $given ) ) {
			return new WP_Error( 'representments_bad_nonce', __( 'Unknown.', 'representments' ), array( 'status' => 404 ) );
		}
		delete_transient( 'representments_connect_nonce' );
		return array( 'nonce' => $held );
	}

	/** The option holding the terms version the merchant accepted at Connect. */
	const TERMS_OPTION = 'representments_terms_version';

	/**
	 * The merchant ticked the terms box and clicked connect. This is the consent:
	 * nothing leaves before it, and a request without the version they accepted
	 * is refused here, before anything is sent.
	 *
	 * @param WP_REST_Request $request Request.
	 */
	public static function connect( WP_REST_Request $request ) {
		$terms = (string) $request->get_param( 'termsVersion' );
		if ( 1 !== preg_match( '/^\d{4}-\d{2}-\d{2}$/', $terms ) ) {
			return new WP_Error( 'representments_terms_required', __( 'Tick the box to agree to the terms before you connect.', 'representments' ), array( 'status' => 400 ) );
		}
		$nonce = wp_generate_password( 48, false, false );
		set_transient( 'representments_connect_nonce', $nonce, 5 * MINUTE_IN_SECONDS );
		$user    = wp_get_current_user();
		$body    = (string) wp_json_encode(
			array(
				'siteUrl'         => Representments_Store::site_url(),
				'nonce'           => $nonce,
				'email'           => $user->user_email,
				'referralCode'    => sanitize_text_field( (string) ( $request->get_param( 'referralCode' ) ?? get_option( 'representments_referral_code', '' ) ) ),
				'stripeAccountId' => Representments_Payments::account_id(),
				'termsVersion'    => $terms,
			)
		);
		$headers = array( 'content-type' => 'application/json' );
		// A reconnect signs with the secret this site already holds. Without it the
		// server treats the connect as a new install, since proving the domain is
		// not proving the store behind it.
		if ( Representments_Store::connected() ) {
			$headers += Representments_Client::sign( Representments_Store::site_id(), Representments_Store::secret(), Representments_Store::site_url(), 'POST', 'connect', $body, time() );
		}
		$response = wp_remote_post(
			Representments_Client::base() . '/connect',
			array(
				'headers' => $headers,
				'timeout' => 20,
				'body'    => $body,
			)
		);
		if ( is_wp_error( $response ) ) {
			return new WP_Error( 'representments_connect_failed', __( 'We could not reach representments.com.', 'representments' ), array( 'status' => 502 ) );
		}
		$body = json_decode( (string) wp_remote_retrieve_body( $response ), true );
		if ( 200 !== (int) wp_remote_retrieve_response_code( $response ) || ! is_array( $body ) || empty( $body['siteId'] ) || empty( $body['secret'] ) ) {
			$code = is_array( $body ) && isset( $body['error'] ) && is_string( $body['error'] ) ? $body['error'] : 'connect_failed';
			return new WP_Error( 'representments_' . sanitize_key( $code ), __( 'We could not connect this site.', 'representments' ), array( 'status' => 400 ) );
		}
		// Saved only in the exact form our server issues, so nothing else is ever stored or signed with.
		if ( ! self::connection_ok( $body['siteId'], $body['secret'] ) ) {
			return new WP_Error( 'representments_connect_failed', __( 'We could not connect this site.', 'representments' ), array( 'status' => 502 ) );
		}
		Representments_Store::save( $body['siteId'], $body['secret'] );
		// The terms count as accepted only once the service says it recorded them.
		if ( true === ( $body['termsRecorded'] ?? null ) ) {
			update_option( self::TERMS_OPTION, $terms, false );
		}
		return array( 'connected' => true );
	}

	/**
	 * Whether a connect answer is what our server issues: the site's uuid, and a
	 * secret of 32 random bytes in base64url, which is 43 characters.
	 *
	 * @param mixed $site_id Site id from our server.
	 * @param mixed $secret  Secret from our server.
	 */
	public static function connection_ok( $site_id, $secret ): bool {
		return is_string( $site_id ) && is_string( $secret )
			&& 1 === preg_match( '/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i', $site_id )
			&& 1 === preg_match( '/^[A-Za-z0-9_-]{43}$/', $secret );
	}

	/**
	 * Forgets the connection on this site. Refused while a paid plan is live:
	 * without the secret, the plan could no longer be cancelled from here.
	 */
	public static function disconnect() {
		$sent = Representments_Client::send( 'POST', 'quote', '{}' );
		if ( ! is_wp_error( $sent ) && 200 === $sent['status'] ) {
			$quote = json_decode( $sent['body'], true );
			$plan  = is_array( $quote ) ? (string) ( $quote['plan'] ?? 'free' ) : 'free';
			if ( 'free' !== $plan ) {
				return new WP_Error( 'representments_plan_active', __( 'Cancel your plan in Plans before you disconnect, or it keeps billing.', 'representments' ), array( 'status' => 409 ) );
			}
		}
		Representments_Store::clear();
		return array( 'connected' => false );
	}

	/**
	 * Everything the free screens compute from, read here and rendered in the
	 * browser. None of it goes to our server.
	 */
	public static function data() {
		$months = array();
		$base   = strtotime( gmdate( 'Y-m-01' ) );
		for ( $i = 0; $i < 5; $i++ ) {
			$months[] = gmdate( 'Y-m', strtotime( "-{$i} months", $base ) );
		}
		$out = array(
			'connected'     => Representments_Store::connected(),
			'siteId'        => Representments_Store::site_id(),
			'paymentsActive' => Representments_Payments::active(),
			'stripeGateway' => ! Representments_Payments::active() && Representments_Payments::stripe_gateway_active(),
			'currency'      => get_woocommerce_currency(),
			// The store's time zone setting, so every screen prints dates in it.
			'timeZone'      => wp_timezone_string(),
			'atv'           => Representments_Orders::average_order_value(),
			'disputes'      => array(),
			'volumes'       => array(),
			'fraudWarnings' => null,
			'orders'        => Representments_Orders::for_detection(),
			'readProblems'  => array(),
		);
		if ( Representments_Payments::active() ) {
			$disputes = Representments_Payments::disputes_detailed();
			$volumes  = Representments_Payments::monthly_volumes( $months );
			if ( is_wp_error( $disputes ) ) {
				$out['readProblems'][] = 'disputes';
			} else {
				// The product card and the repeat-customer list on the free Measure
				// screen read these in the browser: product titles and the key hashed
				// on this site, as the paid bundle sends them.
				foreach ( $disputes as $i => $dispute ) {
					$disputes[ $i ]['representments'] = Representments_Orders::stage0_facts( (array) $dispute );
				}
				$out['disputes'] = $disputes;
			}
			if ( is_wp_error( $volumes ) ) {
				$out['readProblems'][] = 'volumes';
			} else {
				$out['volumes'] = $volumes;
			}
			$out['fraudWarnings'] = Representments_Payments::active_fraud_warnings();
		}
		return $out;
	}

	/**
	 * Hands a server answer back to the browser with its status.
	 *
	 * @param array|WP_Error $sent Result of Representments_Client::send.
	 */
	private static function relay( $sent ) {
		if ( is_wp_error( $sent ) ) {
			return new WP_Error( 'representments_server_unreachable', __( 'We could not reach representments.com.', 'representments' ), array( 'status' => 502 ) );
		}
		$json = json_decode( $sent['body'], true );
		return new WP_REST_Response( is_array( $json ) ? $json : array(), $sent['status'] );
	}

	/** The exact price for this store. Sends the average order value, nothing else. */
	public static function quote() {
		return self::relay(
			Representments_Client::send(
				'POST',
				'quote',
				(string) wp_json_encode(
					array(
						'atv'      => Representments_Orders::average_order_value(),
						'currency' => get_woocommerce_currency(),
					)
				)
			)
		);
	}

	/** Stripe's hosted pages, the only addresses the Plans screen is sent to. */
	const STRIPE_HOSTS = array( 'checkout.stripe.com', 'billing.stripe.com', 'invoice.stripe.com' );

	/**
	 * Whether an address from our server is a Stripe-hosted https page: checkout,
	 * the billing portal, or the invoice a plan change asks to be paid.
	 *
	 * @param mixed $url Address from our server.
	 */
	public static function stripe_url_ok( $url ): bool {
		if ( ! is_string( $url ) || 0 !== strpos( $url, 'https://' ) ) {
			return false;
		}
		$parts = wp_parse_url( $url );
		return is_array( $parts ) && 'https' === ( $parts['scheme'] ?? '' ) && in_array( $parts['host'] ?? '', self::STRIPE_HOSTS, true )
			&& ! isset( $parts['user'] ) && ! isset( $parts['pass'] ) && ! isset( $parts['port'] );
	}

	/**
	 * A billing answer is passed to the browser only when any address in it is Stripe's.
	 *
	 * @param WP_REST_Response|WP_Error $out      Relayed answer.
	 * @param bool                      $required Whether a 200 must carry an address.
	 */
	private static function stripe_only( $out, bool $required ) {
		if ( ! $out instanceof WP_REST_Response || 200 !== $out->get_status() ) {
			return $out;
		}
		$data = (array) $out->get_data();
		if ( ( $required || array_key_exists( 'url', $data ) ) && ! self::stripe_url_ok( $data['url'] ?? null ) ) {
			return new WP_Error( 'representments_bad_address', __( 'representments.com sent an address that is not a Stripe page, so it was not opened.', 'representments' ), array( 'status' => 502 ) );
		}
		return $out;
	}

	/**
	 * Opens Checkout.
	 *
	 * @param WP_REST_Request $request Request.
	 */
	public static function checkout( WP_REST_Request $request ) {
		return self::stripe_only( self::relay(
			Representments_Client::send(
				'POST',
				'checkout',
				(string) wp_json_encode(
					array(
						'plan'         => sanitize_key( (string) $request->get_param( 'plan' ) ),
						'interval'     => sanitize_key( (string) $request->get_param( 'interval' ) ),
						'referralCode' => sanitize_text_field( (string) $request->get_param( 'referralCode' ) ),
						'atv'          => Representments_Orders::average_order_value(),
						'currency'     => get_woocommerce_currency(),
					)
				)
			)
		), false );
	}

	/** Cancel or change the plan: the address of Stripe's billing portal for this store. */
	public static function portal() {
		return self::stripe_only( self::relay( Representments_Client::send( 'POST', 'portal', '{}' ) ), true );
	}

	/**
	 * Paid screens: sends dispute rows, monthly totals and orders; the server
	 * computes and stores none of it.
	 *
	 * @param WP_REST_Request $request Request.
	 */
	public static function bundle( WP_REST_Request $request ) {
		unset( $request );
		$months = array();
		$base   = strtotime( gmdate( 'Y-m-01' ) );
		for ( $i = 0; $i < 5; $i++ ) {
			$months[] = gmdate( 'Y-m', strtotime( "-{$i} months", $base ) );
		}
		$disputes = Representments_Payments::active() ? Representments_Payments::disputes_detailed() : array();
		$volumes  = Representments_Payments::active() ? Representments_Payments::monthly_volumes( $months ) : array();
		if ( is_wp_error( $disputes ) || is_wp_error( $volumes ) ) {
			return new WP_Error( 'representments_read_failed', __( 'We could not read WooPayments.', 'representments' ), array( 'status' => 502 ) );
		}
		// A row that carries something shaped like a card number stays here; the
		// rest still goes, so one tracking number cannot blank every paid screen.
		$withheld = 0;
		$clean    = function ( array $rows ) use ( &$withheld ): array {
			$out = array();
			foreach ( $rows as $row ) {
				// Field by field, so a platform id is not a card (item 14).
				if ( Representments_Pan::in_payload( $row ) ) {
					++$withheld;
					continue;
				}
				$out[] = $row;
			}
			return $out;
		};
		// Product titles and a site-hashed customer key ride with each dispute to
		// the server only; the browser list never carries them.
		foreach ( $disputes as $i => $dispute ) {
			$disputes[ $i ]['representments'] = Representments_Orders::stage0_facts( (array) $dispute );
		}
		$bundle = array(
			'disputes' => $clean( $disputes ),
			'volumes'  => $volumes,
			'orders'   => $clean( Representments_Orders::for_detection() ),
			// Opening dates are cut to the store's own calendar day.
			'timeZone' => wp_timezone_string(),
		);
		$body   = (string) wp_json_encode( $bundle );
		if ( Representments_Pan::in_payload( $bundle ) ) {
			return new WP_Error( 'representments_card_number', __( 'A full card number was found, so nothing was sent.', 'representments' ), array( 'status' => 422 ) );
		}
		$out = self::relay( Representments_Client::send( 'POST', 'bundle', $body, 'application/json', 45 ) );
		if ( $out instanceof WP_REST_Response && $withheld > 0 ) {
			$data             = (array) $out->get_data();
			$data['withheld'] = $withheld;
			$out              = new WP_REST_Response( $data, $out->get_status() );
		}
		return $out;
	}

	/**
	 * Reads a dispute and its order and pushes them, on the merchant's click.
	 *
	 * @param string $id Dispute id.
	 * @return array{dispute:array}|WP_Error
	 */
	private static function push_dispute( string $id ) {
		$dispute = Representments_Payments::get_dispute( $id );
		if ( is_wp_error( $dispute ) ) {
			return new WP_Error( 'representments_read_failed', __( 'We could not read this chargeback.', 'representments' ), array( 'status' => 502 ) );
		}
		return self::send_dispute(
			array(
				'dispute' => $dispute,
				'order'   => Representments_Orders::facts_for_dispute( $dispute ),
			),
			$dispute
		);
	}

	/**
	 * What the chargeback list shows, and nothing more: no customer name, email,
	 * address or IP, and no order facts. The one chargeback the merchant opens is
	 * pushed in full by its own call (data minimisation, 2026-11-10).
	 *
	 * @param array $dispute WooPayments dispute.
	 */
	public static function list_summary( array $dispute ): array {
		$card    = $dispute['payment_method_details']['card'] ?? array();
		$charge  = $dispute['charge'] ?? '';
		$intent  = $dispute['payment_intent'] ?? '';
		$summary = array(
			'id'       => (string) ( $dispute['id'] ?? '' ),
			'status'   => (string) ( $dispute['status'] ?? '' ),
			'amount'   => (int) ( $dispute['amount'] ?? 0 ),
			'currency' => (string) ( $dispute['currency'] ?? '' ),
			'reason'   => (string) ( $dispute['reason'] ?? '' ),
			'created'  => $dispute['created'] ?? null,
			'charge'   => is_array( $charge ) ? (string) ( $charge['id'] ?? '' ) : (string) $charge,
			'payment_intent' => is_array( $intent ) ? (string) ( $intent['id'] ?? '' ) : (string) $intent,
			'evidence_details' => array( 'due_by' => $dispute['evidence_details']['due_by'] ?? null ),
			'payment_method_details' => array(
				'card' => array(
					'brand'               => (string) ( $card['brand'] ?? '' ),
					'network_reason_code' => (string) ( $card['network_reason_code'] ?? '' ),
				),
			),
		);
		return $summary;
	}

	/**
	 * Sends one push to our server after the card-number check.
	 *
	 * @param array $payload Body.
	 * @param array $dispute The dispute it carries.
	 */
	private static function send_dispute( array $payload, array $dispute ) {
		$body = (string) wp_json_encode( $payload );
		// Field by field, so a platform id that passes the card checks is not a card (item 14).
		if ( Representments_Pan::in_payload( $payload ) ) {
			return new WP_Error( 'representments_card_number', __( 'A full card number was found, so nothing was sent.', 'representments' ), array( 'status' => 422 ) );
		}
		$sent = Representments_Client::send( 'POST', 'sync', $body );
		if ( is_wp_error( $sent ) ) {
			return new WP_Error( 'representments_server_unreachable', __( 'We could not reach representments.com.', 'representments' ), array( 'status' => 502 ) );
		}
		if ( 200 !== $sent['status'] ) {
			return new WP_Error( 'representments_sync_failed', __( 'We could not read this chargeback.', 'representments' ), array( 'status' => $sent['status'] ) );
		}
		return array( 'dispute' => $dispute );
	}

	/** The WooPayments part of an id: `<site>:<dp_...>`. */
	private static function stripe_id( string $client_id ): string {
		$parts = explode( ':', $client_id );
		$last  = (string) end( $parts );
		return preg_match( '/^(dp|du)_[A-Za-z0-9]+$/', $last ) ? $last : '';
	}

	/**
	 * Pushes one dispute, named by id, or the store's open disputes when the
	 * list is asked for by name (scope "list"). Anything else is refused, so a
	 * lost or unreadable id never widens into pushing every open dispute.
	 *
	 * @param WP_REST_Request $request Request.
	 */
	public static function fight_open( WP_REST_Request $request ) {
		if ( 'list' !== (string) $request->get_param( 'scope' ) ) {
			$id = self::stripe_id( (string) $request->get_param( 'id' ) );
			if ( '' === $id ) {
				return new WP_Error( 'representments_missing_dispute', __( 'No chargeback was named.', 'representments' ), array( 'status' => 400 ) );
			}
			$pushed = self::push_dispute( $id );
			return is_wp_error( $pushed ) ? $pushed : array( 'id' => Representments_Store::site_id() . ':' . $id );
		}
		$all = Representments_Payments::disputes_detailed();
		if ( is_wp_error( $all ) ) {
			return new WP_Error( 'representments_read_failed', __( 'We could not read WooPayments.', 'representments' ), array( 'status' => 502 ) );
		}
		$ids = array();
		foreach ( $all as $dispute ) {
			$dp = (string) ( $dispute['id'] ?? '' );
			if ( 'needs_response' === ( $dispute['status'] ?? '' ) && '' !== self::stripe_id( $dp ) ) {
				$pushed = self::send_dispute(
					array(
						'scope'   => 'list',
						'dispute' => self::list_summary( $dispute ),
					),
					$dispute
				);
				if ( ! is_wp_error( $pushed ) ) {
					$ids[] = Representments_Store::site_id() . ':' . $dp;
				}
			}
		}
		return array( 'ids' => $ids );
	}

	/**
	 * Passes one Fight call through, signed. The server gets a cleaned copy of
	 * the request: keys reduced to letters, digits, dashes and underscores, text
	 * run through sanitize_textarea_field, and anything that is not JSON refused.
	 *
	 * @param WP_REST_Request $request Request.
	 */
	public static function fight_proxy( WP_REST_Request $request ) {
		$op = (string) $request['op'];
		if ( ! in_array( $op, self::FIGHT_OPS, true ) ) {
			return new WP_Error( 'representments_not_found', __( 'Unknown.', 'representments' ), array( 'status' => 404 ) );
		}
		$method = $request->get_method();
		$path   = 'fight/' . $op;
		$query  = $request->get_query_params();
		unset( $query['_wpnonce'], $query['rest_route'] );
		$query = self::clean( (array) $query );
		if ( 'GET' === $method && $query ) {
			$path .= '?' . http_build_query( $query );
		}
		$body = '';
		if ( 'GET' !== $method && '' !== trim( (string) $request->get_body() ) ) {
			$decoded = json_decode( (string) $request->get_body() );
			if ( ! is_object( $decoded ) && ! is_array( $decoded ) ) {
				return new WP_Error( 'representments_bad_body', __( 'We could not read that request. Nothing was sent.', 'representments' ), array( 'status' => 400 ) );
			}
			$body = (string) wp_json_encode( self::clean( $decoded ) );
		}
		$fields = json_decode( $body, true );
		if ( is_array( $fields ) && Representments_Pan::in_fields( $fields ) ) {
			return new WP_Error( 'representments_card_number', __( 'Remove the card number and try again. Nothing was sent.', 'representments' ), array( 'status' => 422 ) );
		}
		return self::relay( Representments_Client::send( $method, $path, $body ) );
	}

	/**
	 * A sanitised copy of decoded JSON. Objects stay objects so `{}` is not sent as `[]`.
	 *
	 * @param mixed $value Decoded JSON value.
	 * @return mixed
	 */
	private static function clean( $value ) {
		if ( is_object( $value ) ) {
			$out = new stdClass();
			foreach ( get_object_vars( $value ) as $key => $item ) {
				$out->{ self::clean_key( (string) $key ) } = self::clean( $item );
			}
			return $out;
		}
		if ( is_array( $value ) ) {
			$out = array();
			foreach ( $value as $key => $item ) {
				$out[ is_int( $key ) ? $key : self::clean_key( (string) $key ) ] = self::clean( $item );
			}
			return $out;
		}
		if ( is_string( $value ) ) {
			return sanitize_textarea_field( $value );
		}
		return is_int( $value ) || is_float( $value ) || is_bool( $value ) ? $value : null;
	}

	/**
	 * A JSON key with anything but letters, digits, dashes and underscores removed. Case is kept.
	 *
	 * @param string $key Key.
	 */
	private static function clean_key( string $key ): string {
		return (string) preg_replace( '/[^A-Za-z0-9_\-]/', '', $key );
	}


	/**
	 * Whether a field the merchant typed holds a card number. Ids are not typed.
	 *
	 * @param WP_REST_Request $request Request.
	 */
	private static function typed_pan( WP_REST_Request $request ): bool {
		return Representments_Pan::in_fields( $request->get_body_params() );
	}

	/**
	 * Builds a multipart body from the merchant's form and exhibits. Only the
	 * fields the server reads are sent, by their exact names, each value run
	 * through sanitize_text_field. Exhibit names keep their `exhibit:` prefix.
	 * Each exhibit must pass checked_exhibit(), or nothing is sent.
	 *
	 * @param WP_REST_Request $request Request.
	 * @return array{body:string,type:string}|WP_Error
	 */
	private static function multipart( WP_REST_Request $request ) {
		$boundary = 'representments' . wp_generate_password( 24, false, false );
		$body     = '';
		$total    = 0;
		$params   = $request->get_body_params();
		foreach ( self::MULTIPART_FIELDS as $key ) {
			if ( ! isset( $params[ $key ] ) || ! is_scalar( $params[ $key ] ) ) {
				continue;
			}
			$body .= "--{$boundary}\r\nContent-Disposition: form-data; name=\"{$key}\"\r\n\r\n" . sanitize_text_field( (string) $params[ $key ] ) . "\r\n";
		}
		foreach ( $request->get_file_params() as $key => $file ) {
			if ( 0 !== strpos( (string) $key, 'exhibit:' ) || empty( $file['tmp_name'] ) || ! is_uploaded_file( $file['tmp_name'] ) ) {
				continue;
			}
			$label = str_replace( array( '"', '\\' ), '', sanitize_text_field( substr( (string) $key, 8 ) ) );
			$name  = sanitize_file_name( (string) ( $file['name'] ?? '' ) );
			$size  = (int) ( $file['size'] ?? 0 );
			$bytes = ( $size > 0 && $size <= self::MAX_EXHIBIT_BYTES ) ? file_get_contents( $file['tmp_name'] ) : false; // phpcs:ignore WordPress.WP.AlternativeFunctions.file_get_contents_file_get_contents
			$found = is_string( $bytes ) ? self::checked_exhibit( $name, $bytes ) : null;
			$total += is_string( $bytes ) ? strlen( $bytes ) : 0;
			if ( null === $found || $total > self::MAX_EXHIBIT_BYTES ) {
				return self::file_refused();
			}
			$body .= "--{$boundary}\r\nContent-Disposition: form-data; name=\"exhibit:{$label}\"; filename=\"{$found['name']}\"\r\nContent-Type: {$found['type']}\r\n\r\n";
			$body .= $bytes . "\r\n";
		}

		$body .= "--{$boundary}--\r\n";
		return array(
			'body' => $body,
			'type' => "multipart/form-data; boundary={$boundary}",
		);
	}

	/** The most an attached file, or all of them together, may hold. */
	const MAX_EXHIBIT_BYTES = 4 * 1024 * 1024;

	/** Each file type the service takes, JPEG or PNG only, by extension, with the bytes it must start with. */
	const EXHIBIT_TYPES = array(
		'jpg'  => array( 'image/jpeg', "\xFF\xD8\xFF" ),
		'jpeg' => array( 'image/jpeg', "\xFF\xD8\xFF" ),
		'png'  => array( 'image/png', "\x89PNG\r\n\x1a\n" ),
	);

	/**
	 * The answer when an attached file is refused. Nothing is sent.
	 *
	 * @return WP_Error
	 */
	public static function file_refused(): WP_Error {
		return new WP_Error( 'representments_file_refused', __( 'Attach JPEG or PNG images, 4 MB in all. Nothing was sent.', 'representments' ), array( 'status' => 422 ) );
	}

	/**
	 * An attached file, checked by its extension and its first bytes, never by
	 * the type the browser claims.
	 *
	 * @param string $name  File name.
	 * @param string $bytes File contents.
	 * @return array{name:string,type:string}|null Null when it is refused.
	 */
	public static function checked_exhibit( string $name, string $bytes ): ?array {
		$ext = strtolower( (string) pathinfo( $name, PATHINFO_EXTENSION ) );
		if ( ! isset( self::EXHIBIT_TYPES[ $ext ] ) || '' === $bytes || strlen( $bytes ) > self::MAX_EXHIBIT_BYTES ) {
			return null;
		}
		list( $type, $magic ) = self::EXHIBIT_TYPES[ $ext ];
		if ( 0 !== strpos( $bytes, $magic ) ) {
			return null;
		}
		return array(
			'name' => $name,
			'type' => $type,
		);
	}

	/**
	 * The response as a PDF, base64 for the browser, for a merchant who wants a copy.
	 *
	 * @param WP_REST_Request $request Request.
	 */
	public static function fight_letter( WP_REST_Request $request ) {
		if ( self::typed_pan( $request ) ) {
			return new WP_Error( 'representments_card_number', __( 'Remove the card number and try again. Nothing was sent.', 'representments' ), array( 'status' => 422 ) );
		}
		$form = self::multipart( $request );
		if ( is_wp_error( $form ) ) {
			return $form;
		}
		$sent = Representments_Client::send( 'POST', 'fight/letter', $form['body'], $form['type'], 60 );
		if ( is_wp_error( $sent ) ) {
			return new WP_Error( 'representments_server_unreachable', __( 'We could not reach representments.com.', 'representments' ), array( 'status' => 502 ) );
		}
		if ( 200 !== $sent['status'] ) {
			return self::relay( $sent );
		}
		// Our server's bytes pass the same check as a filed response before the browser gets them.
		if ( ! self::pdf_ok( (string) $sent['body'] ) ) {
			return new WP_Error( 'representments_bad_response', __( 'representments.com sent a file that is not a PDF, so it was not passed on.', 'representments' ), array( 'status' => 502 ) );
		}
		return array( 'pdfBase64' => base64_encode( $sent['body'] ) ); // phpcs:ignore WordPress.PHP.DiscouragedPHPFunctions.obfuscation_base64_encode
	}

	/**
	 * Tells the server how filing went.
	 *
	 * @param string $client_id Client dispute id.
	 * @param bool   $ok        Whether it was filed.
	 * @param string $detail    What went wrong.
	 */
	private static function settle( string $client_id, bool $ok, string $detail = '' ): void {
		Representments_Client::post_json(
			'fight/filed',
			array(
				'disputeId' => $client_id,
				'ok'        => $ok,
				'detail'    => $detail,
			)
		);
	}

	/**
	 * Sends the response. Claim on the server, read WooPayments' own status, upload,
	 * submit, settle. The read comes after the claim, so a crash after a successful
	 * submit can never lead to a second one.
	 *
	 * @param WP_REST_Request $request Request.
	 */
	/** Evidence fields our server fills (src/lib/woo/filing.ts, wooEvidenceFields). */
	const EVIDENCE_KEYS = array( 'customer_name', 'customer_email_address', 'customer_purchase_ip', 'billing_address', 'shipping_address', 'shipping_carrier', 'shipping_tracking_number' );

	/** Largest response file accepted, decoded. Our server caps it at 3.2 MB. */
	const MAX_PDF_BYTES = 4 * 1024 * 1024;

	/**
	 * The decoded response file, or null unless it is strict base64 of a PDF
	 * no larger than MAX_PDF_BYTES.
	 *
	 * @param string $encoded Base64 from our server.
	 */
	public static function checked_pdf( string $encoded ): ?string {
		if ( strlen( $encoded ) > (int) ceil( self::MAX_PDF_BYTES / 3 ) * 4 + 4 ) {
			return null;
		}
		$bytes = base64_decode( $encoded, true ); // phpcs:ignore WordPress.PHP.DiscouragedPHPFunctions.obfuscation_base64_decode
		if ( false === $bytes || ! self::pdf_ok( $bytes ) ) {
			return null;
		}
		return $bytes;
	}

	/**
	 * Whether bytes are a PDF of at most 4 MB.
	 *
	 * @param string $bytes Bytes from our server.
	 */
	public static function pdf_ok( string $bytes ): bool {
		return strlen( $bytes ) <= self::MAX_PDF_BYTES && 0 === strncmp( $bytes, '%PDF-', 5 );
	}

	/**
	 * Only the evidence fields we send, each a sanitised string.
	 *
	 * @param mixed $given Evidence from our server.
	 */
	public static function allowed_evidence( $given ): array {
		$out = array();
		foreach ( self::EVIDENCE_KEYS as $key ) {
			if ( is_array( $given ) && isset( $given[ $key ] ) && is_scalar( $given[ $key ] ) ) {
				$value = sanitize_textarea_field( (string) $given[ $key ] );
				if ( '' !== $value ) {
					$out[ $key ] = $value;
				}
			}
		}
		return $out;
	}

	public static function fight_file( WP_REST_Request $request ) {
		$client_id = (string) $request->get_param( 'disputeId' );
		$id        = self::stripe_id( $client_id );
		if ( '' === $id ) {
			return new WP_Error( 'representments_invalid', __( 'Unknown chargeback.', 'representments' ), array( 'status' => 400 ) );
		}
		if ( ! Representments_Payments::active() ) {
			return new WP_Error( 'representments_no_payments', __( 'WooPayments is not active.', 'representments' ), array( 'status' => 409 ) );
		}
		if ( self::typed_pan( $request ) ) {
			return new WP_Error( 'representments_card_number', __( 'Remove the card number and try again. Nothing was sent.', 'representments' ), array( 'status' => 422 ) );
		}
		$form = self::multipart( $request );
		if ( is_wp_error( $form ) ) {
			return $form;
		}
		$sent = Representments_Client::send( 'POST', 'fight/file', $form['body'], $form['type'], 60 );
		if ( is_wp_error( $sent ) ) {
			return new WP_Error( 'representments_server_unreachable', __( 'We could not reach representments.com.', 'representments' ), array( 'status' => 502 ) );
		}
		if ( 200 !== $sent['status'] ) {
			return self::relay( $sent );
		}
		$claim = json_decode( $sent['body'], true );
		if ( ! is_array( $claim ) || empty( $claim['pdfBase64'] ) ) {
			return new WP_Error( 'representments_bad_answer', __( 'We could not prepare your response.', 'representments' ), array( 'status' => 502 ) );
		}
		// Nothing from our server reaches WooPayments unchecked: the file must be a
		// PDF under the size cap, and evidence keeps only the fields we send.
		$pdf = is_string( $claim['pdfBase64'] ) ? self::checked_pdf( $claim['pdfBase64'] ) : null;
		if ( null === $pdf ) {
			self::settle( $client_id, false, 'response file refused' );
			return new WP_Error( 'representments_bad_answer', __( 'We could not prepare your response. Nothing was sent.', 'representments' ), array( 'status' => 502 ) );
		}

		$current = Representments_Payments::get_dispute( $id );
		if ( is_wp_error( $current ) ) {
			self::settle( $client_id, false, 'read failed: ' . $current->get_error_code() );
			return new WP_Error( 'representments_read_failed', __( 'We could not read this chargeback. Nothing was sent.', 'representments' ), array( 'status' => 502 ) );
		}
		$status = (string) ( $current['status'] ?? '' );
		if ( ! in_array( $status, self::OPEN_STATUSES, true ) ) {
			// Answered or closed. Ours when WooPayments holds the file this site
			// uploaded for it before a crash, whatever the status now (a test
			// chargeback closes at once). Otherwise its pending entry is stale.
			$pending = (array) get_option( 'representments_pending_files', array() );
			if ( isset( $pending[ $id ] ) && self::evidence_file( $current ) === (string) $pending[ $id ] ) {
				return self::sent( $client_id, $id );
			}
			self::forget_pending( $id );
			if ( in_array( $status, array( 'under_review', 'warning_under_review' ), true ) ) {
				return self::not_confirmed();
			}
			self::settle( $client_id, false, 'status ' . $status );
			return new WP_Error( 'representments_not_open', __( 'This chargeback is closed. Nothing was sent.', 'representments' ), array( 'status' => 409 ) );
		}
		// WooPayments already holds a saved draft. Submitting sends it with ours,
		// so the merchant decides first.
		if ( ! empty( $current['evidence_details']['has_evidence'] ) && '1' !== (string) $request->get_param( 'confirmDraft' ) ) {
			self::settle( $client_id, false, 'draft in WooPayments' );
			return new WP_Error( 'representments_has_draft', __( 'This chargeback already has a draft saved in WooPayments. If you send, anything in that draft goes to the bank with this response. Nothing was sent.', 'representments' ), array( 'status' => 409 ) );
		}

		$tmp     = wp_tempnam( 'representments-response' );
		$written = is_string( $tmp ) && '' !== $tmp ? @file_put_contents( $tmp, $pdf ) : false; // phpcs:ignore WordPress.WP.AlternativeFunctions.file_system_operations_file_put_contents, WordPress.PHP.NoSilencedErrors.Discouraged
		if ( strlen( $pdf ) !== $written ) {
			if ( is_string( $tmp ) && '' !== $tmp ) {
				wp_delete_file( $tmp );
			}
			self::settle( $client_id, false, 'temp file not written' );
			return new WP_Error( 'representments_write_failed', __( 'We could not prepare your response on this site. Nothing was sent.', 'representments' ), array( 'status' => 500 ) );
		}
		// The name our server gives is kept only as a plain .pdf name.
		$name    = is_string( $claim['filename'] ?? null ) ? sanitize_file_name( wp_basename( $claim['filename'] ) ) : '';
		$name    = 1 === preg_match( '/^[A-Za-z0-9][A-Za-z0-9._-]{0,99}\.pdf$/i', $name ) ? $name : 'response.pdf';
		$file_id = Representments_Payments::upload_evidence( $tmp, $name );
		wp_delete_file( $tmp );
		if ( is_wp_error( $file_id ) ) {
			self::settle( $client_id, false, 'upload failed: ' . $file_id->get_error_code() );
			return new WP_Error( 'representments_upload_failed', __( 'We could not upload your response. Nothing was sent.', 'representments' ), array( 'status' => 502 ) );
		}

		$evidence                       = self::allowed_evidence( $claim['evidence'] ?? null );
		$evidence['uncategorized_file'] = $file_id;
		$evidence['uncategorized_text'] = self::uncategorized_text( $current );
		// Remembered before the submit, so a retry after a crash can tell our evidence from anyone else's.
		update_option( 'representments_pending_files', array_merge( (array) get_option( 'representments_pending_files', array() ), array( $id => $file_id ) ), false );
		$result = Representments_Payments::submit( $id, $evidence );
		if ( is_wp_error( $result ) ) {
			return self::after_submit_error( $client_id, $id, $result, $current, $file_id );
		}
		return self::sent( $client_id, $id );
	}

	/**
	 * The short line sent with the file. A test chargeback (livemode false) gets
	 * the value WooPayments' test mode reads to close it as won (Stripe testing
	 * docs, "winning_evidence"); a live one, a plain pointer to the file.
	 *
	 * @param array $dispute WooPayments dispute.
	 */
	public static function uncategorized_text( array $dispute ): string {
		if ( array_key_exists( 'livemode', $dispute ) && false === $dispute['livemode'] ) {
			return 'winning_evidence';
		}
		return 'Our full response to this chargeback is in the attached file.';
	}

	/**
	 * The id of the file WooPayments holds as the response, or ''.
	 *
	 * @param mixed $dispute WooPayments dispute.
	 */
	private static function evidence_file( $dispute ): string {
		$file = is_array( $dispute ) ? ( $dispute['evidence']['uncategorized_file'] ?? '' ) : '';
		return is_array( $file ) ? (string) ( $file['id'] ?? '' ) : (string) $file;
	}

	/** The submit may have gone and cannot be repeated: say so and keep the claim. */
	private static function not_confirmed(): WP_Error {
		return new WP_Error( 'representments_not_confirmed', __( "Not confirmed yet. Don't send again.", 'representments' ), array( 'status' => 502 ) );
	}

	/** Statuses in which WooPayments still waits for a response. */
	const OPEN_STATUSES = array( 'needs_response', 'warning_needs_response' );

	/**
	 * Error codes that say nothing about whether the submit was taken: the request
	 * failed on the way, or its answer could not be read (WooPayments'
	 * WC_Payments_API_Client). Any other WooPayments error is a refusal.
	 */
	const UNKNOWN_CODES = array( '', 'representments_wcpay_threw', 'representments_no_actor', 'wcpay_http_request_failed', 'wcpay_unparseable_or_null_body', 'wcpay_client_error_code_missing' );

	/**
	 * Records a sent response.
	 *
	 * @param string $client_id Client dispute id.
	 * @param string $id        Dispute id.
	 */
	/** Drops a chargeback's pending file: WooPayments does not hold it. */
	private static function forget_pending( string $id ): void {
		$pending = (array) get_option( 'representments_pending_files', array() );
		if ( isset( $pending[ $id ] ) ) {
			unset( $pending[ $id ] );
			update_option( 'representments_pending_files', $pending, false );
		}
	}

	private static function sent( string $client_id, string $id ): array {
		self::settle( $client_id, true );
		delete_transient( 'representments_disputes_cache' );
		// Remembered so its verdict is reported when WooPayments closes it.
		update_option( 'representments_filed_disputes', array_values( array_unique( array_merge( (array) get_option( 'representments_filed_disputes', array() ), array( $id ) ) ) ), false );
		$pending = (array) get_option( 'representments_pending_files', array() );
		unset( $pending[ $id ] );
		update_option( 'representments_pending_files', $pending, false );
		return array( 'state' => 'sent' );
	}

	/**
	 * The submit returned an error. WooPayments accepts evidence once per
	 * chargeback and may have taken it anyway, so the chargeback is read again
	 * before anything is said. Sent only when WooPayments shows our evidence: the
	 * file we uploaded, or a higher submission_count than before with no other
	 * file on the chargeback (a submit made in WooPayments meanwhile raises the
	 * count too). A status
	 * change alone proves nothing (it may have been answered or accepted
	 * elsewhere). A refusal WooPayments explained, on a chargeback still open,
	 * is shown in its words. Anything else is not confirmed: the claim is kept,
	 * so nothing sends it a second time.
	 *
	 * @param string   $client_id Client dispute id.
	 * @param string   $id        Dispute id.
	 * @param WP_Error $error     The submit's error.
	 * @param array    $before    The chargeback as read before the submit.
	 * @param string   $file_id   The file uploaded for this submit.
	 * @return array|WP_Error
	 */
	private static function after_submit_error( string $client_id, string $id, WP_Error $error, array $before, string $file_id ) {
		$after = Representments_Payments::get_dispute( $id );
		if ( is_wp_error( $after ) || ! is_array( $after ) ) {
			return self::not_confirmed();
		}
		$count = function ( array $d ): int {
			return (int) ( $d['evidence_details']['submission_count'] ?? 0 );
		};
		// Ours by our file id. A higher count alone counts only when no other
		// file is there: a submit made in WooPayments meanwhile raises it too.
		$held = self::evidence_file( $after );
		if ( $held === $file_id || ( '' === $held && $count( $after ) > $count( $before ) ) ) {
			return self::sent( $client_id, $id );
		}
		$status = (string) ( $after['status'] ?? '' );
		$reason = self::refusal_reason( $error );
		if ( in_array( $status, self::OPEN_STATUSES, true ) && '' !== $reason ) {
			self::settle( $client_id, false, 'submit refused: ' . $error->get_error_code() );
			return new WP_Error(
				'representments_submit_refused',
				/* translators: %s: WooPayments' own reason, in its words. */
				sprintf( __( 'WooPayments refused this response: %s', 'representments' ), $reason ),
				array( 'status' => 422 )
			);
		}
		return self::not_confirmed();
	}

	/**
	 * WooPayments' reason for refusing, or '' when the error does not say the
	 * submit was refused.
	 *
	 * @param WP_Error $error The submit's error.
	 */
	public static function refusal_reason( WP_Error $error ): string {
		if ( in_array( (string) $error->get_error_code(), self::UNKNOWN_CODES, true ) ) {
			return '';
		}
		$message = trim( preg_replace( '/^Error:\s*/', '', sanitize_text_field( (string) $error->get_error_message() ) ) );
		return function_exists( 'mb_substr' ) ? mb_substr( $message, 0, 300 ) : substr( $message, 0, 300 );
	}
}
