<?php
/**
 * New-dispute events, a daily resync and deadline reminders. Does nothing outside
 * the store until the merchant has connected.
 *
 * @package Representments
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

/** Action Scheduler jobs and the WooPayments webhook hook. */
class Representments_Scheduler {

	const HOOK          = 'representments_daily';
	const OUTCOME_HOOK  = 'representments_outcome';
	const CLOSURE_HOOK  = 'representments_closure';
	const REMIND_WITHIN = 3 * DAY_IN_SECONDS;

	/** Marks the plugin version the jobs were last set for. */
	const SCHEDULE_OPTION = 'representments_schedule_version';

	/** Wires the hooks. The jobs are set once per plugin version, never on every request. */
	public static function init(): void {
		add_action( self::HOOK, array( __CLASS__, 'daily' ) );
		add_action( self::OUTCOME_HOOK, array( __CLASS__, 'report_outcome' ) );
		add_action( self::CLOSURE_HOOK, array( __CLASS__, 'report_closure' ) );
		add_action( 'woocommerce_payments_after_webhook_delivery', array( __CLASS__, 'on_webhook' ), 10, 2 );
		if ( REPRESENTMENTS_VERSION !== get_option( self::SCHEDULE_OPTION ) ) {
			self::ensure();
		}
	}

	/**
	 * Sets the daily resync. Runs after activation and after an upgrade. Version
	 * 0.2.6 and earlier could schedule an hourly auto-file job; 0.2.7 removed
	 * auto-filing, so an upgraded site loses that job here, once.
	 */
	public static function ensure(): void {
		if ( ! function_exists( 'as_has_scheduled_action' ) ) {
			return;
		}
		if ( ! as_has_scheduled_action( self::HOOK ) ) {
			as_schedule_recurring_action( time() + HOUR_IN_SECONDS, DAY_IN_SECONDS, self::HOOK, array(), 'representments' );
		}
		if ( function_exists( 'as_unschedule_all_actions' ) ) {
			as_unschedule_all_actions( 'representments_autofile' );
		}
		update_option( self::SCHEDULE_OPTION, REPRESENTMENTS_VERSION, true );
	}

	/** Activation: the next request sets the jobs. */
	public static function activate(): void {
		delete_option( self::SCHEDULE_OPTION );
	}

	/** Deactivation: stops every job, including an auto-file job left by 0.2.6 or earlier. */
	public static function unschedule(): void {
		if ( function_exists( 'as_unschedule_all_actions' ) ) {
			as_unschedule_all_actions( self::HOOK );
			as_unschedule_all_actions( self::OUTCOME_HOOK );
			as_unschedule_all_actions( self::CLOSURE_HOOK );
			as_unschedule_all_actions( 'representments_autofile' );
		}
		delete_option( self::SCHEDULE_OPTION );
	}

	/**
	 * A WooPayments webhook arrived.
	 *
	 * @param string $event_type Event type.
	 * @param array  $event_body Event body.
	 */
	public static function on_webhook( $event_type, $event_body ): void {
		if ( is_string( $event_type ) && 0 === strpos( $event_type, 'charge.dispute.' ) ) {
			delete_transient( 'representments_disputes_cache' );
			// Never inside WooPayments' webhook request: up to 50 reads would risk its timeout.
			if ( function_exists( 'as_enqueue_async_action' ) ) {
				as_enqueue_async_action( self::HOOK, array(), 'representments' );
				$id = is_array( $event_body ) ? (string) ( $event_body['data']['object']['id'] ?? '' ) : '';
				if ( 'charge.dispute.closed' === $event_type ) {
					if ( in_array( $id, (array) get_option( 'representments_filed_disputes', array() ), true ) ) {
						as_enqueue_async_action( self::OUTCOME_HOOK, array( $id ), 'representments' );
					} elseif ( Representments_Store::connected() && '' !== (string) get_option( Representments_Rest::TERMS_OPTION, '' ) ) {
						as_enqueue_async_action( self::CLOSURE_HOOK, array( $id ), 'representments' );
					}
				}
			}
		}
	}

