<?php
/**
 * Removes what the plugin stored on this site. The server is told first, while
 * the secret still signs the call, so billing stops at the end of the paid
 * period and the 30-day deletion starts. The call is tried three times. Every
 * option is then deleted, the secret and site id included, whether or not the
 * server confirmed.
 *
 * @package Representments
 */

if ( ! defined( 'WP_UNINSTALL_PLUGIN' ) ) {
	exit;
}

require_once __DIR__ . '/includes/class-representments-migrate.php';
require_once __DIR__ . '/includes/class-representments-store.php';
require_once __DIR__ . '/includes/class-representments-client.php';
require_once __DIR__ . '/includes/class-representments-uninstall.php';
Representments_Uninstall::run();
