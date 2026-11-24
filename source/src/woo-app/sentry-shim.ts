// @sentry/nextjs outside Next: the WP plugin bundle has no Sentry client and
// cannot bundle the Next one (it pulls Node built-ins). The Fight screen only
// reports from the Shopify Place path, which never runs in WP admin.
export function captureMessage(_message: string, _context?: unknown): void {}
export function captureException(_error: unknown, _context?: unknown): void {}