	/** Resync: notice for new disputes, and an email through our server once connected. */
	public static function daily(): void {
		self::band_check();
		if ( ! Representments_Payments::active() ) {
			return;
		}
		$disputes = Representments_Payments::disputes_detailed( true );
		if ( is_wp_error( $disputes ) ) {
			return;
		}
		// The first run on a site emails nothing: what is open already is shown in
		// the notice, not sent as a flood of "new dispute" emails (review 4, M4).
		$first    = false === get_option( 'representments_seen_disputes', false );
		$seen     = self::marks( 'representments_seen_disputes' );
		$reminded = self::marks( 'representments_reminded_disputes' );
		$new      = array();
		foreach ( $disputes as $dispute ) {
			$id     = (string) ( $dispute['id'] ?? '' );
			$status = (string) ( $dispute['status'] ?? '' );
			if ( '' === $id || 'needs_response' !== $status ) {
				continue;
			}
			$due = (int) ( $dispute['evidence_details']['due_by'] ?? 0 );
			if ( ! isset( $seen[ $id ] ) ) {
				$seen[ $id ] = self::keep_until( $due );
				$new[]       = $id;
				if ( ! $first ) {
					self::notify( 'new_dispute', $dispute, $due );
				}
			} elseif ( $due > time() && $due - time() < self::REMIND_WITHIN && ! isset( $reminded[ $id ] ) ) {
				$reminded[ $id ] = self::keep_until( $due );
				self::notify( 'deadline_soon', $dispute, $due );
			}
		}
		$open   = array_map(
			function ( $d ) {
				return (string) ( $d['id'] ?? '' );
			},
			array_filter(
				$disputes,
				function ( $d ) {
					return 'needs_response' === ( $d['status'] ?? '' );
				}
			)
		);
		$unseen = array_values( array_intersect( array_unique( array_merge( (array) get_option( 'representments_new_disputes', array() ), $new ) ), $open ) );
		update_option( 'representments_seen_disputes', $seen, false );
		update_option( 'representments_reminded_disputes', $reminded, false );
		update_option( 'representments_new_disputes', $unseen, false );
	}

	/**
	 * Dispute ids already emailed, each with the time it may be forgotten. An id
	 * is kept until well after its deadline, not only while it is listed, so a
	 * dispute that one failed read leaves out is never emailed twice (review 4, M3).
	 *
	 * @param string $option Option name.
	 * @return array<string,int>
	 */
	private static function marks( string $option ): array {
		$stored = get_option( $option, array() );
		$out    = array();
		foreach ( is_array( $stored ) ? $stored : array() as $key => $value ) {
			// Version 0.1.0 stored a plain list of ids.
			$id    = is_int( $key ) ? (string) $value : (string) $key;
			$until = is_int( $key ) ? self::keep_until( 0 ) : (int) $value;
			if ( '' !== $id && $until > time() ) {
				$out[ $id ] = $until;
			}
		}
		return $out;
	}

	/**
	 * When a mark may be forgotten: 60 days after the deadline, or from now.
	 *
	 * @param int $due Deadline, Unix seconds.
	 */
	private static function keep_until( int $due ): int {
		return max( $due, time() ) + 60 * DAY_IN_SECONDS;
	}

