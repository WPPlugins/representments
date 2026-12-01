/**
 * What Marlo keeps for the tab where the host mounts again on every screen
 * (Shopify loads each screen as a page). "Step aside" lasts the visit (the
 * plugin's and rr_marlo_memory's 30-minute gap); saves that failed wait until
 * the next mount sends them. Storage blocked or absent: nothing is kept, as in
 * WooCommerce, where the host mounts once.
 */
import type { Patch } from "./marlo-host";

/** The same quiet time after which the next open is a new visit (Representments_Marlo::VISIT_GAP). */
export const VISIT_GAP_MS = 30 * 60_000;

function get(key: string): unknown {
  try {
    const raw = window.sessionStorage.getItem(key);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}
function put(key: string, value: unknown) {
  try {
    if (value === null) window.sessionStorage.removeItem(key);
    else window.sessionStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Storage blocked (private window, third-party iframe): kept in memory only.
  }
}

export const sessionAside = {
  read(store: string, now = Date.now()): boolean {
    const at = get(`marlo-aside:${store}`);
    return typeof at === "number" && now - at < VISIT_GAP_MS;
  },
  write(store: string, on: boolean, now = Date.now()) {
    put(`marlo-aside:${store}`, on ? now : null);
  },
};

const LISTS = ["said", "told", "topics"] as const;
const FLAGS = ["welcomed", "introduced", "quiet"] as const;
function isPatch(x: unknown): x is Patch {
  if (!x || typeof x !== "object") return false;
  const p = x as Record<string, unknown>;
  return LISTS.every((k) => p[k] === undefined || (Array.isArray(p[k]) && (p[k] as unknown[]).every((v) => typeof v === "string")))
    && FLAGS.every((k) => p[k] === undefined || typeof p[k] === "boolean");
}

export const sessionUnsaved = {
  read(store: string): Patch | null {
    const p = get(`marlo-unsaved:${store}`);
    return isPatch(p) ? p : null;
  },
  write(store: string, p: Patch | null) {
    put(`marlo-unsaved:${store}`, p);
  },
};
