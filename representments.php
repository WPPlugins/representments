<?php
/**
 * Plugin Name:       representments.com for WooCommerce
 * Plugin URI:        https://representments.com/apps
 * Description:       See every open WooPayments chargeback and its deadline free with Measure. Decide tells you which to fight, and Fight writes the response.
 * Version:           0.4.0
 * Requires at least: 6.6
 * Requires PHP:      7.4
 * Requires Plugins:  woocommerce
 * WC requires at least: 8.0
 * WC tested up to:   11.3
 * Author:            ANDAMENTO LLC
 * Author URI:        https://representments.com
 * License:           GPL-2.0-or-later
 * License URI:       https://www.gnu.org/licenses/gpl-2.0.html
 * Text Domain:       representments
 *
 * @package Representments
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

define( 'REPRESENTMENTS_VERSION', '0.4.0' );
define( 'REPRESENTMENTS_FILE', __FILE__ );
define( 'REPRESENTMENTS_DIR', plugin_dir_path( __FILE__ ) );

require_once REPRESENTMENTS_DIR . 'includes/class-representments-migrate.php';
require_once REPRESENTMENTS_DIR . 'includes/class-representments-store.php';
require_once REPRESENTMENTS_DIR . 'includes/class-representments-client.php';
require_once REPRESENTMENTS_DIR . 'includes/class-representments-payments.php';
require_once REPRESENTMENTS_DIR . 'includes/class-representments-orders.php';
require_once REPRESENTMENTS_DIR . 'includes/class-representments-pan.php';
require_once REPRESENTMENTS_DIR . 'includes/class-representments-marlo.php';
require_once REPRESENTMENTS_DIR . 'includes/class-representments-rest.php';
require_once REPRESENTMENTS_DIR . 'includes/class-representments-admin.php';
require_once REPRESENTMENTS_DIR . 'includes/class-representments-scheduler.php';

add_action(
	'before_woocommerce_init',
	static function () {
		if ( class_exists( '\Automattic\WooCommerce\Utilities\FeaturesUtil' ) ) {
			\Automattic\WooCommerce\Utilities\FeaturesUtil::declare_compatibility( 'custom_order_tables', REPRESENTMENTS_FILE, true );
			\Automattic\WooCommerce\Utilities\FeaturesUtil::declare_compatibility( 'cart_checkout_blocks', REPRESENTMENTS_FILE, true );
		}
	}
);

add_action( 'plugins_loaded', array( 'Representments_Migrate', 'run' ), 5 );
add_action( 'rest_api_init', array( 'Representments_Rest', 'register_routes' ) );
add_action( 'admin_menu', array( 'Representments_Admin', 'register_menu' ), 60 );
add_action( 'admin_enqueue_scripts', array( 'Representments_Admin', 'enqueue' ) );
add_action( 'admin_notices', array( 'Representments_Admin', 'notices' ) );
add_action( 'wp_ajax_representments_dismiss_notice', array( 'Representments_Admin', 'dismiss_notice' ) );
add_action( 'init', array( 'Representments_Scheduler', 'init' ) );

register_activation_hook( __FILE__, array( 'Representments_Scheduler', 'activate' ) );
register_deactivation_hook( __FILE__, array( 'Representments_Scheduler', 'unschedule' ) );