	/**
	 * A dispute this site filed through Fight has closed: its verdict goes to our
	 * server. Only disputes the plugin filed, so only Fight stores ever send one.
	 *
	 * @param string $id WooPayments dispute id.
	 */
	public static function report_outcome( $id ): void {
		$id = (string) $id;
		if ( ! Representments_Store::connected() || ! preg_match( '/^(dp|du)_[A-Za-z0-9]+$/', $id ) ) {
			return;
		}
		$dispute = Representments_Payments::get_dispute( $id );
		if ( is_wp_error( $dispute ) ) {
			return;
		}
		$payload = array( 'dispute' => $dispute );
		$body    = (string) wp_json_encode( $payload );
		// Field by field, so a platform id that passes the card checks is not a card (item 14).
		if ( Representments_Pan::in_payload( $payload ) ) {
			return;
		}
		$sent = Representments_Client::send( 'POST', 'outcome', $body );
		if ( ! is_wp_error( $sent ) && 200 === $sent['status'] ) {
			update_option( 'representments_filed_disputes', array_values( array_diff( (array) get_option( 'representments_filed_disputes', array() ), array( $id ) ) ), false );
		}
	}

	/**
	 * A chargeback closed that this site did not file, such as one the merchant
	 * accepted. On the Fight plan, and only after the merchant agreed to the
	 * terms at Connect, its result goes to our server, where it is stored as
	 * accepted and not counted as a win or a loss. Only what the chargeback list shows is sent: no customer name,
	 * email, address or IP, and no order details.
	 *
	 * @param string $id WooPayments dispute id.
	 */
	public static function report_closure( $id ): void {
		$id = (string) $id;
		if ( ! Representments_Store::connected() || '' === (string) get_option( Representments_Rest::TERMS_OPTION, '' ) || ! preg_match( '/^(dp|du)_[A-Za-z0-9]+$/', $id ) ) {
			return;
		}
		// The plan is asked first, so nothing about the chargeback leaves a store not on Fight.
		$quote = Representments_Client::send( 'POST', 'quote', '{}' );
		if ( is_wp_error( $quote ) || 200 !== $quote['status'] ) {
			return;
		}
		$plan = json_decode( $quote['body'], true );
		if ( ! is_array( $plan ) || 'premium' !== ( $plan['plan'] ?? '' ) ) {
			return;
		}
		$dispute = Representments_Payments::get_dispute( $id );
		// Closed statuses only: anything else, including a status WooPayments adds later, stays here.
		if ( is_wp_error( $dispute ) || ! is_array( $dispute ) || ! in_array( (string) ( $dispute['status'] ?? '' ), array( 'won', 'lost', 'warning_closed', 'prevented' ), true ) ) {
			return;
		}
		// Whether it is live or a test chargeback, so a live result can count.
		$summary = Representments_Rest::list_summary( $dispute );
		if ( is_bool( $dispute['livemode'] ?? null ) ) {
			$summary['livemode'] = $dispute['livemode'];
		}
		$payload = array(
			'scope'   => 'closed',
			'unfiled' => true,
			'dispute' => $summary,
		);
		$body    = (string) wp_json_encode( $payload );
		if ( Representments_Pan::in_payload( $payload ) ) {
			return;
		}
		Representments_Client::send( 'POST', 'outcome', $body );
	}

	/**
	 * The 3-monthly price band recheck: sends the 90-day average sale. The server
	 * decides whether anything is due, and tells the merchant 30 days before a
	 * price changes.
	 */
	public static function band_check(): void {
		if ( ! Representments_Store::connected() ) {
			return;
		}
		Representments_Client::post_json(
			'band',
			array(
				'atv'      => Representments_Orders::average_order_value(),
				'currency' => get_woocommerce_currency(),
			),
			10
		);
	}

	/**
	 * Tells our server, which sends the email. Amount and deadline only.
	 *
	 * @param string $kind    new_dispute or deadline_soon.
	 * @param array  $dispute Dispute.
	 * @param int    $due     Deadline, Unix seconds.
	 */
	private static function notify( string $kind, array $dispute, int $due ): void {
		if ( ! Representments_Store::connected() ) {
			return;
		}
		Representments_Client::post_json(
			'notify',
			array(
				'kind'     => $kind,
				'dueBy'    => $due,
				'amount'   => (int) ( $dispute['amount'] ?? 0 ),
				'currency' => (string) ( $dispute['currency'] ?? '' ),
			),
			10
		);
	}
}
