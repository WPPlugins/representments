import type { FightChannelName } from "./fight-api-types";

/**
 * Every merchant-facing string on the Fight list and response screens. Plain,
 * short, possessive "your". Never names Atlas, the rule library, or any other
 * internal system. Never claims we file anything on the merchant's behalf —
 * they read the response and file it themselves, through Shopify.
 */

// Hoisted: the Shopify copy below names it (heldCopy is a function declaration).
const SHOPIFY_HELD = heldCopy("Shopify");

export const FIGHT_COPY = {
  listTitle: "Your open chargebacks",
  listEmpty: "You have no open chargebacks right now.",

  // Approved by the founder, 2026-11-18.
  notOpen: "This chargeback is closed. There's nothing to send.",
  // Approved by the founder, 2026-11-17.
  submitted: "Sent to Shopify.",
  disagree:
    "Something you told us doesn't match your chargeback record. We've stopped here before drafting anything.",
  missingDispute: "We're waiting on more details about this chargeback from your platform.",
  invalid: "We couldn't draft this response. We're looking into why.",
  stale: "Your chargeback changed while we built your response. Build it again.",
  gone: "This chargeback is no longer in your account.",
  missingBusinessPrefix: "We need a few details about your business first: ",
  noLetterHeading: "We can't draft a response for this chargeback.",
  noLetterBody: "We don't have enough to build a case here. Check back, or file your own response before the deadline.",
  pendingReview: "Your response is being prepared. It will be ready to download here.",
  // A held response is refused (review-policy.ts) and reaches the screen as
  // `rejected`, which keeps the Build button, as on Stripe and Woo (item 10,
  // 2026-11-29). Held means nothing of ours is placed on the chargeback.
  rejected: SHOPIFY_HELD.held,
  // "Answer the open questions" only when there are some.
  rejectedNoQuestions: SHOPIFY_HELD.heldNoQuestions,
  // Placing the file runs the demand check too (approved-letter.ts): its refusal is final.
  refusedAtDownload: SHOPIFY_HELD.heldAtSend,
  updatePending:
    "Your updated response is being prepared. This version stays ready to download until the new one is ready.",
  answersChanged: "You changed an answer after this response was built. Build it again to make the new version.",
  changedSinceApproval:
    "This response changed after it was built, so it is being prepared again. It will be ready to download here again once it is done.",
  noneOfThese: "None of these",

  buildButton: "Build my response",
  saveButton: "Save",
  letterHeading: "Your response",
  approvedStatus: "Ready to file.",
  checklistHeading: "Before you file it",
  fileNote:
    "We put this response on your chargeback in Shopify. Check it there and press Submit. If you leave it, Shopify sends your response on the due date.",
  downloadButton: "Download the response",
  downloading: "Preparing your file…",
  // Approved by the founder, 2026-11-17.
  downloadTooLarge: "Those files are too big together. Remove one and try again.",
  // Approved by the founder, 2026-11-17.
  downloadBadImage: "We can't read one of those files. Use a JPEG or PNG image.",
  // Approved by the founder, 2026-11-17.
  downloadTooManyPages: "Too many pages. Remove a file or two and try again.",
  cardNumber: "Your answers contain what looks like a full card number. Take it out and try again. Nothing was sent.",
  downloadFailed: "We couldn't prepare your file. Try again in a moment.",
  // Approved by the founder, 2026-11-17.
  saveFailed: "We couldn't save that. Try again.",
  // Item 8, the merchant's "don't file" mark. Approved by the founder when PR #1213 was released.
  holdButton: "Don't file this chargeback",
  holdOn: "We won't send a response to this chargeback. You can still send one yourself before the due date.",
  holdUndo: "Undo",
  // Item 8, Decide's verdict on the Fight screen. Approved by the founder,
  // 2026-11-27 ("All three lines"), replacing the 2026-11-25 wording: no
  // "refund" (ruling 2026-11-24, "low chance of winning"), and nothing about
  // automatic sending. Under $25 both verdicts read "too small to fight", as Decide labels them.
  decideAcceptOn: "Decide says to accept this chargeback. You can still send a response yourself before the due date.",
  decideRefundOn: "Decide gives this chargeback a low chance of winning. You can still send a response yourself before the due date.",
  decideTooSmallOn: "Decide marks this chargeback too small to fight. You can still send a response yourself before the due date.",
  // Approved by the founder, 2026-11-17.
  buildFailed: "We couldn't build your response. Try again.",

  // Approved by the founder, 2026-11-17.
  placeButton: "Add to Shopify",
  // Approved by the founder, 2026-11-17.
  placing: "Adding…",
  // Approved by the founder, 2026-11-17.
  placed: "Added in Shopify. Open the order and press Submit. If you don't, Shopify sends it on the due date.",
  // Approved by the founder, 2026-11-17.
  placeAlready: "Already added in Shopify.",
  // Approved by the founder, 2026-11-17.
  placePastDue: "The due date has passed. Download your response and check Shopify.",
  // Approved by the founder, 2026-11-17.
  placeAlreadyFiled: "Already sent. Nothing to add.",
  // Approved by the founder, 2026-11-17.
  placeTestDispute: "This is a test chargeback, so nothing is added. Download it to see an example.",
  // Approved by the founder, 2026-11-17.
  placeFailed: "We couldn't add it. Try again, or download it and file it in Shopify.",
  // Approved by the founder, 2026-11-17.
  placeUnsupportedClaim: "This response mentions a file it doesn't include, so nothing was added to this chargeback. Attach that file and try again.",

  // Under a build button that waits on answers. // Approved by the founder, 2026-11-17.
  buildWaits: "Answer the questions to build it.",
  // Approved by the founder, 2026-11-17.
  listDue: (date: string) => `Due ${date}`,
  // Approved by the founder, 2026-11-17.
  listSubmitted: "Sent",
  // Approved by the founder, 2026-11-17.
  pendingDue: (date: string) => `Due ${date}`,
  // Approved by the founder, 2026-11-17.
  openOrder: "Open in Shopify",
} as const;

