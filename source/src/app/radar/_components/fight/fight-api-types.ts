/**
 * The type and the one path the Fight client and the Fight API server share.
 * Plain file: no "use client", no imports, so it is safe for a client
 * component to import directly and for the server-side channel module to
 * re-export without dragging any server code into the client bundle.
 */
export type FightChannelName = "shopify" | "stripe" | "woo";

/** WooPayments' disputes list in WP admin, relative to wp-admin (the plugin's
 *  screens run there): where a Woo merchant opens or accepts a dispute. */
export const WOO_DISPUTES_PATH = "admin.php?page=wc-admin&path=%2Fpayments%2Fdisputes";
