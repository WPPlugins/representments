/** Which screen a hash route shows. Plans and Settings are Woo's own; the rest are the shared screens. */
import { RadarDashboard } from "@/app/radar/_components/RadarDashboard";
import { DisputeView, RatioView } from "@/app/radar/_components/PillarViews";
import { HelpView, MethodView } from "@/app/radar/_components/ReferencePages";
import { FightScreen } from "@/app/radar/_components/fight/FightScreen";
import { readFightPathId } from "@/lib/ratio-radar/fight/contract";
import type { Loaded } from "./data";
import type { FightFixture } from "@/app/radar/_components/fight/fight-fixture";
import { PlansScreen } from "./PlansScreen";
import { SettingsScreen } from "./SettingsScreen";
import { StateScreen } from "@/app/radar/_skin/StateScreen";
import { SoloFrame } from "@/app/radar/_skin/SoloFrame";
import { STRIPE_APP_URL } from "./stripe-app-url";
import { ExplainScope } from "@/app/radar/_components/explain-sections";
import { MarloHost } from "./MarloHost";
import { fightGoesToPlans } from "./locked";

const BASE = "#";
const UPGRADE = "#/plans";

/** Marlo's ⓘ and cards: one scope for every WooCommerce screen, so one card is open at a time. Marlo himself sits in the corner (Stage 2). */
export function Screen(props: Parameters<typeof Routes>[0]) {
  return <ExplainScope><MarloHost loaded={props.loaded} route={props.route}><Routes {...props} /></MarloHost></ExplainScope>;
}

function Routes({ route, loaded, reload, fightFixture }: {
  route: string; loaded: Exclude<Loaded, { state: "error" }>; reload: () => void;
  /** Fixture mode only (/radar/woo-fixture): Fight's data with no network. */
  fightFixture?: FightFixture;
}) {
  if (route === "/plans") return <SoloFrame><PlansScreen quote={loaded.quote} read={loaded.read} onChange={reload} /></SoloFrame>;
  if (route === "/help") return <HelpView basePath={BASE} channel="woo" />;
  if (route === "/settings") return <SoloFrame><SettingsScreen read={loaded.read} onChange={reload} /></SoloFrame>;

  if (route === "/fight" || route.startsWith("/fight/")) {
    // Marlo says the Fight line here, once (MarloHost reads the same rule).
    if (fightGoesToPlans(route, loaded)) {
      return <SoloFrame><PlansScreen quote={loaded.quote} read={loaded.read} onChange={reload} /></SoloFrame>;
    }
    const id = readFightPathId(route.slice("/fight/".length));
    return <FightScreen basePath={BASE} channel="woo" disputeId={route === "/fight" ? undefined : id} fixture={fightFixture} bundle={loaded.state === "ready" ? loaded.bundle : undefined} />;
  }

  if (route === "/method") return <MethodView basePath={BASE} bundle={loaded.state === "ready" ? loaded.bundle : undefined} />;

  if (loaded.state === "no_payments") {
    // Founder ruling 2026-11-11: a store on the WooCommerce Stripe Gateway is pointed to the Stripe app. A link only, no call.
    if (loaded.read.stripeGateway) {
      const note = <>Your cards go through the Stripe Gateway, so your chargebacks are in your Stripe account. <a href={STRIPE_APP_URL} target="_blank" rel="noopener noreferrer">representments.com for Stripe</a> works there directly.</>;
      return <StateScreen title="This store isn't on WooPayments"><p>{note}</p></StateScreen>;
    }
    // Only WooPayments is read (app review I6). // Approved by the founder, 2026-11-17.
    return <StateScreen title="This store isn't on WooPayments"><p>Set up WooPayments in WooCommerce, then come back.</p></StateScreen>;
  }
  if (loaded.state === "unreadable_payments") {
    return <StateScreen title="We could not read WooPayments" actions={<button type="button" className="s16-pri" onClick={reload}>Try again</button>}><p>Your figures will appear once WooPayments answers.</p></StateScreen>;
  }
  if (loaded.state !== "ready") {
    return <StateScreen title="Your figures will appear here"><p>They start with your first settled card sale.</p></StateScreen>;
  }

  // Fixture mode (fightFixture set) has nothing to re-read, so no Refresh,
  // as on the Shopify and Stripe fixture screens.
  const shared = { bundle: loaded.bundle, basePath: BASE, upgradeUrl: UPGRADE, onRefresh: fightFixture ? undefined : reload };
  if (route === "/measure") return <RatioView {...shared} channel="woo" priceBand={loaded.quote?.band} />;
  if (route === "/decide") return <DisputeView {...shared} channel="woo" />;
  return <RadarDashboard {...shared} channel="woo" />;
}
