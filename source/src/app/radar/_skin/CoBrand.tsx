"use client";
import { createContext, useContext, type ReactNode } from "react";
import { PLATFORM_MARKS, PLATFORM_NAMES, type Platform } from "@/components/site/platform-marks";

/** The channel an app screen is shown in. One set of screens serves all three;
 *  only this, the platform's logo and the platform's data differ. */
export type Channel = Platform;

const ChannelContext = createContext<Channel | null>(null);

/** Set once at each app's entry (the Shopify and Stripe layouts, the Woo
 *  bundle), so every screen under it names the right platform. */
export function ChannelProvider({ channel, children }: { channel: Channel; children: ReactNode }) {
  return <ChannelContext.Provider value={channel}>{children}</ChannelContext.Provider>;
}

export function useChannel(): Channel | null {
  return useContext(ChannelContext);
}

const HostNavContext = createContext(false);

/** True where the platform draws the app's menu itself: Shopify's App Bridge
 *  `s-app-nav`, mounted by the Shopify layout only when App Bridge loads. The
 *  in-app sidebar gives way only then; the public demo and any Shopify render
 *  without App Bridge keep it, or they would have no menu at all. */
export function HostNavProvider({ value, children }: { value: boolean; children: ReactNode }) {
  return <HostNavContext.Provider value={value}>{children}</HostNavContext.Provider>;
}

export function useHostNav(): boolean {
  return useContext(HostNavContext);
}

/**
 * The part of a logo drawn in the lockup. Shopify and WooCommerce each have a
 * mark inside their logo (the bag, the bubble), so the lockup shows that mark
 * beside "for Shopify" rather than the platform's name twice. Stripe's logo is
 * its name, so it is drawn whole.
 */
const MARK_VIEWBOX: Record<Channel, string> = {
  shopify: "0.3 0.29 110 127.21",
  stripe: PLATFORM_MARKS.stripe.viewBox,
  woo: "0 9.3 8.4 5.6",
};

/**
 * The co-brand line under the master wordmark: the platform's own logo and
 * "for Shopify" (founder, 2026-11-05 and 2026-11-06: logos, and the platform
 * named in words, with no line or divider between them and the wordmark).
 */
export function CoBrand({ platform }: { platform: Channel }) {
  const { d } = PLATFORM_MARKS[platform];
  // Founder, 2026-11-09: the Shopify bag is not drawn in the app, only the
  // words, so the app and its listing screenshots agree (App Store 4.4.3).
  const drawn = platform !== "shopify";
  const logo = drawn ? (
    <svg className="rep-cobrand-logo" viewBox={MARK_VIEWBOX[platform]} aria-hidden focusable="false">
      <path d={d} fill="currentColor" />
    </svg>
  ) : null;
  // Stripe's logo is its name, so it reads "for" and then the logo, naming
  // Stripe once (founder, 2026-11-16: "why does it say 'stripe for Stripe'?").
  if (platform === "stripe") {
    return (
      <span className="rep-cobrand" data-channel={platform} data-logo="word">
        <span>for</span>
        {logo}
        <span className="sr-only"> {PLATFORM_NAMES[platform]}</span>
      </span>
    );
  }
  return (
    <span className="rep-cobrand" data-channel={platform} data-logo={drawn ? "mark" : "none"}>
      {logo}
      <span>for {PLATFORM_NAMES[platform]}</span>
    </span>
  );
}
