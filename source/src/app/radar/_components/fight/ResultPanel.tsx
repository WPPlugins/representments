"use client";

import { letterForm } from "@/lib/ratio-radar/fight/contract";
import { useState } from "react";
import * as Sentry from "@sentry/nextjs";
import type { Checklist } from "@/lib/atlas/checklist";
import { ExhibitUploads, exhibitFiles } from "./ExhibitUploads";
import { AI_ORDER_EXHIBIT_LABEL } from "@/lib/ratio-radar/fight/ai-order";

/** The upload slot a saved yes opens; not one of the response's own exhibits, so it has no description. */
const AI_ORDER_EXHIBIT = { kind: "exhibit" as const, label: AI_ORDER_EXHIBIT_LABEL, description: "" };
import { businessFieldLabel, fightCopy, formatDueDate } from "./fight-copy";
import { fightApi } from "./fight-api";
import { WooSend } from "./WooSend";
import { marloFiled } from "../marlo-file";
import type { FightChannelName } from "./fight-api-types";

export type ResultState =
  | { state: "not_open" }
  | { state: "submitted" }
  | { state: "disagree" }
  | { state: "missing_dispute" }
  | { state: "invalid" }
  | { state: "stale" }
  | { state: "gone" }
  | { state: "missing_business"; fields: string[] }
  | { state: "no_letter"; letterId: string }
  | { state: "pending_review"; letterId: string }
  | { state: "rejected" }
  | {
      state: "letter";
      letterId: string;
      letterText: string;
      checklist: Checklist;
      /** A newer version is waiting for review; this one stays downloadable. */
      updatePending: boolean;
      /** An answer changed after this letter was built. */
      answersChanged: boolean;
      /** A build now would send a new version for review. */
      canRebuild: boolean;
    };

type DownloadStatus =
  | { phase: "idle" }
  | { phase: "downloading" }
  | { phase: "error"; message: string }
  /** The approved text no longer matches what would be drawn; the letter went back for review. */
  | { phase: "withdrawn" };

type PlaceStatus =
  | { phase: "idle" }
  | { phase: "placing" }
  | { phase: "placed" }
  | { phase: "already" }
  | { phase: "error"; message: string };


/**
 * The exhibit uploads plus the download button for a built letter. A separate
 * component (rather than inline in ResultPanel's "letter" case) so its file
 * selections and download status can live in their own hooks without
 * upsetting the exhaustiveness switch below.
 */
/** What the Fight screen's tile follows: a response placed on the dispute, sent, or held at send. */
export type FightProgress = "placed" | "sent" | "held";

