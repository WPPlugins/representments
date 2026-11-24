/** Locked words (messaging-locked-2026-11-01). The merchant's own price, before checkout. */
import { useState } from "react";
import { SkinBand } from "@/app/radar/_skin/SkinBand";
import { rrDefaultPriceKey, rrMonthlyPriceUsd } from "@/lib/ratio-radar/product";
import { rest, type Quote, type StoreRead } from "./data";
import { ExplainButton } from "@/app/radar/_components/explain-sections";
import { ExplainSlot } from "@/app/radar/_components/marlo-card";
import { ATV_NAMES } from "@/app/radar/_components/MeasureView";
import { plans as marloPlans } from "@/lib/marlo/sections";

const COPY = {
  headline: "See it. Decide it. Fight it.",
  under: "From the authority on chargeback defense.",
  measure: "A chargeback hygiene check on your store.",
  decide: "We'll tell you when a chargeback isn't worth fighting.",
  fight: "A custom response to every chargeback. Our expertise, built into your store.",
  fairUse: "Fair use applies",
} as const;

/** Stripe's hosted pages: checkout, the billing portal, and a plan change's invoice. */
const STRIPE_HOSTS = new Set(["checkout.stripe.com", "billing.stripe.com", "invoice.stripe.com"]);

/** The browser is only ever sent to a Stripe-hosted https page (the plugin checks the same). */
export function stripeUrlOk(url: unknown): url is string {
  if (typeof url !== "string" || !url.startsWith("https://")) return false;
  try {
    const u = new URL(url);
    return u.protocol === "https:" && STRIPE_HOSTS.has(u.hostname) && !u.username && !u.password && !u.port;
  } catch {
    return false;
  }
}

const monthly = (n: number) => `$${n} a month, no commission`;

export function PlansScreen({ quote, read, onChange }: { quote: Quote | null; read: StoreRead; onChange: () => void }) {
  const [annual, setAnnual] = useState(false);
  const [code, setCode] = useState("");
  const [error, setError] = useState<string | null>(null);

  async function connect() {
    const res = await rest<{ code?: string }>("connect", { method: "POST", body: JSON.stringify({ referralCode: code }) });
    if (!res.ok && res.json?.code === "representments_account_changed") {
      return setError("This address is connected under a different WooPayments account. Email hello@representments.com and we will move it for you.");
    }
    if (!res.ok) return setError("We could not connect this site. Try again in a moment.");
    onChange();
  }
  async function choose(plan: "decide" | "fight") {
    const res = await rest<{ url?: string; existing?: boolean; same?: boolean; error?: string }>("checkout", {
      method: "POST",
      body: JSON.stringify({ plan, interval: annual ? "annual" : "monthly", referralCode: code }),
    });
    // A paying store's plan changes in place. It goes to a page only when the
    // change needs paying for there.
    if (res.status === 402) return setError("Your card was not charged, so your plan has not changed. Update your card in Cancel or change plan.");
    if (res.ok && res.json.same) return setError("You are already on this plan.");
    if (res.ok && res.json.existing && !res.json.url) return onChange();
    if (!res.ok || !stripeUrlOk(res.json.url)) return setError("We could not open checkout. Try again in a moment.");
    window.location.href = res.json.url;
  }

  async function manage() {
    const res = await rest<{ url?: string }>("portal", { method: "POST", body: "{}" });
    if (!res.ok || !stripeUrlOk(res.json.url)) return setError("We could not open your billing page. Try again in a moment.");
    window.location.href = res.json.url;
  }

  const price = (p: "decide" | "fight") => {
    // Before connecting there is no band yet: the lowest band's price, from product.ts.
    if (!quote) return `From $${rrMonthlyPriceUsd(p === "decide" ? "standard" : "premium", rrDefaultPriceKey("woo"))} a month, no commission`;
    const q = quote.plans[p];
    return annual ? `$${q.annualUsd} a year, no commission` : monthly(q.monthlyUsd);
  };

  return (
    <div className="rep-screen">
      {/* The skin's Dot (::after) is the headline's full stop. */}
      <h1>{COPY.headline.replace(/\.$/, "")}</h1>
      <ExplainButton section="plans" title="your price" />
      <ExplainSlot section="plans" items={() => quote
        ? marloPlans({ band: ATV_NAMES[quote.band], decide: `$${quote.plans.decide.monthlyUsd}`, fight: `$${quote.plans.fight.monthlyUsd}` })
        : marloPlans({ band: null, decide: `$${rrMonthlyPriceUsd("standard", rrDefaultPriceKey("woo"))}`, fight: `$${rrMonthlyPriceUsd("premium", rrDefaultPriceKey("woo"))}` })} />
      <SkinBand note={COPY.under} facts={quote && quote.plan !== "free" ? [{ label: "Your plan", value: quote.plan === "premium" ? "Fight" : "Decide" }] : []} />
      {!read.connected ? (
        <div className="rep-stack">
          <p className="rep-mute">Connecting sends your site address, your email and your WooPayments account id to representments.com, and then your average order value once a day to set your price.</p>
          <input className="rep-field" aria-label="Partner code" placeholder="Partner code" value={code} onChange={(e) => setCode(e.target.value)} />
          <button type="button" className="rep-cta" onClick={connect}>Connect this store</button>
        </div>
      ) : (
        <div className="rep-interval">
          <button type="button" aria-pressed={!annual} onClick={() => setAnnual(false)}>Monthly</button>
          <button type="button" aria-pressed={annual} onClick={() => setAnnual(true)}>Annual, 2 months free</button>
        </div>
      )}
      {read.connected && quote && quote.plan !== "free" ? (
        <div className="rep-stack">
          <button type="button" className="rep-ghost" onClick={manage}>Cancel or change plan</button>
        </div>
      ) : null}
      {error ? <p role="alert">{error}</p> : null}
      <div className="rep-plan-grid">
        <section className="rep-plan">
          <h2>Measure</h2>
          <p className="rep-price">Free</p>
          <p>{COPY.measure}</p>
          <p>{COPY.fairUse}</p>
        </section>
        <section className="rep-plan">
          <h2>Decide</h2>
          <p className="rep-price">{price("decide")}</p>
          <p>{COPY.decide}</p>
          {read.connected && quote?.plan !== "standard" ? <button type="button" className={quote?.plan === "free" || !quote ? "rep-ghost" : "rep-cta"} onClick={() => choose("decide")}>Choose Decide</button> : null}
          <p>{COPY.fairUse}</p>
        </section>
        <section className="rep-plan">
          <h2>Fight</h2>
          <p className="rep-price">{price("fight")}</p>
          <p>{COPY.fight}</p>
          {read.connected && quote?.plan !== "premium" ? <button type="button" className="rep-cta" onClick={() => choose("fight")}>Choose Fight</button> : null}
          <p>{COPY.fairUse}</p>
        </section>
      </div>
    </div>
  );
}
