<?php
/**
 * Marlo's memory on this site: the visit record, the per-chargeback "told"
 * flags and the higher-plan topics already said, kept in one WordPress option so nothing about Marlo leaves the store.
 * A visit is the first app open in a 30-minute window. The daily job's
 * representments_seen_disputes cannot serve as the visit set: the job writes it,
 * not the merchant's visits, so a chargeback it saw first would never be new.
 *
 * @package Representments
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

/** Marlo's visit record. */
class Representments_Marlo {

	const OPTION = 'representments_marlo';

	/** Quiet time, in seconds, after which the next open is a new visit. */
	const VISIT_GAP = 1800;

	/** A told flag is forgotten this long after it was set, well after any deadline it was about. */
	const TOLD_KEEP = 60 * 86400;

	/** Most ids and told flags kept. */
	const MAX_IDS = 500;

	/** The moments that can be said once per visit. */
	const MOMENTS = array( 'new', 'won' );

	/** The higher-plan topics whose line is said once, ever (the app keeps the same list: speak.ts TOPICS). */
	const TOPICS = array( 'fight' );

	/**
	 * Records an app open and returns what Marlo needs to decide what to say.
	 *
	 * @param mixed $open The chargeback ids open on the screens now; absent when no figures
	 *                    were read, which keeps the visit set (Stage 3 fix 1).
	 * @param int   $now  Unix time.
	 */
	public static function visit( $open, int $now ): array {
		$stored = get_option( self::OPTION, null );
		$rec    = self::read( $stored );
		if ( ! is_array( $stored ) || ! isset( $stored['last'] ) ) {
			$rec['prev']    = null;
			$rec['said']    = array();
			$rec['tellnow'] = array();
		} elseif ( $now - $rec['last'] > self::VISIT_GAP ) {
			// Until a visit has read figures there is no earlier set, so nothing is new.
			$rec['prev']    = $rec['read'] ? $rec['ids'] : null;
			$rec['said']    = array();
			$rec['tellnow'] = array();
		}
		$ids = is_array( $open ) ? self::ids( $open ) : $rec['ids'];
		if ( is_array( $open ) ) {
			$rec['read'] = true;
		}
		if ( in_array( 'new', $rec['said'], true ) ) {
			// "New" was already said this visit: a chargeback that arrived since
			// stays out of the set, so the next visit calls it new (Stage 3 review).
			$ids = array_values( array_intersect( $ids, $rec['ids'] ) );
		}
		if ( in_array( 'won', $rec['said'], true ) ) {
			// "Won" was already said this visit: a chargeback that closes since
			// stays in the set, so the next visit can still say it was won.
			$ids = array_slice( array_values( array_merge( $ids, array_diff( $rec['ids'], $ids ) ) ), 0, self::MAX_IDS );
		}
		$rec['ids']  = $ids;
		$rec['last'] = $now;
		$rec['told'] = self::prune( $rec['told'], $now );
		update_option( self::OPTION, $rec, false );
		return self::view( $rec );
	}

	/**
	 * Saves what was shown, or the "Don't open by itself" switch.
	 *
	 * @param array $patch said, told, topics, welcomed, introduced, quiet.
	 * @param int   $now   Unix time.
	 */
	public static function note( array $patch, int $now ): array {
		$rec = self::read( get_option( self::OPTION, null ) );
		if ( isset( $patch['said'] ) && is_array( $patch['said'] ) ) {
			$rec['said'] = array_values( array_unique( array_merge( $rec['said'], array_values( array_intersect( self::MOMENTS, $patch['said'] ) ) ) ) );
		}
		if ( isset( $patch['told'] ) ) {
			foreach ( self::ids( $patch['told'] ) as $id ) {
				$rec['told'][ $id ] = $now + self::TOLD_KEEP;
			}
			// Told this visit: a tap on Marlo may show these again until the visit ends (Stage 3 fix 3).
			$rec['tellnow'] = self::ids( array_merge( $rec['tellnow'], self::ids( $patch['told'] ) ) );
			$rec['told'] = self::prune( $rec['told'], $now );
		}
		if ( isset( $patch['topics'] ) && is_array( $patch['topics'] ) ) {
			// Kept for good: no visit and no date clears a said topic.
			$rec['topics'] = array_values( array_intersect( self::TOPICS, array_merge( $rec['topics'], $patch['topics'] ) ) );
		}
		foreach ( array( 'welcomed', 'introduced', 'quiet' ) as $flag ) {
			if ( isset( $patch[ $flag ] ) ) {
				$rec[ $flag ] = rest_sanitize_boolean( $patch[ $flag ] );
			}
		}
		update_option( self::OPTION, $rec, false );
		return self::view( $rec );
	}