function LetterDownload({
  disputeId,
  letterId,
  checklist,
  channel = "shopify",
  onProgress,
  placed = false,
  filled = false,
  flow = false,
  aiOrderExhibit = false,
}: {
  disputeId?: string;
  letterId: string;
  checklist: Checklist;
  channel?: FightChannelName;
  onProgress?: (p: FightProgress, sentAt?: string) => void;
  /** This letter is already on the Shopify dispute (the file note above says so): offer no second place. */
  placed?: boolean;
  /** Download is the view's one filled action (Stripe with no dashboard link). */
  filled?: boolean;
  /** Fight's step 4 (v16): Send only, no download link. */
  flow?: boolean;
  /** Item 16 step 3: the merchant said yes to the AI-shopping-assistant question, and it was saved. */
  aiOrderExhibit?: boolean;
}) {
  const exhibits = aiOrderExhibit ? [...exhibitFiles(checklist), AI_ORDER_EXHIBIT] : exhibitFiles(checklist);
  const [files, setFiles] = useState<Record<string, File | null>>({});
  const [status, setStatus] = useState<DownloadStatus>({ phase: "idle" });
  const [placeStatus, setPlaceStatus] = useState<PlaceStatus>({ phase: "idle" });
  // Resolved on use: on WooCommerce it reads the plugin's WP admin config,
  // which fixture mode (outside WP) does not have and never needs.
  const api = { get base() { return fightApi(channel).base; }, fetch: (u: string, i?: RequestInit) => fightApi(channel).fetch(u, i) };
  const copy = fightCopy(channel);

  function buildForm(): FormData {
    const attached = exhibits.flatMap((exhibit) => {
      const file = files[exhibit.label];
      return file ? [{ label: exhibit.label, file }] : [];
    });
    return letterForm({ disputeId: disputeId ?? "", letterId, exhibits: attached });
  }

  /** The place-endpoint codes the screen has its own sentence for. Anything else falls back to placeFailed. */
  const EXPLAINED = new Set(["past_due", "already_filed", "test_dispute", "too_large", "too_many_pages", "bad_image", "unsupported_claim", "card_number_found", "not_approved"]);

  /** Maps a place-endpoint error body to the merchant-facing sentence for it (see fight-copy.ts). */
  function placeErrorCopy(error: string | undefined): string {
    switch (error) {
      case "past_due":
        return copy.placePastDue;
      case "already_filed":
        return copy.placeAlreadyFiled;
      case "test_dispute":
        return copy.placeTestDispute;
      case "too_large":
        return copy.downloadTooLarge;
      case "too_many_pages":
        return copy.downloadTooManyPages;
      case "bad_image":
        return copy.downloadBadImage;
      case "unsupported_claim":
        return copy.placeUnsupportedClaim;
      // The demand check held it at placing (approved-letter.ts, item 10):
      // retrying cannot help, so the held line, not "try again".
      case "not_approved":
        return copy.refusedAtDownload;
      default:
        return copy.placeFailed;
    }
  }

  async function place() {
    setPlaceStatus({ phase: "placing" });
    try {
      const form = buildForm();
      const res = await api.fetch(`${api.base}/place`, { method: "POST", body: form });
      const body = await res.json().catch(() => ({}) as { error?: string; placed?: boolean; alreadyPlaced?: boolean });
      if (!res.ok) {
        const { error, reason } = body as { error?: string; reason?: string };
        // Live proof 2026-11-22: two placeFailed screens and no trace of why.
        // A refusal the screen cannot explain is reported with what it got.
        if (!error || !EXPLAINED.has(error)) {
          Sentry.captureMessage("fight-place-unexplained", {
            level: "warning",
            extra: { status: res.status, error: typeof error === "string" ? error : null, disputeId: disputeId ?? null },
          });
        }
        setPlaceStatus({ phase: "error", message: error === "card_number_found" ? (reason ?? copy.cardNumber) : placeErrorCopy(error) });
        if (error === "not_approved") onProgress?.("held");
        return;
      }
      if ((body as { alreadyPlaced?: boolean }).alreadyPlaced) {
        setPlaceStatus({ phase: "already" });
        onProgress?.("placed");
        return;
      }
      setPlaceStatus({ phase: "placed" });
      onProgress?.("placed");
      // Art A: on Shopify the response leaves Fight here; Marlo files it in his tray.
      marloFiled();
    } catch (err) {
      Sentry.captureException(err, { tags: { route: "fight-place" }, extra: { disputeId: disputeId ?? null } });
      setPlaceStatus({ phase: "error", message: copy.placeFailed });
    }
  }

  async function download() {
    setStatus({ phase: "downloading" });
    try {
      const form = buildForm();
      const res = await api.fetch(`${api.base}/letter`, { method: "POST", body: form });
      if (!res.ok) {
        if (res.status === 409) {
          setStatus({ phase: "withdrawn" });
        } else if (res.status === 403 && "refusedAtDownload" in copy && (await res.json().catch(() => ({})) as { error?: string }).error === "not_approved") {
          // The demand check refused it (approved-letter.ts): retrying cannot help.
          // The tile follows, as it does for a send refused on Woo (WooSend.tsx).
          setStatus({ phase: "error", message: copy.refusedAtDownload });
          onProgress?.("held");
        } else if (res.status === 413) {
          const body = (await res.json().catch(() => ({}))) as { error?: string };
          setStatus({ phase: "error", message: body.error === "too_many_pages" ? copy.downloadTooManyPages : copy.downloadTooLarge });
        } else if (res.status === 422) {
          const body = (await res.json().catch(() => ({}))) as { error?: string; reason?: string };
          const message = body.error === "card_number_found" ? (body.reason ?? copy.cardNumber) : copy.downloadBadImage;
          setStatus({ phase: "error", message });
        } else {
          setStatus({ phase: "error", message: copy.downloadFailed });
        }
        return;
      }
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "response.pdf";
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      setStatus({ phase: "idle" });
    } catch {
      setStatus({ phase: "error", message: copy.downloadFailed });
    }
  }

  if (status.phase === "withdrawn") {
    return <p className="rr-fight-note">{copy.changedSinceApproval}</p>;
  }

  return (
    <div className="rr-fight-download">
      <ExhibitUploads exhibits={exhibits} onChange={(label, file) => setFiles((cur) => ({ ...cur, [label]: file }))} />
      {(channel === "woo" || channel === "stripe") && <WooSend api={api} buildForm={buildForm} onProgress={onProgress} channel={channel} flow={flow} />}
      {channel === "shopify" && !(placed && placeStatus.phase === "idle") && (
        <>
          <button
            type="button"
            className="rr-btn rr-btn-purple"
            onClick={place}
            disabled={placeStatus.phase === "placing"}
          >
            {copy.placeButton}
          </button>
          {placeStatus.phase === "placing" && <p className="rr-fight-note">{copy.placing}</p>}
          {placeStatus.phase === "placed" && <p className="rr-fight-note">{copy.placed}</p>}
          {placeStatus.phase === "already" && <p className="rr-fight-note">{copy.placeAlready}</p>}
          {placeStatus.phase === "error" && <p className="rr-fight-note">{placeStatus.message}</p>}
        </>
      )}
      {flow ? null : (
        <>
      <button
        type="button"
        className="rr-btn rr-btn-purple"
        onClick={download}
        disabled={status.phase === "downloading"}
        // One filled button per view: Send on Woo (app review I9), and Put it
        // on my dispute on Shopify (gate 3a skin rules). Download is words there.
        // Stripe's filled action is Open in Stripe, in the tile, or this
        // button when the tile has no link to show.
        data-cta={filled ? undefined : "secondary"}
      >
        {copy.downloadButton}
      </button>
      {status.phase === "downloading" && <p className="rr-fight-note">{copy.downloading}</p>}
      {status.phase === "error" && <p className="rr-fight-note">{status.message}</p>}
        </>
      )}
    </div>
  );
}

