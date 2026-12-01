"use client";

import { useState } from "react";
import { EXHIBIT_UPLOAD_COPY, STRIPE_SEND_COPY, WOO_DRAFT_COPY, WOO_SEND_COPY } from "./fight-copy";
import type { FightApi } from "./fight-api";
import { marloFiled } from "../marlo-file";

type Status =
  | { phase: "idle" }
  | { phase: "confirming" }
  | { phase: "sending" }
  | { phase: "sent" }
  | { phase: "held" }
  | { phase: "unconfirmed" }
  | { phase: "draft" }
  | { phase: "error"; message: string };

function messagesFor(copy: typeof WOO_SEND_COPY | typeof STRIPE_SEND_COPY): Record<string, string> {
  const extra: Record<string, string> = "notConfirmed" in copy
    ? { not_confirmed: copy.notConfirmed, maybe_sent: copy.maybeSent, failed: copy.failed, test_dispute: copy.testChargeback, reauth: copy.reconnect, changed_since_approval: copy.changed, not_open: copy.closed, unauthorized: copy.sessionExpired,
        not_ready: copy.notReady, not_sendable: copy.notSendable, merchant_evidence_staged: copy.evidenceInStripe, merchant_answered_inquiry: copy.evidenceInStripe,
        too_many_pages: copy.tooManyPages, stripe_rejected: copy.stripeRejected }
    : {};
  const base: Record<string, string> = {
  already_filed: copy.alreadySent,
  in_progress: copy.inProgress,
  past_deadline: copy.pastDeadline,
  too_large: copy.tooLarge,
  card_number_found: copy.cardNumber,
  unsupported_claim: copy.unsupportedClaim,
  // An attached file we could not read, or files too long to file together
  // (approved-letter.ts). On Woo the route's own too_many_pages is ours; on
  // Stripe that code is Stripe's refusal, so ours arrives as too_many_pages_files.
  bad_image: EXHIBIT_UPLOAD_COPY.sendBadFile,
  too_many_pages_files: EXHIBIT_UPLOAD_COPY.sendTooManyPages,
  too_many_pages: EXHIBIT_UPLOAD_COPY.sendTooManyPages,
  // The plugin's own WP_Error codes, which arrive as `code`, not `error`.
  representments_not_open: copy.closed,
  representments_card_number: copy.cardNumber,
  // A file that is not a JPEG or PNG: the plugin sent nothing.
  representments_file_refused: EXHIBIT_UPLOAD_COPY.sendBadFile,
  rest_cookie_invalid_nonce: copy.sessionExpired,
  };
  return { ...base, ...extra };
}

