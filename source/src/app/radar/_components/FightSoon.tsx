import { AppShell } from "./kit";
import { RR_TIERS } from "@/lib/ratio-radar/product";

/**
 * The Fight screen.
 *
 * Fight went on sale on 2026-09-08 and the site describes it as shipped, so
 * this screen stopped saying "Opening shortly" and "it is not open yet": a
 * merchant who has just bought Fight on Shopify should not open a page telling
 * them it does not exist.
 *
 * It still shows no responses, because the drafting is not built. What it says is
 * only what is true — where responses appear, what they are built from, and that
 * the merchant files them — and it does not claim any response is waiting. That
 * gap is real and copy cannot close it; it closes when the drafting ships.
 *
 * It carries no price: price appears on the pricing page, the two marketplace
 * listings and the in-app billing screen, and nowhere else.
 */
export function FightSoon({ basePath = "/radar" }: { basePath?: string }) {
  return (
    <AppShell
      active="fight"
      title={RR_TIERS.premium.label}
      subtitle="Your response, written for the chargeback in front of you."
      basePath={basePath}
      reference
    >
      <section className="rr-panel">
        <div className="rr-cardh"><h3>How Fight works</h3></div>
        <div className="rr-body" style={{ padding: "0 4px 4px", maxWidth: "46rem", lineHeight: 1.65 }}>
          <p>
            Decide tells you which chargebacks are worth fighting. Fight writes
            those responses.
          </p>
          <p style={{ marginTop: 14 }}>
            Each one is built from the chargeback type and from what your own order
            records show, by drafting logic that is maintained as the networks
            publish rule changes and as results come back.
          </p>
          <p style={{ marginTop: 14 }}>
            Your responses appear here, one for each chargeback you decide to fight.
          </p>
        </div>
      </section>
    </AppShell>
  );
}
