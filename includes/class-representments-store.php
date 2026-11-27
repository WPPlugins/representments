<?php
/**
 * Connection state, kept in options. Nothing here reaches our servers until the
 * merchant clicks connect.
 *
 * @package Representments
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

/** The site's connection to representments.com. */
class Representments_Store {

	/** Whether this site has connected. */
	public static function connected(): bool {
		return '' !== self::site_id() && '' !== self::secret();
	}

	/** The site id our server gave us. */
	public static function site_id(): string {
		return (string) get_option( 'representments_site_id', '' );
	}

	/** The signing secret. */
	public static function secret(): string {
		return (string) get_option( 'representments_site_secret', '' );
	}

	/** This site's URL, in the form the connect callback proved. */
	public static function site_url(): string {
		return untrailingslashit( home_url() );
	}

	/**
	 * Stores a new connection.
	 *
	 * @param string $site_id Site id.
	 * @param string $secret  Signing secret.
	 */
	public static function save( string $site_id, string $secret ): void {
		update_option( 'representments_site_id', $site_id, false );
		update_option( 'representments_site_secret', $secret, false );
		update_option( 'representments_actor_user_id', get_current_user_id(), false );
		update_option( 'representments_consent_at', gmdate( 'c' ), false );
	}

	/** Forgets the connection. */
	public static function clear(): void {
		foreach ( array( 'representments_site_id', 'representments_site_secret', 'representments_actor_user_id', 'representments_consent_at', 'representments_terms_version' ) as $option ) {
			delete_option( $option );
		}
	}
}