/** Fight's last step on WooCommerce and Stripe. Submission is one-shot, so it asks first. */
export function WooSend({ api, buildForm, onProgress, channel = "woo", flow = false }: {
  api: FightApi;
  /** Fight's step 4 (v16): one line, a full-width purple Send, a light confirm. Look only; the send is the same. */
  flow?: boolean;
  channel?: "woo" | "stripe";
  buildForm: () => FormData;
  /** Tells the Fight screen's tile the response went (with the server's send time when it gave one), or was held. */
  onProgress?: (p: "sent" | "held", sentAt?: string) => void;
}) {
  const copy = channel === "stripe" ? STRIPE_SEND_COPY : WOO_SEND_COPY;
  const MESSAGES = messagesFor(copy);
  const [status, setStatus] = useState<Status>({ phase: "idle" });

  const sentWith = (sentAt: unknown) => {
    onProgress?.("sent", typeof sentAt === "string" ? sentAt : undefined);
    // Art A: Marlo files it in his tray, wherever he is drawn.
    marloFiled();
    setStatus({ phase: "sent" });
  };

  /**
   * The send's outcome is unknown (a dropped connection, a timeout, an error
   * page): on Stripe the submit may already have gone, so the chargeback is
   * read again before anything is said. Woo says only what is true either way.
   */
  async function unknown() {
    if (channel !== "stripe") return setStatus({ phase: "error", message: copy.failed });
    try {
      const form = buildForm();
      const res = await api.fetch(`${api.base}/file/status`, { method: "POST", body: form });
      const body = (await res.json().catch(() => ({}))) as { sentAt?: string; error?: string };
      if (res.ok) return sentWith(body.sentAt);
      if (body.error === "not_confirmed") return setStatus({ phase: "error", message: MESSAGES.not_confirmed });
    } catch {
      // Unread: fall through.
    }
    setStatus({ phase: "error", message: MESSAGES.maybe_sent });
  }

  async function send(confirmDraft = false) {
    setStatus({ phase: "sending" });
    let res: Response;
    try {
      const form = buildForm();
      if (confirmDraft) form.set("confirmDraft", "1");
      res = await api.fetch(`${api.base}/file`, { method: "POST", body: form });
    } catch {
      return unknown();
    }
    const body = (await res.json().catch(() => null)) as { error?: string; code?: string; message?: string; reason?: string; sentAt?: string } | null;
    if (res.ok) return sentWith(body?.sentAt);
    if (!body) return unknown();
    const { error, code, reason, message } = body;
    // The plugin read the chargeback again after a submit error (Build C,
    // 2026-11-15). Still open with no reason from WooPayments: it may have
    // gone, and it goes only once, so no second Send is offered.
    if (channel === "woo" && code === "representments_not_confirmed") return setStatus({ phase: "unconfirmed" });
    // WooPayments already holds a saved draft: only the merchant's "Send anyway" sends.
    if (channel === "woo" && code === "representments_has_draft") return setStatus({ phase: "draft" });
    if (channel === "woo" && code === "representments_submit_refused") {
      // WooPayments' own reason, which the plugin words; a refusal with no reason is not confirmed.
      return typeof message === "string" && message.trim() ? setStatus({ phase: "error", message: message.trim() }) : setStatus({ phase: "unconfirmed" });
    }
    // Only the server's own refusal is a held response; any other 403 (an
    // expired nonce, a missing capability) is not (app review I2).
    if (error === "not_approved") {
      onProgress?.("held");
      return setStatus({ phase: "held" });
    }
    // A refused exhibit names its file (review HIGH 9).
    const named = error === "card_number_found" && reason ? reason : undefined;
    const known = named ?? MESSAGES[error ?? code ?? ""];
    if (known) return setStatus({ phase: "error", message: known });
    return unknown();
  }

  if (status.phase === "sent") return <p className="rr-fight-note">{copy.sent}</p>;
  if (status.phase === "held") return <p className="rr-fight-note">{copy.heldAtSend}</p>;
  if (status.phase === "unconfirmed") return <p className={flow ? "s16-plain" : "rr-fight-note"}>{WOO_SEND_COPY.unconfirmed}</p>;
  if (status.phase === "sending") return <p className="rr-fight-note">{copy.sending}</p>;
  if (status.phase === "draft") {
    return flow ? (
      <>
        <p className="s16-plain">{WOO_DRAFT_COPY.hasDraft}</p>
        <button type="button" className="s16-pri s16-wide s16-gap" onClick={() => send(true)}>{WOO_DRAFT_COPY.sendAnyway}</button>
        <button type="button" className="s16-textlink" onClick={() => setStatus({ phase: "idle" })}>{copy.confirmBack}</button>
      </>
    ) : (
      <div>
        <p className="rr-fight-note">{WOO_DRAFT_COPY.hasDraft}</p>
        <button type="button" className="rr-btn rr-btn-purple" onClick={() => send(true)}>{WOO_DRAFT_COPY.sendAnyway}</button>
        <button type="button" className="rr-btn" onClick={() => setStatus({ phase: "idle" })}>{copy.confirmBack}</button>
      </div>
    );
  }
  if (flow && status.phase === "confirming") {
    return (
      <>
        <p className="s16-plain">{copy.flowConfirm}</p>
        <button type="button" className="s16-pri s16-wide s16-gap" onClick={() => send()}>{copy.flowConfirmYes}</button>
        <button type="button" className="s16-textlink" onClick={() => setStatus({ phase: "idle" })}>{copy.confirmBack}</button>
      </>
    );
  }
  if (flow) {
    return (
      <>
        <p className="s16-plain">{copy.flowNote}</p>
        <button type="button" className="s16-pri s16-wide s16-gap" onClick={() => setStatus({ phase: "confirming" })}>{copy.flowButton}</button>
        {status.phase === "error" && <p className="s16-plain">{status.message}</p>}
      </>
    );
  }
  if (status.phase === "confirming") {
    return (
      <div>
        <p className="rr-fight-note">{copy.confirm}</p>
        <button type="button" className="rr-btn rr-btn-purple" onClick={() => send()}>{copy.confirmYes}</button>
        <button type="button" className="rr-btn" onClick={() => setStatus({ phase: "idle" })}>{copy.confirmBack}</button>
      </div>
    );
  }
  return (
    <>
      <button type="button" className="rr-btn rr-btn-purple" onClick={() => setStatus({ phase: "confirming" })}>{copy.button}</button>
      {status.phase === "error" && <p className="rr-fight-note">{status.message}</p>}
    </>
  );
}
