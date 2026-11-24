<?php
/**
 * The admin page, and the one notice: a new dispute, on WooCommerce screens only.
 *
 * @package Representments
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

/** WP admin wiring. */
class Representments_Admin {

	const SLUG = 'representments';

	/** Nonce action and AJAX action for dismissing the notice. */
	const DISMISS_ACTION = 'representments_dismiss_notice';

	/** Adds the page under WooCommerce. */
	public static function register_menu(): void {
		add_submenu_page(
			'woocommerce',
			esc_html__( 'representments.com', 'representments' ),
			esc_html__( 'Chargebacks', 'representments' ),
			'manage_woocommerce',
			self::SLUG,
			array( __CLASS__, 'render' )
		);
	}

	/** The mount point for the app. */
	public static function render(): void {
		echo '<div id="representments-app"></div>';
	}

	/**
	 * Loads the app on our page only.
	 *
	 * @param string $hook Current admin page.
	 */
	public static function enqueue( string $hook ): void {
		if ( 'woocommerce_page_' . self::SLUG !== $hook ) {
			return;
		}
		$url = plugins_url( 'assets/', REPRESENTMENTS_FILE );
		wp_enqueue_style( 'representments-app', $url . 'app.css', array(), REPRESENTMENTS_VERSION );
		wp_enqueue_script( 'representments-app', $url . 'app.js', array( 'react', 'react-dom', 'react-jsx-runtime' ), REPRESENTMENTS_VERSION, true );
		wp_add_inline_script(
			'representments-app',
			'window.REPRESENTMENTS = ' . wp_json_encode(
				array(
					'rest'    => esc_url_raw( rest_url( 'representments/v1/' ) ),
					'nonce'   => wp_create_nonce( 'wp_rest' ),
					'siteUrl' => Representments_Store::site_url(),
					'assets'  => $url,
				)
			) . ';',
			'before'
		);
	}

	/** A notice for new disputes, on WooCommerce's screens. Dismissing it clears it for good. */
	public static function notices(): void {
		$screen = get_current_screen();
		if ( ! $screen || ! current_user_can( 'manage_woocommerce' ) || false === strpos( (string) $screen->id, 'woocommerce' ) ) {
			return;
		}
		$new = get_option( 'representments_new_disputes', array() );
		if ( ! is_array( $new ) || ! $new ) {
			return;
		}
		$count = count( $new );
		$link  = admin_url( 'admin.php?page=' . self::SLUG . '#/fight' );
		printf(
			'<div class="notice notice-warning is-dismissible representments-notice" data-nonce="%s"><p>%s <a href="%s">%s</a></p></div>',
			esc_attr( wp_create_nonce( self::DISMISS_ACTION ) ),
			/* translators: %d: number of new chargebacks. */
			esc_html( sprintf( _n( 'You have %d new chargeback.', 'You have %d new chargebacks.', $count, 'representments' ), $count ) ),
			esc_url( $link ),
			esc_html__( 'See the deadline and get a response', 'representments' )
		);
		wp_enqueue_script( 'representments-notice', plugins_url( 'js/notice.js', REPRESENTMENTS_FILE ), array(), REPRESENTMENTS_VERSION, true );
	}

	/** The notice's dismiss button: forgets the disputes it was about. */
	public static function dismiss_notice(): void {
		check_ajax_referer( self::DISMISS_ACTION );
		if ( ! current_user_can( 'manage_woocommerce' ) ) {
			wp_send_json_error( null, 403 );
		}
		update_option( 'representments_new_disputes', array(), false );
		wp_send_json_success();
	}
}
