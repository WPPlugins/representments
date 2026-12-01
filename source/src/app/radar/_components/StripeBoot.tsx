"use client";

import { MilestoneProvider, PlansClickWatcher, onceNoter } from "./milestones";
import { useCallback, useEffect, useState, type ReactNode } from "react";
import { RR_PRODUCT_NAME } from "@/lib/ratio-radar/product";
import type { ComputedBundle } from "@/lib/ratio-radar/pipeline";
import type { EvidenceReadiness,
  PlatformRiskAssessment,
} from "@/lib/ratio-radar/payments-core";
import type { EvidenceFetcher } from "./EvidenceCheck";
import { RadarDashboard } from "./RadarDashboard";
import { RatioView, DisputeView } from "./PillarViews";
import { MethodView } from "./ReferencePages";
import { LoadErrorScreen, LoadingScreen, StateScreen } from "../_skin/StateScreen";
import { UnreadablePaymentsPanel } from "./unreadable-payments";
import { syncFailedMessage } from "./state-copy";
import { TermsScreen } from "./TermsScreen";

/**
 * The Stripe workspace twin of RadarBoot. Same loading / onboarding / error
 * state machine and the same honest split between `insufficient_data`
 * (onboarding) and `sync_failed` (a plain we-broke message), but the
 * credential is the rr_stripe_ws session cookie — set by /app/entry from a
 * signed link token — rather than an App Bridge token, so the fetch carries
 * `credentials: "include"` and a 401/403 renders the instructional
 * open-from-Stripe state, not an error.
 *
 * Like RadarBoot, there is deliberately NO demo/sample data here: every screen
 * is the account's own live figures or an honest connected-no-data state, so
 * nothing fabricated is ever reachable in the live app.
 */

/** The workspace evidence read. 404 is "no linked charge" (an honest null);
 * anything else non-OK throws so the card reports it could not load, rather
 * than pretending an assessment exists. The route derives the readiness from
 * the disputed Stripe charge (AVS/CVV, address match); a broken read is a 502
 * that surfaces here as "could not load", never a fabricated all-clear. */
const evidenceFetcher: EvidenceFetcher = async (disputeId) => {
  const res = await fetch(
    `/radar/api/workspace/dispute-evidence?disputeId=${encodeURIComponent(disputeId)}`,
    { credentials: "include" },
  );
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`evidence read failed: ${res.status}`);
  const body = (await res.json()) as {
    readiness?: EvidenceReadiness;
    risk?: PlatformRiskAssessment | null;
  };
  // Stripe publishes its own risk verdict on the charge; the route now passes
  // it through. Absent stays null so the panel says nothing rather than
  // implying the payment was scored and cleared.
  return body.readiness ? { readiness: body.readiness, risk: body.risk ?? null } : null;
};

/** Item 9 S2: the acceptance, with the workspace session cookie. */
export const acceptStripeTerms = (termsVersion: string) =>
  fetch("/radar/api/workspace/terms", {
    method: "POST",
    credentials: "include",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ termsVersion }),
  });

type State =
  | { phase: "loading" }
  | { phase: "signin" } // no/expired session — instruct, don't alarm
  | { phase: "onboarding" } // connected and working, just no data to score yet
  | { phase: "unreadable"; methods: string[] } // trading, but no card brand we count
  | { phase: "error"; message: string }
  // Item 9 S2: the install has not accepted the live terms (the dashboard's 428).
  | { phase: "terms"; reaccept: boolean }
  | { phase: "ready"; bundle: ComputedBundle; upgradeUrl?: string };

/**
 * The "no/expired session" screen: instructs the merchant to re-open the app
 * from their Stripe dashboard rather than alarming them with an error. Used
 * by StripeBoot's own `signin` phase, and directly by any Fight screen whose
 * FIRST load 401s/403s on the Stripe channel (the rr_stripe_ws cookie is
 * missing or the session lapsed) — the same fix applies there: a fresh link
 * from Stripe, not a retry.
 */
/** First-value milestones (milestones.tsx), once per page, by the workspace cookie. */
const noteMilestone = onceNoter((name) =>
  fetch("/radar/api/workspace/milestone", {
    method: "POST",
    credentials: "include",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ name }),
    keepalive: true,
  }),
);