	/**
	 * The stored record, with every field in its expected form.
	 *
	 * @param mixed $stored The option as stored.
	 */
	private static function read( $stored ): array {
		$s    = is_array( $stored ) ? $stored : array();
		$told = array();
		foreach ( (array) ( $s['told'] ?? array() ) as $id => $until ) {
			if ( is_string( $id ) && is_int( $until ) ) {
				$key          = self::key( $id );
				$told[ $key ] = max( $until, $told[ $key ] ?? 0 );
			}
		}
		return array(
			'last'       => (int) ( $s['last'] ?? 0 ),
			'ids'        => self::ids( $s['ids'] ?? array() ),
			'prev'       => isset( $s['prev'] ) && is_array( $s['prev'] ) ? self::ids( $s['prev'] ) : null,
			'said'       => array_values( array_intersect( self::MOMENTS, (array) ( $s['said'] ?? array() ) ) ),
			'told'       => $told,
			'topics'     => array_values( array_intersect( self::TOPICS, (array) ( $s['topics'] ?? array() ) ) ),
			'tellnow'    => self::ids( $s['tellnow'] ?? array() ),
			// A record saved before the flag existed came from a figures visit.
			'read'       => isset( $s['read'] ) ? ! empty( $s['read'] ) : isset( $s['last'] ),
			'welcomed'   => ! empty( $s['welcomed'] ),
			'introduced' => ! empty( $s['introduced'] ),
			'quiet'      => ! empty( $s['quiet'] ),
		);
	}

	/**
	 * Chargeback ids as short plain strings, at most MAX_IDS.
	 *
	 * @param mixed $ids Ids from the browser or the option.
	 */
	private static function ids( $ids ): array {
		$out = array();
		foreach ( is_array( $ids ) ? $ids : array() as $id ) {
			if ( ! is_string( $id ) ) {
				continue;
			}
			$id = self::key( sanitize_text_field( $id ) );
			if ( '' !== $id && strlen( $id ) <= 200 ) {
				$out[] = $id;
			}
		}
		return array_slice( array_values( array_unique( $out ) ), 0, self::MAX_IDS );
	}

	/**
	 * The key a chargeback is kept under: its WooPayments id. A store that
	 * connects reads ids as "<siteId>:dp_…", so anything up to the last ":" is
	 * dropped, and records saved either way read the same. WooPayments ids hold
	 * no ":". The app does the same (src/lib/marlo/speak.ts marloKey).
	 *
	 * @param string $id A chargeback id, with or without the site prefix.
	 */
	private static function key( string $id ): string {
		$at = strrpos( $id, ':' );
		return false === $at ? $id : substr( $id, $at + 1 );
	}

	/**
	 * Told flags still in date, the newest MAX_IDS.
	 *
	 * @param array $told Id => forget-after time.
	 * @param int   $now  Unix time.
	 */
	private static function prune( array $told, int $now ): array {
		$told = array_filter(
			$told,
			function ( $until ) use ( $now ) {
				return $until > $now;
			}
		);
		arsort( $told );
		return array_slice( $told, 0, self::MAX_IDS, true );
	}

	/**
	 * What the browser is told.
	 *
	 * @param array $rec The record.
	 */
	private static function view( array $rec ): array {
		return array(
			'previous'   => $rec['prev'],
			'said'       => $rec['said'],
			'told'       => array_keys( $rec['told'] ),
			'topics'     => $rec['topics'],
			'toldNow'    => array_values( array_intersect( $rec['tellnow'], array_keys( $rec['told'] ) ) ),
			'welcomed'   => $rec['welcomed'],
			'introduced' => $rec['introduced'],
			'quiet'      => $rec['quiet'],
		);
	}
}