/**
 * A response the reason-code demand check held, on a channel that runs it
 * (Woo, Stripe from D1, founder 2026-11-11, and Shopify from item 10,
 * 2026-11-29). One source, so the channels say the same thing and differ only
 * by the platform they name.
 */
function heldCopy(platform: "WooPayments" | "Stripe" | "Shopify") {
  return {
    // Approved by the founder, 2026-11-17.
    held: `This response is missing what the card network needs, so it wasn't sent. Answer the open questions and build it again, or respond in ${platform} before the due date.`,
    // Held with no question open (2026-11-09). Approved by the founder, 2026-11-18.
    heldNoQuestions: `This response is missing what the card network needs, so it wasn't sent. Respond in ${platform} before the due date.`,
    // Refused when it is sent (Woo) or downloaded (Stripe): the letter stays and Build may not show.
    // Approved by the founder, 2026-11-18.
    heldAtSend: `This response is missing what the card network needs, so it wasn't sent. Respond in ${platform} before the due date.`,
  } as const;
}

const WOO_HELD = heldCopy("WooPayments");
const STRIPE_HELD = heldCopy("Stripe");

/** The evidence uploads before Send, shared by Stripe, Woo and Shopify (2026-11-17). */
export const EXHIBIT_UPLOAD_COPY = {
  // Approved by the founder, 2026-11-17.
  prompt: "Add an image for each item your response mentions (JPEG or PNG). They're sent with your response.",
  // Approved by the founder, 2026-11-17.
  sendBadFile: "We can't read one of those files. Use a JPEG or PNG image. Nothing was sent.",
  // Approved by the founder, 2026-11-17.
  sendTooManyPages: "Too many pages. Remove a file or two and try again. Nothing was sent.",
} as const;

