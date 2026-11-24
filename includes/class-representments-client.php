<?php
/**
 * Signed calls to representments.com. The twin of src/lib/woo/site-auth.ts.
 *
 * @package Representments
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

/** HTTP client for our server. */
class Representments_Client {

	/** The API base, ending at the /woo segment every signature is relative to. */
	public static function base(): string {
		$default = defined( 'REPRESENTMENTS_API_URL' ) ? REPRESENTMENTS_API_URL : 'https://apps.representments.com/radar/api/woo';
		return untrailingslashit( (string) apply_filters( 'representments_api_url', $default ) );
	}

	/**
	 * The signature headers for one request.
	 *
	 * @param string $site_id Site id.
	 * @param string $secret  Signing secret.
	 * @param string $url     Site URL.
	 * @param string $method  HTTP method.
	 * @param string $path    Route after /woo/, with any query string.
	 * @param string $body    Raw body.
	 * @param int    $ts      Unix seconds.
	 * @return array<string,string>
	 */
	public static function sign( string $site_id, string $secret, string $url, string $method, string $path, string $body, int $ts ): array {
		$message = $ts . '.' . strtoupper( $method ) . '.' . $path . '.' . hash( 'sha256', $body );
		return array(
			'x-rep-site' => $site_id,
			'x-rep-url'  => $url,
			'x-rep-ts'   => (string) $ts,
			'x-rep-sig'  => hash_hmac( 'sha256', $message, $secret ),
		);
	}

	/**
	 * Sends a signed request.
	 *
	 * @param string $method       HTTP method.
	 * @param string $path         Route after /woo/.
	 * @param string $body         Raw body.
	 * @param string $content_type Content type.
	 * @param int    $timeout      Seconds.
	 * @return array{status:int,body:string,type:string}|WP_Error
	 */
	public static function send( string $method, string $path, string $body = '', string $content_type = 'application/json', int $timeout = 30 ) {
		if ( ! Representments_Store::connected() ) {
			return new WP_Error( 'representments_not_connected', __( 'Not connected.', 'representments' ), array( 'status' => 409 ) );
		}
		// The signature covers the route and its query string, as sent.
		$headers = self::sign( Representments_Store::site_id(), Representments_Store::secret(), Representments_Store::site_url(), $method, $path, $body, time() );
		$headers['content-type'] = $content_type;
		$response = wp_remote_request(
			self::base() . '/' . $path,
			array(
				'method'  => $method,
				'headers' => $headers,
				'body'    => 'GET' === $method ? null : $body,
				'timeout' => $timeout,
			)
		);
		if ( is_wp_error( $response ) ) {
			return $response;
		}
		return array(
			'status' => (int) wp_remote_retrieve_response_code( $response ),
			'body'   => (string) wp_remote_retrieve_body( $response ),
			'type'   => (string) wp_remote_retrieve_header( $response, 'content-type' ),
		);
	}

	/**
	 * A signed JSON call, decoded.
	 *
	 * @param string $path    Route after /woo/.
	 * @param array  $payload Body.
	 * @param int    $timeout Seconds.
	 * @return array{status:int,json:array}|WP_Error
	 */
	public static function post_json( string $path, array $payload, int $timeout = 30 ) {
		$sent = self::send( 'POST', $path, (string) wp_json_encode( $payload ), 'application/json', $timeout );
		if ( is_wp_error( $sent ) ) {
			return $sent;
		}
		$json = json_decode( $sent['body'], true );
		return array(
			'status' => $sent['status'],
			'json'   => is_array( $json ) ? $json : array(),
		);
	}
}
