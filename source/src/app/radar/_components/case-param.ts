import { useEffect, useState } from "react";

/**
 * The `case` a /decide link names (StageAScreens decideHref, Marlo's "Open
 * this chargeback"). Shopify and Stripe route by path, so it is in the search.
 * WooCommerce routes inside WP admin's hash (admin.php?page=representments#/decide?case=…),
 * so it is in the hash. URLSearchParams decodes once, as readFightPathId does
 * for a /fight/ segment, so an encodeURIComponent'd Shopify gid or
 * "<siteId>:dp_…" comes back whole.
 */
export function readCaseParam(loc: Pick<Location, "search" | "hash">): string | null {
  const fromSearch = new URLSearchParams(loc.search).get("case");
  if (fromSearch) return fromSearch;
  const q = loc.hash.indexOf("?");
  return q === -1 ? null : new URLSearchParams(loc.hash.slice(q + 1)).get("case");
}

/** The current `case`, kept up to date as the hash or history changes. */
export function useCaseParam(): string | null {
  const [value, setValue] = useState(() => (typeof window === "undefined" ? null : readCaseParam(window.location)));
  useEffect(() => {
    const on = () => setValue(readCaseParam(window.location));
    window.addEventListener("hashchange", on);
    window.addEventListener("popstate", on);
    return () => {
      window.removeEventListener("hashchange", on);
      window.removeEventListener("popstate", on);
    };
  }, []);
  return value;
}