/** The WooCommerce send step: Fight files the response there (founder, 2026-11-04). */
/**
 * WooPayments already holds a saved draft for this chargeback; submitting sends
 * it with ours (fix plan, 2026-11-15). Nothing has gone yet. Woo only, so it is
 * kept out of WOO_SEND_COPY, which the Stripe copy spreads.
 */
export const WOO_DRAFT_COPY = {
  hasDraft: "This chargeback already has a draft saved in WooPayments. If you send, anything in that draft goes to the bank with this response. Nothing was sent.",
  sendAnyway: "Send anyway",
} as const;

export const WOO_SEND_COPY = {
  button: "Send response",
  confirm: "You can send one response to this chargeback, and you can't change it afterwards. Send it now?",
  confirmYes: "Send it now",
  confirmBack: "Go back",
  // Fight's step 4 (v16, founder "fix first" 2026-11-14): one line, one Send,
  // then one confirm in place.
  flowNote: "You can’t change it after sending.",
  flowButton: "Send",
  flowConfirm: "Send this response to the bank? You can't change it after.",
  flowConfirmYes: "Send to the bank",
  sending: "Sending your response…",
  sent: "Your response has gone to the bank. You'll see the outcome here.",
  held: WOO_HELD.held,
  heldNoQuestions: WOO_HELD.heldNoQuestions,
  heldAtSend: WOO_HELD.heldAtSend,
  // Approved by the founder, 2026-11-17.
  stillBuilding: "Still building. Reload in a minute, or respond in WooPayments before the due date.",
  // Approved by the founder, 2026-11-17.
  sessionExpired: "You've been signed out. Reload and send again. Nothing was sent.",
  // Approved by the founder, 2026-11-18.
  closed: "This chargeback is closed. Nothing was sent.",
  cardNumber: "Your answers contain what looks like a full card number. Take it out and try again. Nothing was sent.",
  alreadySent: "Your response to this chargeback has already been sent.",
  inProgress: "Your response is already on its way. Check back in a few minutes.",
  pastDeadline: "The due date for this chargeback has passed, so nothing was sent.",
  // Approved by the founder, 2026-11-17.
  tooLarge: "Those files are too big together. Remove one and try again. Nothing was sent.",
  // The last check before filing found the response naming a file it does not carry (filed-claim-check.ts).
  // Approved by the founder, 2026-11-17.
  unsupportedClaim: "This response mentions a file it doesn't include, so nothing was sent. Respond to this chargeback in WooPayments before the due date.",
  // An outcome the screen can't know: the plugin may have reached WooPayments
  // before the connection dropped, so it never says nothing went (review fix 2026-11-14).
  failed: "We couldn't confirm your response was sent. Check the chargeback in WooPayments before you send it again.",
  // The submit errored and a fresh read still shows it open with no reason
  // from WooPayments: it may have gone, and it can only go once (Build C, 2026-11-15).
  unconfirmed: "Not confirmed yet. Don't send again.",
} as const;

const WOO_FIGHT_COPY = {
  ...FIGHT_COPY,
  submitted: "Your response to this chargeback has been sent.",
  fileNote: "Send it from here. WooPayments keeps a copy on the chargeback.",
  pendingDue: (date: string) => `WooPayments' due date for your response is ${date}.`,
  // A held response is refused (review-policy.ts), so it reaches the screen
  // as `rejected`, which keeps the Build button. A Woo letter is pending
  // only for the moment between being recorded and being cleared.
  pendingReview: WOO_SEND_COPY.stillBuilding,
  rejected: WOO_SEND_COPY.held,
  // "Answer any open questions above" only when there are some.
  rejectedNoQuestions: WOO_SEND_COPY.heldNoQuestions,
  // The download runs the demand check too (approved-letter.ts): its refusal is final.
  refusedAtDownload: WOO_SEND_COPY.heldAtSend,
  openOrder: "Open your chargebacks in WooPayments",
} as const;

