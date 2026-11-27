<?php
/**
 * Moves settings saved under the old rep_ names to the representments_ names,
 * once, so a site that installed an earlier version stays connected.
 *
 * @package Representments
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

/** One-time option migration. */
class Representments_Migrate {

	/** The schema the site is on: '1' after the rename, '2' once auto-filing's settings are gone. */
	const SCHEMA_OPTION = 'representments_schema';

	/** Current schema. */
	const SCHEMA = '2';

	/**
	 * Options the plugin stores, without their prefix. The autofile_ ones were
	 * written by 0.2.6 and earlier; they stay listed so uninstall removes them.
	 */
	const OPTIONS = array(
		'site_id',
		'site_secret',
		'site_url',
		'actor_user_id',
		'seen_disputes',
		'reminded_disputes',
		'new_disputes',
		'referral_code',
		'consent_at',
		'filed_disputes',
		'pending_files',
		'autofile_enabled',
		'autofile_enabled_by',
		'autofile_enabled_at',
		'autofile_unreported',
		'autofile_stopped',
		'schedule_version',
		'marlo',
		'terms_version',
	);

	/** Old prefix, read only by this migration and by uninstall. */
	const LEGACY_PREFIX = 'rep_';

	/**
	 * Brings an older site up to date, once: the rep_ rename, then removes the
	 * settings of the auto-filing that 0.2.7 took out. Its hourly job is removed
	 * by Representments_Scheduler::ensure(), once Action Scheduler is ready.
	 */
	public static function run(): void {
		$schema = (string) get_option( self::SCHEMA_OPTION, '' );
		if ( self::SCHEMA === $schema ) {
			return;
		}
		if ( '1' !== $schema ) {
			self::rename_legacy();
		}
		foreach ( array( 'autofile_enabled', 'autofile_enabled_by', 'autofile_enabled_at', 'autofile_unreported', 'autofile_stopped' ) as $name ) {
			delete_option( 'representments_' . $name );
		}
		update_option( self::SCHEMA_OPTION, self::SCHEMA, false );
	}

	/** Copies each old option to its new name unless one is already there, then deletes the old one. */
	private static function rename_legacy(): void {
		foreach ( self::OPTIONS as $name ) {
			$old = get_option( self::LEGACY_PREFIX . $name, null );
			if ( null === $old ) {
				continue;
			}
			if ( null === get_option( 'representments_' . $name, null ) ) {
				update_option( 'representments_' . $name, $old, false );
			}
			delete_option( self::LEGACY_PREFIX . $name );
		}
		delete_transient( self::LEGACY_PREFIX . 'connect_nonce' );
		delete_transient( self::LEGACY_PREFIX . 'disputes_cache' );
	}
}
