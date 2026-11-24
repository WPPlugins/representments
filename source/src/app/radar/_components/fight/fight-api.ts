"use client";

/**
 * The one thing that differs between the Shopify and Stripe Fight screens on
 * the fetch layer: the API base path, and how the request authenticates.
 * Shopify is embedded and authenticates every request with an App Bridge
 * session token (see authed-fetch.ts). The Stripe workspace is a plain
 * browser tab opened from the Stripe dashboard; it authenticates with the
 * rr_stripe_ws cookie the workspace session already set, so the fetch here
 * carries no Authorization header and relies on the cookie riding along with
 * `credentials: "same-origin"`.
 */

import { authedFetch } from "./authed-fetch";
import { wooConfig, wooFightFetch } from "./woo-fetch";
import type { FightChannelName } from "./fight-api-types";

export interface FightApi {
  base: string;
  fetch: (url: string, init?: RequestInit) => Promise<Response>;
}

async function cookieFetch(input: string, init: RequestInit = {}): Promise<Response> {
  const isFormData = typeof FormData !== "undefined" && init.body instanceof FormData;
  return fetch(input, {
    ...init,
    credentials: "same-origin",
    headers: {
      ...(init.headers ?? {}),
      ...(isFormData ? {} : { "Content-Type": "application/json" }),
    },
  });
}

export function fightApi(channel: FightChannelName = "shopify"): FightApi {
  if (channel === "woo") return { base: `${wooConfig().rest}fight`, fetch: wooFightFetch };
  return channel === "stripe"
    ? { base: "/radar/api/workspace/fight", fetch: cookieFetch }
    : { base: "/radar/api/fight", fetch: (u, i) => authedFetch(u, i) };
}
