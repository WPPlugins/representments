<?php
/**
 * What uninstall.php runs. The server is told first, while the secret still
 * signs the call, so billing stops and the 30-day deletion starts. The call is
 * retried. Every option the plugin stored is then removed, the site secret
 * included, whether or not the server confirmed (WordPress.org review
 * 2026-11-11); the readme tells the merchant to write to us if billing does
 * not stop.
 *
 * @package Representments
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

/** Uninstall. */
class Representments_Uninstall {

	/** Server attempts before giving up. */
	const ATTEMPTS = 3;

	/**
	 * Seconds each attempt may take. WordPress runs uninstall inside the admin's
	 * delete request, so every attempt timing out must still end well inside a
	 * 30-second PHP limit: 3 x 5 = 15 seconds, with no pause between attempts.
	 */
	const TIMEOUT = 5;

	/**
	 * Tells the server, then removes what the plugin stored. Returns whether the
	 * server confirmed.
	 */
	public static function run(): bool {
		Representments_Migrate::run();
		$confirmed = ! Representments_Store::connected();
		for ( $i = 0; ! $confirmed && $i < self::ATTEMPTS; $i++ ) {
			$res       = Representments_Client::send( 'POST', 'uninstall', '{}', 'application/json', self::TIMEOUT );
			$confirmed = ! is_wp_error( $res ) && $res['status'] >= 200 && $res['status'] < 300;
		}

		foreach ( Representments_Migrate::OPTIONS as $option ) {
			delete_option( 'representments_' . $option );
			delete_option( Representments_Migrate::LEGACY_PREFIX . $option );
		}
		delete_option( Representments_Migrate::SCHEMA_OPTION );
		delete_transient( 'representments_connect_nonce' );
		delete_transient( 'representments_disputes_cache' );

		if ( function_exists( 'as_unschedule_all_actions' ) ) {
			as_unschedule_all_actions( 'representments_daily' );
			as_unschedule_all_actions( 'representments_outcome' );
			as_unschedule_all_actions( 'representments_autofile' );
			as_unschedule_all_actions( 'representments_closure' );
		}
		return $confirmed;
	}
}
