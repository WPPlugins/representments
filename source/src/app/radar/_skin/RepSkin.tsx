"use client";
import type { ReactNode } from "react";
import { ChannelProvider, HostNavProvider, type Channel } from "./CoBrand";
import { SkinProvider } from "./SkinBand";

/**
 * The one wrapper every app entry puts its screens in: the shared paper skin
 * (skin.css applies only inside `data-rep-skin`) and the channel the screens
 * name. Shopify and Stripe mount it in their layouts, WooCommerce in its
 * bundle, so all three render the same screens under the same rules.
 */
export function RepSkin({ channel, hostNav = false, children }: {
  channel: Channel;
  /** The platform draws the app's menu (Shopify App Bridge). See HostNavProvider. */
  hostNav?: boolean;
  children: ReactNode;
}) {
  return (
    <SkinProvider>
      <ChannelProvider channel={channel}>
        <HostNavProvider value={hostNav}>
          <div data-rep-skin="" className="rep-app">{children}</div>
        </HostNavProvider>
      </ChannelProvider>
    </SkinProvider>
  );
}