/**
 * The terminal states a merchant can land on, whether from the initial dispute
 * read (`not_open`, `submitted`, `disagree`) or from a build attempt (everything else, see
 * src/app/radar/api/fight/_lib/screen-state.ts). `invalid` deliberately shows
 * no problem text — those are the engine's own validation strings, written for
 * the operator, never the merchant. `disputeId` is only used for the "letter"
 * state's download. `dueBy` is Shopify's due date as the dispute route sends
 * it, shown only under a pending letter.
 */
export function ResultPanel({
  result,
  disputeId,
  dueBy,
  channel = "shopify",
  onProgress,
  placed = false,
  pastDue = false,
  openQuestions = true,
  downloadFilled = false,
  flow = false,
  aiOrderExhibit = false,
}: {
  result: ResultState;
  disputeId?: string;
  dueBy?: string | null;
  channel?: FightChannelName;
  onProgress?: (p: FightProgress, sentAt?: string) => void;
  /** The current letter is on the Shopify dispute (FightDispute's `placed`). */
  placed?: boolean;
  /** A question or business fact is still open on screen (Woo's held copy). */
  openQuestions?: boolean;
  /** The due date has passed (fight-screen.ts isPastDue). */
  pastDue?: boolean;
  /** Download is the view's one filled action (FightDispute decides). */
  downloadFilled?: boolean;
  /** Fight's step 4 on Stripe and Woo (v16): only the send, under the flow's own list. */
  flow?: boolean;
  /** Item 16 step 3: offer the order-confirmation upload (a saved yes). */
  aiOrderExhibit?: boolean;
}) {
  const copy = fightCopy(channel);
  switch (result.state) {
    case "not_open":
      return <p className="rr-fight-note">{copy.notOpen}</p>;
    case "submitted":
      return <p className="rr-fight-note">{copy.submitted}</p>;
    case "disagree":
      return <p className="rr-fight-note">{copy.disagree}</p>;
    case "missing_dispute":
      return <p className="rr-fight-note">{copy.missingDispute}</p>;
    case "invalid":
      return <p className="rr-fight-note">{copy.invalid}</p>;
    case "stale":
      return <p className="rr-fight-note">{copy.stale}</p>;
    case "gone":
      return <p className="rr-fight-note">{copy.gone}</p>;
    case "missing_business":
      return (
        <p className="rr-fight-note">
          {copy.missingBusinessPrefix}
          {result.fields.map((f) => businessFieldLabel(f)).join(", ")}.
        </p>
      );
    case "no_letter":
      return (
        <div className="rr-fight-note">
          <p>{copy.noLetterHeading}</p>
          <p>{copy.noLetterBody}</p>
        </div>
      );
    case "pending_review": {
      const due = formatDueDate(dueBy, true);
      return (
        <>
          <p className="rr-fight-note">{copy.pendingReview}</p>
          {due ? <p className="rr-fight-note">{copy.pendingDue(due)}</p> : null}
        </>
      );
    }
    case "rejected":
      // "Answer any open questions above" only when there are some.
      return <p className="rr-fight-note">{!openQuestions && "rejectedNoQuestions" in copy ? copy.rejectedNoQuestions : copy.rejected}</p>;
    case "letter":
      // v16's step 4: the flow shows the list; this adds only what is needed to send.
      if (flow && channel !== "shopify") {
        return (
          <>
            {result.updatePending ? <p className="s16-plain">{copy.updatePending}</p> : null}
            {!result.updatePending && result.answersChanged ? <p className="s16-plain">{copy.answersChanged}</p> : null}
            <LetterDownload disputeId={disputeId} letterId={result.letterId} checklist={result.checklist} channel={channel} onProgress={onProgress} placed={placed} filled={downloadFilled} flow aiOrderExhibit={aiOrderExhibit} />
          </>
        );
      }
    case "letter":
      return (
        <div className="rr-fight-letter">
          <h3>{copy.letterHeading}</h3>
          {!result.updatePending ? <p className="rr-fight-note">{copy.approvedStatus}</p> : null}
          {result.updatePending ? <p className="rr-fight-note">{copy.updatePending}</p> : null}
          {!result.updatePending && result.answersChanged ? (
            <p className="rr-fight-note">{copy.answersChanged}</p>
          ) : null}
          {/* The text, only when there is some: fixture mode shows none. */}
          {result.letterText.trim() ? <div className="rep-lettertext">{result.letterText}</div> : null}
          {/* Shopify's note says our file is on the dispute and Shopify sends
              it on the due date: true only once placed, and before that date.
              Stripe's and Woo's notes claim neither. */}
          {channel !== "shopify" || (placed && !pastDue) ? <p>{copy.fileNote}</p> : null}
          {/* Fight's step 4 on Shopify places the file itself (Add to Shopify),
              so the manual-filing checklist (save as PDF/A, sizes, slots) is
              left to the chargeback page (Build 1b, finding 9). */}
          {result.checklist.steps.length > 0 && !(flow && channel === "shopify") && (
            <div className="rr-fight-checklist">
              <h4>{copy.checklistHeading}</h4>
              {result.checklist.intro ? <p>{result.checklist.intro}</p> : null}
              <h5>{result.checklist.uploadHeading}</h5>
              {result.checklist.letterPlacement ? <p>{result.checklist.letterPlacement}</p> : null}
              <ol>
                {result.checklist.steps.map((step, i) => (
                  <li key={i}>
                    <p><strong>{step.slot}</strong></p>
                    <ul>
                      {step.files.map((f, j) => (
                        <li key={j}>
                          <strong>{f.label}</strong>: {f.description}
                          {f.why ? <p>{f.why}</p> : null}
                          {f.ifHeld ? <p>{f.ifHeld}</p> : null}
                        </li>
                      ))}
                    </ul>
                    <p>{step.instruction}</p>
                  </li>
                ))}
              </ol>
              {result.checklist.limits.length > 0 && (
                <ul>
                  {result.checklist.limits.map((limit, i) => (
                    <li key={i}>{limit}</li>
                  ))}
                </ul>
              )}
            </div>
          )}
          <LetterDownload disputeId={disputeId} letterId={result.letterId} checklist={result.checklist} channel={channel} onProgress={onProgress} placed={placed} filled={downloadFilled} aiOrderExhibit={aiOrderExhibit} />
        </div>
      );
    default: {
      const _exhaustive: never = result;
      return null;
    }
  }
}