export function StripeSignIn() {
  return (
    <StateScreen title={`Open ${RR_PRODUCT_NAME} from your Stripe dashboard.`}>
      <p>
        This page signs you in through Stripe. In your Stripe dashboard, open
        any payment and choose {RR_PRODUCT_NAME} in the side panel, then
        follow the link to your dashboard. You&apos;ll land back here with
        your figures loaded.
      </p>
      <p className="s16-mutev">
        Sessions last a day. If yours has lapsed, the same link from Stripe
        starts a new one.
      </p>
    </StateScreen>
  );
}

export type StripeBootReady = {
  bundle: ComputedBundle;
  upgradeUrl?: string;
  evidenceFetcher?: EvidenceFetcher;
  /** Re-read the account; rendered in the header slot by AppShell. */
  onRefresh?: () => void;
};

export function StripeBoot({
  fallback,
  children,
}: {
  /** Rendered in place of the loading / sign-in / onboarding / error screens.
   *  See RadarBoot's copy of this prop: the Calculations page is the only
   *  caller, because its definitions stand without figures. */
  fallback?: ReactNode;
  children: (ready: StripeBootReady) => ReactNode;
}) {
  const [state, setState] = useState<State>({ phase: "loading" });
  const [reloadN, setReloadN] = useState(0);
  // When true, the next boot forces a live read (?live=1) that skips the
  // cached fast-path, so a Refresh reflects data that just landed instead of
  // the previous render.
  const [forceLive, setForceLive] = useState(false);

  const retry = useCallback((live = false) => {
    setForceLive(live);
    setState({ phase: "loading" });
    setReloadN((n) => n + 1);
  }, []);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch(
          `/radar/api/workspace/dashboard${forceLive ? "?live=1" : ""}`,
          { credentials: "include" },
        );
        const body = (await res.json().catch(() => ({}))) as {
          bundle?: ComputedBundle;
          upgradeUrl?: string | null;
          error?: string;
          methods?: string[];
          reaccept?: boolean;
        };
        if (cancelled) return;
        // Item 9 S2: after install, before any figure.
        if (res.status === 428 && body.error === "terms_required") {
          setState({ phase: "terms", reaccept: body.reaccept === true });
          return;
        }
        if (res.status === 401 || res.status === 403) {
          // No session (or the install is gone). The fix is a fresh entry
          // from Stripe, so instruct rather than alarm.
          setState({ phase: "signin" });
          return;
        }
        if (!res.ok || !body.bundle) {
          // A fresh account with nothing to score yet is not an error — it's
          // the connected onboarding state.
          //
          // `sync_failed` is deliberately NOT routed there: a read that broke
          // must never be dressed up as "you have no data", which is what a
          // merchant with real disputes would otherwise be told. Say plainly
          // that we couldn't load it; the fault is already on the operator
          // health page.
          // Trading, readable, and none of it countable. Routed away from
          // BOTH neighbours on purpose: onboarding would tell a store with
          // sales that it has none, and the error screen would promise a fix
          // for a fault that does not exist.
          if (body.error === "unreadable_payments") {
            setState({ phase: "unreadable", methods: body.methods ?? [] });
            return;
          }
          if (body.error === "insufficient_data") {
            setState({ phase: "onboarding" });
          } else {
            setState({
              phase: "error",
              message:
                body.error === "sync_failed"
                  ? syncFailedMessage("Stripe")
                  : body.error === "reauth_required"
                    ? "Your Stripe connection needs to be set up again. Reinstall the app from the Stripe App Marketplace and your figures will come back."
                    : "The dashboard could not load. Try again in a moment.",
            });
          }
          return;
        }
        setState({
          phase: "ready",
          bundle: body.bundle,
          upgradeUrl: body.upgradeUrl ?? undefined,
        });
      } catch {
        if (!cancelled) {
          setState({
            phase: "error",
            message: "The dashboard could not load. Try again in a moment.",
          });
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [reloadN, forceLive]);

  if (state.phase !== "ready" && fallback !== undefined) return <>{fallback}</>;
  if (state.phase === "loading") {
    return <LoadingScreen />;
  }
  if (state.phase === "signin") {
    return <StripeSignIn />;
  }
  if (state.phase === "terms") {
    return <TermsScreen channel="stripe" reaccept={state.reaccept} accept={acceptStripeTerms} onAccepted={() => retry(true)} />;
  }
  if (state.phase === "onboarding") {
    return <StripeOnboardingPanel onRefresh={() => retry(true)} />;
  }
  if (state.phase === "unreadable") {
    return <UnreadablePaymentsPanel methods={state.methods} onRefresh={() => retry(true)} />;
  }
  if (state.phase === "error") {
    return <LoadErrorScreen message={state.message} onRetry={() => retry(true)} />;
  }
  return (
    <MilestoneProvider value={noteMilestone}>
      <PlansClickWatcher upgradeUrl={state.upgradeUrl} />
      {children({
        bundle: state.bundle,
        upgradeUrl: state.upgradeUrl,
        evidenceFetcher,
        onRefresh: () => retry(true),
      })}
    </MilestoneProvider>
  );
}

