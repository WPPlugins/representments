/**
 * Makes the new-chargeback notice's dismiss button stick: tells WordPress to
 * forget the disputes it was about, so it does not come back on the next page.
 */
( function () {
	document.addEventListener( 'click', function ( event ) {
		var button = event.target.closest( '.representments-notice .notice-dismiss' );
		if ( ! button || typeof window.ajaxurl !== 'string' ) {
			return;
		}
		var notice = button.closest( '.representments-notice' );
		var data = new FormData();
		data.append( 'action', 'representments_dismiss_notice' );
		data.append( '_ajax_nonce', notice.getAttribute( 'data-nonce' ) || '' );
		window.fetch( window.ajaxurl, { method: 'POST', body: data, credentials: 'same-origin' } );
	} );
} )();
