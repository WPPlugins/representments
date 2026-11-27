/**
 * The consent before Connect (master build plan item 9, S3). Nothing leaves the
 * store until the merchant ticks the box and presses Connect, and the connect
 * request names the terms version they accepted, which the plugin passes on and
 * the server records (src/app/radar/api/woo/connect/route.ts).
 *
 * The line on what connecting sends is founder-approved (2026-11-06) and kept
 * word for word. The box's wording is founder-approved (2026-11-26).
 *
 * The box refers to the terms' clause on pooling results across stores
 * (messages/en/terms.json, section id "cross-store-pooling", counsel-approved
 * 2026-11-26). TERMS_VERSION moved to that date with it.
 *
 * Only the version constant is imported from src/lib/legal: the recorder pulls
 * Sentry and Supabase, which do not belong in the plugin bundle.
 */
import { useState } from "react";
import { TERMS_VERSION } from "@/lib/legal/terms-version";
import { rest } from "./data";

export const SENDS_LINE =
  "Connecting sends your site address, your email and your WooPayments account id to representments.com, and then your average order value once a day to set your price.";

export const TERMS_URL = "https://representments.com/terms";

export function ConsentScreen({ onConnected, onError }: { onConnected: () => void; onError: (message: string) => void }) {
  const [agreed, setAgreed] = useState(false);
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);

  async function connect() {
    if (!agreed || busy) return;
    setBusy(true);
    let res: Awaited<ReturnType<typeof rest<{ code?: string }>>>;
    try {
      res = await rest<{ code?: string }>("connect", {
        method: "POST",
        body: JSON.stringify({ referralCode: code, termsVersion: TERMS_VERSION }),
      });
    } catch {
      setBusy(false);
      return onError("We could not connect this site. Try again in a moment.");
    }
    setBusy(false);
    if (!res.ok && res.json?.code === "representments_account_changed") {
      return onError("This address is connected under a different WooPayments account. Email hello@representments.com and we will move it for you.");
    }
    if (!res.ok) return onError("We could not connect this site. Try again in a moment.");
    onConnected();
  }

  return (
    <div className="rep-stack">
      <p className="rep-mute">{SENDS_LINE}</p>
      <input className="rep-field" aria-label="Partner code" placeholder="Partner code" value={code} onChange={(e) => setCode(e.target.value)} />
      <label className="rep-consent">
        <input type="checkbox" checked={agreed} onChange={(e) => setAgreed(e.target.checked)} />{" "}
        I agree to the <a href={TERMS_URL} target="_blank" rel="noreferrer">terms</a>, and to the result of each
        chargeback we send a response to being added, without customer details, to the win rates we learn from across stores.
      </label>
      <button type="button" className="rep-cta" disabled={!agreed || busy} onClick={connect}>Connect this store</button>
    </div>
  );
}