/** The connected-but-no-data-yet screen, Stripe edition. States plainly that
 *  the connection is live and reading the account, and what makes figures
 *  appear. No demo/sample affordance — the live app never shows fabricated
 *  data. */
export function StripeOnboardingPanel({ onRefresh }: { onRefresh: () => void }) {
  return (
    <StateScreen
      title={`${RR_PRODUCT_NAME} is connected and reading this Stripe account.`}
      actions={
        <button type="button" className="s16-pri" onClick={onRefresh}>
          Refresh now
        </button>
      }
    >
      <p>
        Your rate divides the chargebacks you record in a calendar month by the
        card payments that settled in the same month, once for each card brand
        and once for the account. This app reads your settled payments across
        the last several months so the trend has history behind it. The figures
        appear with your first settled payment.
      </p>
      <p className="s16-mutev">
        There is nothing else to set up. When a chargeback arrives it appears here
        with the recommendation for how to handle it.
      </p>
    </StateScreen>
  );
}

/** The nav/link prefix for the Stripe workspace: every reused component
 * navigates within /radar/app (its cookie-authed subtree) instead of the
 * Shopify embedded /radar pages. */
const STRIPE_BASE_PATH = "/radar/app";

/** The Overview, booted through the workspace session. */
export function StripeOverview() {
  return (
    <StripeBoot>
      {({ bundle, upgradeUrl, evidenceFetcher: fetcher, onRefresh }) => (
        <RadarDashboard
          bundle={bundle}
          upgradeUrl={upgradeUrl}
          evidenceFetcher={fetcher}
          onRefresh={onRefresh}
          channel="stripe"
          basePath={STRIPE_BASE_PATH}
        />
      )}
    </StripeBoot>
  );
}

/** The three pillar deep-dives, selected by key so server pages hand this
 * client boundary a plain string (same pattern as EmbeddedPillar). */
type PillarKey = "measure" | "decide";

type PillarView = (props: {
  bundle: ComputedBundle;
  evidenceFetcher?: EvidenceFetcher;
  basePath?: string;
  upgradeUrl?: string;
  onRefresh?: () => void;
  channel?: "stripe";
}) => React.ReactNode;

const VIEWS: Record<PillarKey, PillarView> = {
  measure: RatioView,
  decide: DisputeView,
};

export function StripePillar({ pillar }: { pillar: PillarKey }) {
  const View = VIEWS[pillar];
  return (
    <StripeBoot>
      {({ bundle, evidenceFetcher: fetcher, upgradeUrl, onRefresh }) => (
        <View bundle={bundle} evidenceFetcher={fetcher} basePath={STRIPE_BASE_PATH} upgradeUrl={upgradeUrl} onRefresh={onRefresh} channel="stripe" />
      )}
    </StripeBoot>
  );
}

/** The Calculations page in the Stripe workspace. Same fallback reasoning as
 *  EmbeddedMethod: an account whose session has lapsed still reads the
 *  definitions rather than a sign-in screen. */
export function StripeMethod() {
  return (
    <StripeBoot fallback={<MethodView basePath={STRIPE_BASE_PATH} />}>
      {({ bundle }) => <MethodView bundle={bundle} basePath={STRIPE_BASE_PATH} />}
    </StripeBoot>
  );
}