/** The Stripe send step: Fight submits the response through Stripe when the merchant presses Send (founder, 2026-11-14). */
export const STRIPE_SEND_COPY = {
  ...WOO_SEND_COPY,
  held: STRIPE_HELD.held,
  heldNoQuestions: STRIPE_HELD.heldNoQuestions,
  heldAtSend: STRIPE_HELD.heldAtSend,
  stillBuilding: "Your response is still being built. Reload this page in a minute, or respond in Stripe before the due date.",
  sessionExpired: "Your session has ended. Open the app from Stripe again and send. Nothing was sent.",
  notConfirmed: "We couldn't confirm your response reached the bank. Check the chargeback in Stripe before you send again.",
  // The submit may have gone and the chargeback can't be read (review fix 2026-11-14).
  maybeSent: "Your response may have gone to the bank. Check the chargeback in Stripe before you send it again.",
  // Only for the server's own "failed": it stopped before Stripe was asked to submit.
  failed: "We couldn't send your response. Nothing was sent. Try again in a moment.",
  testChargeback: "This is a test chargeback, so nothing was sent.",
  reconnect: "Reconnect the app in Stripe, then send again. Nothing was sent.",
  changed: "Your response changed after you looked at it. Look over it again, then send. Nothing was sent.",
  notReady: "Your response is not ready to send yet. Reload this page in a minute and try again. Nothing was sent.",
  notSendable: "This response can't be sent from here. Respond in Stripe before the due date. Nothing was sent.",
  evidenceInStripe: "There is already evidence on this chargeback in Stripe, so nothing was sent. Finish the response in Stripe before the due date.",
  // Approved by the founder, 2026-11-17. Stripe refused the files
  // (dispute_evidence_page_limit_exceeded, or another 4xx it did not apply).
  tooManyPages: "Stripe says the files have too many pages. Remove one or two and send again. Nothing was sent.",
  stripeRejected: "Stripe didn't accept this response. Nothing was sent. Check your files and try again, or respond in Stripe before the due date.",
  // The last check before filing found the response naming a file it does not carry (filed-claim-check.ts).
  // Approved by the founder, 2026-11-17.
  unsupportedClaim: "This response mentions a file it doesn't include, so nothing was sent. Respond to this chargeback in Stripe before the due date.",
} as const;

const STRIPE_FIGHT_COPY = {
  ...FIGHT_COPY,
  // Approved by the founder, 2026-11-17.
  submitted: "Sent to Stripe.",
  // Approved by the founder, 2026-11-17.
  fileNote: "Send it from here. Stripe keeps a copy.",
  // Stripe sends at step 4 too (founder, 2026-11-14).
  // Approved by the founder, 2026-11-17.
  pendingReview: "Getting your response ready. You'll send it from here.",
  // Approved by the founder, 2026-11-17.
  pendingDue: (date: string) => `Due ${date}`,
  // Approved by the founder, 2026-11-17.
  openOrder: "Open in Stripe",
  // A held response is refused (review-policy.ts) and reaches the screen as
  // `rejected`, which keeps the Build button, as on Woo (D1, 2026-11-11).
  rejected: STRIPE_HELD.held,
  rejectedNoQuestions: STRIPE_HELD.heldNoQuestions,
  // The download runs the demand check on Stripe (approved-letter.ts); its
  // refusal is final, so the screen never says "try again" for it.
  refusedAtDownload: STRIPE_HELD.heldAtSend,
} as const;

/**
 * The four strings that name Shopify by platform (`submitted`, `fileNote`,
 * `pendingDue`, `openOrder`): the Stripe workspace overrides these, plus the
 * held lines it shares with Woo (D1), with everything else in FIGHT_COPY
 * shared unchanged because it names no platform. Defaults to Shopify's copy so every existing call site
 * (`FIGHT_COPY` itself) keeps working unmodified.
 */
