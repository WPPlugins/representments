"use client";

/**
 * Same authed-fetch pattern as RadarBoot.tsx: reads the App Bridge session
 * token directly off `window.shopify` (never `@shopify/app-bridge-react`) and
 * attaches it as a bearer token. Duplicated here rather than imported because
 * RadarBoot's copy is module-private and this lives in a different screen
 * family (the Fight list and letter screens, not the dashboard boot).
 */

type AppBridgeGlobal = { idToken: () => Promise<string> };

function appBridge(): AppBridgeGlobal {
  const w = window as unknown as { shopify?: AppBridgeGlobal };
  if (!w.shopify) {
    throw new Error("App Bridge is not loaded (open the app inside Shopify admin).");
  }
  return w.shopify;
}

/**
 * A `FormData` body must not carry an explicit Content-Type: the fetch
 * implementation sets it itself, with the multipart boundary the parser on
 * the other end needs. Every other caller sends JSON, so that stays the
 * default.
 */
export async function authedFetch(input: string, init: RequestInit = {}): Promise<Response> {
  const token = await appBridge().idToken();
  const isFormData = typeof FormData !== "undefined" && init.body instanceof FormData;
  return fetch(input, {
    ...init,
    headers: {
      ...(init.headers ?? {}),
      Authorization: `Bearer ${token}`,
      ...(isFormData ? {} : { "Content-Type": "application/json" }),
    },
  });
}
