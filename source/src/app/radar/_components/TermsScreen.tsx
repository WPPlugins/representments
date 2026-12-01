"use client";
/**
 * The terms screen in the Shopify and Stripe apps (master build plan item 9,
 * S2). Shown after the install handshake, in place of the app, whenever the
 * server answers 428 terms_required: a first open, an install from before S2,
 * or one that accepted an older TERMS_VERSION. Until this records an
 * acceptance the app shows nothing, opens no chargeback, files nothing and
 * takes no charge (src/lib/ratio-radar/terms-gate.ts). Background syncs (the
 * daily alert sweep, data webhooks, the Stripe install's first sync) still run.
 *
 * The words are founder-approved (#1244, 2026-11-29). The box follows the Woo
 * consent box (ConsentScreen, founder-approved 2026-11-26) without its pooling
 * sentence, which the founder kept off this screen. One box, one button, a link
 * to the live terms that opens in a new tab so the embedded app is not
 * navigated away.
 */
import { useState } from "react";
import { TERMS_VERSION } from "@/lib/legal/terms-version";
import { StateScreen } from "../_skin/StateScreen";

export const TERMS_URL = "https://representments.com/terms";

/** Founder-approved on #1244 (2026-11-29). Customer copy says chargeback, never dispute. */
export const TERMS_COPY = {
  title: "Agree to the terms to start",
  // Founder yes on #1244 (2026-11-29): "store" on Shopify, "account" on Stripe.
  body: {
    shopify: "representments.com reads this store's payments and chargebacks to show your chargeback rate and recommend which chargebacks to fight. Agree to the terms to see your figures.",
    stripe: "representments.com reads this account's payments and chargebacks to show your chargeback rate and recommend which chargebacks to fight. Agree to the terms to see your figures.",
  },
  reacceptTitle: "Our terms have changed",
  reacceptBody: "Agree to the current terms to keep using the app. No response is sent for you until you do.",
  boxBefore: "I agree to the ",
  boxLink: "terms",
  boxAfter: ".",
  button: "Agree and continue",
  failed: "We couldn't record your agreement. Try again in a moment.",
} as const;

export function TermsScreen({
  channel,
  reaccept,
  accept,
  onAccepted,
}: {
  /** Which app: the body says "store" on Shopify and "account" on Stripe. */
  channel: "shopify" | "stripe";
  /** An older version is on record: say the terms changed. */
  reaccept: boolean;
  /** Posts the acceptance for this channel with the version the screen shows. */
  accept: (termsVersion: string) => Promise<Response>;
  onAccepted: () => void;
}) {
  const [agreed, setAgreed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);

  async function submit() {
    if (!agreed || busy) return;
    setBusy(true);
    setFailed(false);
    let ok = false;
    try {
      const res = await accept(TERMS_VERSION);
      ok = res.ok;
      // The terms changed since this screen loaded: reload, so the new terms
      // (and their version) are shown and accepted, never the old ones.
      if (res.status === 409) {
        const body = (await res.json().catch(() => ({}))) as { error?: string };
        if (body.error === "terms_changed") {
          window.location.reload();
          return;
        }
      }
    } catch {
      ok = false;
    }
    setBusy(false);
    if (ok) onAccepted();
    else setFailed(true);
  }

  return (
    <StateScreen
      title={reaccept ? TERMS_COPY.reacceptTitle : TERMS_COPY.title}
      actions={
        <button type="button" className="s16-pri" disabled={!agreed || busy} onClick={submit}>
          {TERMS_COPY.button}
        </button>
      }
    >
      <p>{reaccept ? TERMS_COPY.reacceptBody : TERMS_COPY.body[channel]}</p>
      <label className="rep-consent" data-terms-box="">
        <input type="checkbox" checked={agreed} onChange={(e) => setAgreed(e.target.checked)} />{" "}
        <span>
          {TERMS_COPY.boxBefore}
          <a href={TERMS_URL} target="_blank" rel="noreferrer">{TERMS_COPY.boxLink}</a>
          {TERMS_COPY.boxAfter}
        </span>
      </label>
      {failed ? <p role="alert">{TERMS_COPY.failed}</p> : null}
    </StateScreen>
  );
}
