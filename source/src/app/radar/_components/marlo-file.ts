/**
 * Art A (founder "Art approved", 2026-11-29): when Fight sends a response,
 * Marlo files it in his office tray. Fight and Marlo live in different parts of
 * the page, so the send is announced here and every Marlo on the page plays it
 * (marlo-rive.tsx fires the .riv's `file` trigger). Where no Marlo is drawn
 * (Stripe), nobody listens and nothing happens.
 */
const EVENT = "marlo:file";

/** A response has just gone: Woo and Stripe on "sent", Shopify on a fresh Place. */
export function marloFiled(): void {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new Event(EVENT));
}

/** Calls `cb` on every send until the returned function is called. */
export function onMarloFiled(cb: () => void): () => void {
  if (typeof window === "undefined") return () => {};
  window.addEventListener(EVENT, cb);
  return () => window.removeEventListener(EVENT, cb);
}
