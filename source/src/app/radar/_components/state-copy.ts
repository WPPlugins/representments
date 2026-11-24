// Merchant-facing state messages shared by the Shopify and Stripe boots.
// Customer-service voice: report what happened, never admit fault
// (founder ruling 2026-10-10).

export function syncFailedMessage(platform: "Shopify" | "Stripe"): string {
  return `Your latest chargeback data from ${platform} didn't come through this time. Our team has been notified, and your figures will appear here after the next read.`;
}
