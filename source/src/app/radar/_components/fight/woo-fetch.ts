"use client";

import { readDisputeQuery, wooOpenBody } from "@/lib/ratio-radar/fight/contract";

/**
 * The Fight fetch layer in WP admin. The browser only talks to the plugin's own
 * REST routes, which sign and forward. Our server cannot read WooPayments, so the
 * disputes are pushed, by the plugin, before each screen that reads them.
 */

export interface WooConfig { rest: string; nonce: string; siteUrl?: string }

export function wooConfig(): WooConfig {
  const c = (window as unknown as { REPRESENTMENTS?: WooConfig }).REPRESENTMENTS;
  if (!c) throw new Error("representments.com for WooCommerce: not loaded in WP admin");
  return c;
}

function call(url: string, init: RequestInit = {}): Promise<Response> {
  const isForm = typeof FormData !== "undefined" && init.body instanceof FormData;
  return fetch(url, {
    ...init,
    credentials: "same-origin",
    headers: {
      ...(init.headers ?? {}),
      "X-WP-Nonce": wooConfig().nonce,
      ...(isForm ? {} : { "Content-Type": "application/json" }),
    },
  });
}

export async function wooFightFetch(input: string, init: RequestInit = {}): Promise<Response> {
  const base = `${wooConfig().rest}fight/`;
  const op = input.slice(base.length);

  if (op.startsWith("list")) {
    await call(`${base}open`, { method: "POST", body: JSON.stringify(wooOpenBody({ scope: "list" })) });
  } else if (op.startsWith("dispute") && (init.method ?? "GET").toUpperCase() === "GET") {
    // A POST here sets or clears the don't-file mark on a chargeback already
    // pushed when its screen opened: nothing to push, and no query to read.
    const id = readDisputeQuery(input);
    if (!id) {
      return new Response(JSON.stringify({ code: "missing_dispute" }), { status: 400, headers: { "content-type": "application/json" } });
    }
    const pushed = await call(`${base}open`, { method: "POST", body: JSON.stringify(wooOpenBody({ id })) });
    if (!pushed.ok) return pushed;
  }

  const res = await call(input, init);
  if (op.startsWith("letter") && res.ok) {
    const { pdfBase64 } = (await res.json()) as { pdfBase64: string };
    const bytes = Uint8Array.from(atob(pdfBase64), (c) => c.charCodeAt(0));
    return new Response(bytes, { status: 200, headers: { "content-type": "application/pdf" } });
  }
  return res;
}
