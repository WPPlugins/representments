<?php
/**
 * Refuses to send a full card number anywhere. The server scans again.
 *
 * @package Representments
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

/** Card-number scan, by Luhn over digit runs of card lengths. */
class Representments_Pan {

	/**
	 * Whether the text holds something that looks like a full card number.
	 *
	 * @param string $text Text to scan.
	 */
	public static function contains( string $text ): bool {
		// Every run of digit groups, then every window of whole consecutive groups
		// at a card length (13 to 16, or 19), as the server does. A greedy single match
		// swallowed trailing digits ("4111111111111111 22" read as 18 digits); an
		// unbroken 23-digit reference still yields only itself and is left alone.
		if ( ! preg_match_all( '/\d+(?:[\s\-.\/_]\d+)*/', $text, $matches ) ) {
			return false;
		}
		foreach ( $matches[0] as $run ) {
			$groups = preg_split( '/[\s\-.\/_]/', $run, -1, PREG_SPLIT_NO_EMPTY );
			$count  = count( $groups );
			for ( $i = 0; $i < $count; $i++ ) {
				$window = '';
				for ( $j = $i; $j < $count; $j++ ) {
					$window .= $groups[ $j ];
					$len     = strlen( $window );
					if ( $len > 19 ) {
						break;
					}
					if ( in_array( $len, array( 13, 14, 15, 16, 19 ), true ) && false !== strpos( '23456', $window[0] ) && self::luhn( $window ) ) {
						return true;
					}
				}
			}
		}
		return false;
	}

	/**
	 * Whether any merchant-typed value holds a card number. Each value is scanned
	 * on its own. A UUID-shaped value is never a card (about 1 UUID in 800 reads as
	 * a card run), and the request's own envelope ids are skipped. Other keys are
	 * not: a merchant types an account number into `customerId`.
	 *
	 * @param mixed $value A field value, or an array of them.
	 * @param bool  $top   Whether $value is the request's top level.
	 */
	public static function in_fields( $value, bool $top = true ): bool {
		if ( is_array( $value ) ) {
			foreach ( $value as $key => $item ) {
				if ( $top && in_array( $key, array( 'disputeId', 'questionId', 'letterId' ), true ) ) {
					continue;
				}
				if ( self::in_fields( $item, false ) ) {
					return true;
				}
			}
			return false;
		}
		if ( ! is_scalar( $value ) || is_bool( $value ) ) {
			return false;
		}
		$text = trim( (string) $value );
		return ! preg_match( '/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i', $text ) && self::contains( $text );
	}

	/**
	 * Luhn check.
	 *
	 * @param string $digits Digits only.
	 */
	private static function luhn( string $digits ): bool {
		$sum    = 0;
		$double = false;
		for ( $i = strlen( $digits ) - 1; $i >= 0; $i-- ) {
			$d = (int) $digits[ $i ];
			if ( $double ) {
				$d *= 2;
				if ( $d > 9 ) {
					$d -= 9;
				}
			}
			$sum   += $d;
			$double = ! $double;
		}
		return 0 === $sum % 10;
	}
}