export function fightCopy(channel: "woo"): typeof WOO_FIGHT_COPY;
export function fightCopy(channel: "stripe"): typeof STRIPE_FIGHT_COPY;
export function fightCopy(channel?: FightChannelName): typeof FIGHT_COPY | typeof WOO_FIGHT_COPY | typeof STRIPE_FIGHT_COPY;
export function fightCopy(channel: FightChannelName = "shopify") {
  if (channel === "woo") return WOO_FIGHT_COPY;
  if (channel === "stripe") return STRIPE_FIGHT_COPY;
  return FIGHT_COPY;
}

/**
 * A platform due date for display in the merchant's browser. Without the time,
 * the date shown is the UTC calendar date: Shopify's evidenceDueBy is stored as
 * that day's last second in UTC ("2026-09-21 23:59:59+00"), and the browser's
 * zone would move it to the 22nd for anyone east of UTC, a later date than the
 * one Shopify and the dispute screen give. A bare YYYY-MM-DD is that date. With
 * `withTime`, an instant is shown in the browser's own time zone with the time
 * and zone name, so it stays exact. Null for anything unparseable.
 */
export function formatDueDate(value: string | null | undefined, withTime = false): string | null {
  if (!value) return null;
  const dateOnly = /^\d{4}-\d{2}-\d{2}$/.test(value);
  const ms = Date.parse(dateOnly ? `${value}T00:00:00Z` : value);
  if (Number.isNaN(ms)) return null;
  const opts: Intl.DateTimeFormatOptions = { year: "numeric", month: "long", day: "numeric" };
  if (dateOnly || !withTime) opts.timeZone = "UTC";
  else Object.assign(opts, { hour: "numeric", minute: "2-digit", timeZoneName: "short" });
  return new Intl.DateTimeFormat("en-US", opts).format(new Date(ms));
}

const BUSINESS_FIELD_LABELS: Record<string, string> = {
  companyName: "Company name",
  storeName: "Store name",
  storeCountry: "Country",
  storeCountryCode: "Country code",
  storeDescription: "What your business sells",
  storeUrl: "Store URL",
  statementDescriptor: "Statement descriptor on your customers' cards",
  timeZone: "Time zone",
};

export function businessFieldLabel(field: string): string {
  return BUSINESS_FIELD_LABELS[field] ?? genericFieldLabel(field);
}

// A choice's own `fields` carry only bare ids (ClientChoice.fields is
// string[], unlike a `fields`-shaped question's own {id,label} pairs, which
// already arrive labelled). These are the ids that recur across questions.ts.
const CHOICE_FIELD_LABELS: Record<string, string> = {
  carrier: "Carrier",
  trackingNumber: "Tracking number",
  ip: "IP address",
  zip: "ZIP or postal code",
  from: "From date",
  to: "To date",
  sent: "Date sent",
};

export function fightFieldLabel(id: string): string {
  return CHOICE_FIELD_LABELS[id] ?? genericFieldLabel(id);
}

/** camelCase -> "Camel case", for any field id the maps above do not name. */
function genericFieldLabel(id: string): string {
  const words = id.replace(/([a-z0-9])([A-Z])/g, "$1 $2").toLowerCase();
  return words.charAt(0).toUpperCase() + words.slice(1);
}

export function formatDisputeAmount(amountMinor: number, currency: string): string {
  try {
    return new Intl.NumberFormat("en-US", {
      style: "currency",
      currency: currency.toUpperCase(),
    }).format(amountMinor / 100);
  } catch {
    return `${(amountMinor / 100).toFixed(2)} ${currency.toUpperCase()}`;
  }
}

/** The $1,000 Direct offer on the Fight screen. Same words as the Stripe build's. */
export const DIRECT_OFFER_COPY = {
  directOffer: "This chargeback is large. You may want people on it, not software.",
  directOfferLink: "See your chargeback consultant",
} as const;
