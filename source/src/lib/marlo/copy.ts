/**
 * Marlo phase 1: the founder-approved explanation cards, hold line and fixed
 * lines, word for word. Source: marlo-cards-phase1.md (ruling 19), with cards
 * 9, 19 and 20 replaced by the re-check's proposed wording (ruling 28).
 * `{name}` marks a slot filled with what the screen printed. Nothing here is
 * worked out: the screens' own code works out every figure.
 */

export type CardId =
  | 1 | 2 | 3 | 4 | 5 | 6 | 8 | 9 | 10 | 11 | 12 | 15 | 16 | 17 | 18 | 19 | 20
  | 21 | 22 | 23 | 24 | 25 | 26 | 27 | 29 | 30 | 31 | 32 | 33 | 34 | 35 | 36;

/** Each card's text variants, then its working lines, by name. */
export interface CardCopy { text: Record<string, string>; working: Record<string, string> }

export const CARDS: Record<CardId, CardCopy> = {
  1: {
    text: { main: "The figures for this period cover chargebacks and inquiries opened in the last 90 days, {range}. Each one counts by the day it opened, even if it was decided later. Figures marked \"not affected by the date range\" include every open one, whatever its age. Dates use your store's time zone." },
    working: { main: "Last 90 days: {range}." },
  },
  2: {
    text: { main: "This shows when your figures were last brought up to date: {freshness}. Times are rounded to the nearest minute, hour or day. After a week it shows the date instead." },
    working: { main: "Last updated {freshness}." },
  },
  3: {
    text: { main: "This line points to the most pressing thing today. Chargebacks and inquiries due within 5 days come first, because once a deadline passes no response can be sent. On the Decide and Fight plans, if none is due that soon, it shows the ones we recommend you fight. Amounts in this line are rounded to whole dollars." },
    working: {
      none: "No chargeback or inquiry is open with time left to respond. Past-due ones are left out.",
      soon: "Due within 5 days: {subject}, {amount} in whole dollars. Past-due ones are left out.",
      fight: "Nothing is due within 5 days. Marked Fight: {subject}, {amount} in whole dollars.",
      decided: "Nothing is due within 5 days, and none is marked Fight: {subject}, {amount} in whole dollars.",
      open: "Nothing is due within 5 days. Open: {subject}, {amount} in whole dollars.",
    },
  },
  4: {
    text: { main: "This is the total of the chargebacks opened in the last 90 days that {platform} now shows as won: {won}. It is the amount the customer charged back, before any fees. A chargeback opened more than 90 days ago is not counted, even if it was won this week." },
    working: { main: "{count} chargebacks won, adding up to {won}." },
  },
  5: {
    text: { main: "{count} chargebacks opened in the last 90 days are now marked won. Inquiries are never counted here, because only a chargeback can be won." },
    working: { main: "{count} chargebacks marked won." },
  },
  6: {
    text: { main: "This is the average size of the chargebacks you won in the last 90 days: {avg}. It is the total won back divided by the number won. It says \"None yet\" until one is won." },
    working: { main: "{won} ÷ {count} = {avg}." },
  },
  8: {
    text: { main: "This is every chargeback and inquiry that still needs a response, whatever day it opened: {value}. One that is answered, or whose deadline has passed, is not in it. The bar below shows each one by size, in red when 5 days or fewer are left." },
    working: { main: "{value} across every open chargeback and inquiry still needing a response." },
  },
  9: {
    text: { main: "This is the value of open chargebacks and inquiries whose response is due within 5 days: {value}. The bar below has five slots, red where something is due. Anything due today shows in the first slot." },
    working: { main: "{value} due within 5 days." },
  },
  10: {
    text: { main: "This is the total amount of the open chargebacks and inquiries we recommend you fight: {value}. It adds up the amounts at stake. It does not estimate what fighting will win back." },
    working: { main: "{value} across the ones marked Fight." },
  },
  11: {
    text: { main: "This is the total amount of every chargeback and inquiry opened in the last 90 days: {value}. Each one counts whatever happened to it afterwards." },
    working: { main: "{value} opened in the last 90 days." },
  },
  12: {
    text: { main: "{count} chargebacks opened in the last 90 days are now marked won. Amount recovered, {value}, is what the customers had charged back on them. Fees are not added or taken off." },
    working: { main: "{count} won, {value} recovered." },
  },
  15: {
    text: { main: "This splits the amount opened in the last 90 days by the customer's reason, largest first. The five largest reasons are named, and the rest are grouped as Other, which always comes last. Inquiries have their own group, unless it falls outside the top five. Percentages are rounded to whole numbers that add up to 100." },
    working: { main: "{top}: {topValue} of {total}." },
  },
  16: {
    text: { main: "This is the amount in question: {amount}. It is shown in US dollars to the cent." },
    working: { main: "{amount}." },
  },
  17: {
    text: { main: "This is the customer's claim in plain words: Fraud, Not received, Not as described, Duplicate, Cancelled or refunded, or Other. We read it from the reason {platform} gives for the chargeback. An inquiry is shown as Inquiry, whatever it claims." },
    working: { main: "Reason: {reason}." },
  },
  18: {
    text: { main: "{ref} is this chargeback's own reference, made from its {platform} record. It is not your order number." },
    working: { main: "Reference {ref}." },
  },
  19: {
    text: { main: "{platform} says to respond by {time} on {date}. {daysLabel} counts the days from today to that date, in your store's time zone. It turns red when 5 days or fewer are left." },
    working: { main: "Respond by {time} on {date}, {daysLabel}. A deadline later today shows as due today." },
  },
  20: {
    text: { main: "Fight means we recommend sending a response. A chargeback of $25 or more is marked Fight when, on average, fighting wins back more than the response fee costs. It is marked Accept instead when a response can't include what the card network asks for on that kind of chargeback. Until you open it in Fight, we can't check that, so it shows no recommendation yet. Any other chargeback is marked Accept. An inquiry is marked Low chance when our estimate gives it less than an even chance, and Fight otherwise, after the same check. A chargeback or inquiry under $25 is marked Too small to fight, whatever its chance. You can still fight one marked Low chance or Too small to fight." },
    working: {
      chargebackUnder: "{amount}: under $25, so: Too small to fight.",
      chargebackOver: "{amount}: $25 or more. On average, fighting wins back more than the fee {yesno}. So: {verdict}. Our estimate uses our rules for this kind of chargeback, past results, and what we found on the order.",
      inquiryUnder: "{amount}: under $25, so: Too small to fight. The even-chance test is not needed.",
      inquiryOver: "{amount}: $25 or more. Our estimate gives it at least an even chance {yesno}. So: {verdict}.",
      blocked: "{amount}: $25 or more, and fighting wins back more than the fee on average. A response can't include what the card network asks for here, so: Accept.",
      unchecked: "{amount}: not checked yet. Open it in Fight to see whether a response can be sent.",
    },
  },
  21: {
    text: { main: "This is the total amount of chargebacks and inquiries opened in the last 90 days: {value}. An inquiry is an early question from the customer's card issuer that can turn into a chargeback. It is the same total as Opened on the Overview." },
    working: { main: "{value} opened in the last 90 days." },
  },
  22: {
    text: { main: "{reason} is the largest named reason by value in the last 90 days, at {share}% of the total. It is rounded to a whole percent, so it can differ by one point from the {reason} bar below." },
    working: { main: "{topValue} ÷ {total} = {share}%." },
  },
  23: {
    text: { main: "This splits the amount opened in the last 90 days by card network: Visa, Mastercard, Amex and Discover. Share is each network's part of that total, in whole percents that add up to 100." },
    working: { main: "{network}: {value}, {share}% of {total}." },
  },
  24: {
    text: { main: "This splits the amount of chargebacks that name a product, from the last 90 days, by product, largest first, with the rest grouped as Other. Each chargeback counts under the first product on its order. The chart shows only when at least half of the chargebacks name a product." },
    working: { main: "{top}: {topValue} of {total}." },
  },
  25: {
    text: {
      connected: "Your price depends on {priceBasis}. Your store is in the {band} band, so Decide is {decide} and Fight is {fight}. Paying yearly costs ten times the monthly price.",
      decidePlan: "Your price depends on {priceBasis}. Your store is in the {band} band, so Fight is {fight}. Paying yearly costs ten times the monthly price.",
      notConnected: "Your price depends on {priceBasis}. Until you connect your store, the lowest price is shown: Decide from {decideFrom} and Fight from {fightFrom}. Connect your store to see your own price.",
    },
    working: { main: "{band}: Decide {decide} a month, Fight {fight} a month; yearly is ten times the monthly price." },
  },
  26: {
    text: {
      both: "Of your open chargebacks and inquiries, {fights} are marked Fight and {others} are marked Low chance, Too small to fight or Accept. The purple part of the bar is the ones to fight, and the grey part is the rest, including any with no recommendation yet.",
      noOthers: "Of your open chargebacks and inquiries, {fights} are marked Fight. The purple bar is the ones to fight.",
      noOthersGrey: "Of your open chargebacks and inquiries, {fights} are marked Fight. The purple bar is the ones to fight. The grey part is the ones with no recommendation yet.",
      noFights: "None of your open chargebacks and inquiries is marked Fight, and {others} are marked Low chance, Too small to fight or Accept. The grey bar is the rest.",
    },
    working: { main: "Fight {fights}, the rest {others}." },
  },
  27: {
    text: {
      main: "This follows the chargeback in three steps. Opened shows the day it opened, in your store's time zone. Responded and Decided say Not yet until a response is sent and the customer's card issuer decides.",
      noDate: "This follows the chargeback in three steps. Opened shows Done because {platform} gave no opening date. Responded and Decided say Not yet until a response is sent and the customer's card issuer decides.",
    },
    working: { main: "Opened {opened}. Responded: Not yet. Decided: Not yet." },
  },
  29: {
    text: { main: "This is the amount at stake on {ref}: {amount}. It is the amount the customer wants back." },
    working: { main: "{amount} at stake." },
  },
  30: {
    text: { main: "{platform} sets the deadline: respond by {time} on {date}, in your store's time zone. If no response is sent by then, the customer keeps the {amount}." },
    working: { main: "Respond by {date}, {daysLabel}." },
  },
  31: {
    text: { main: "Fight takes five steps: what happened, what we found, questions, check and send, and sent. When there are no questions to answer, the questions step is skipped, so it takes four. You are on step {n}." },
    working: { main: "Step {n}: {stepName}." },
  },
  32: {
    text: { main: "These are the questions for this response: {m} in all. Details about your business that we ask only once come first, then questions about this chargeback." },
    working: { main: "Question {i} of {m}." },
  },
  33: {
    text: { main: "This lists what goes into your response: customer and order details, each piece of evidence we found, and your answers. {answers} counts your answers to this chargeback's questions, including No." },
    working: { main: "{answers} answers included." },
  },
  34: {
    text: { main: "Live means this is a real chargeback from {platform}. Test mode means it is a test chargeback, so nothing real is at stake. When {platform} doesn't say which, nothing is shown." },
    working: { main: "Mode: {mode}." },
  },
  35: {
    text: {
      many: "Your response can't be prepared yet: {open} questions still need an answer. Answer them, then prepare your response.",
      one: "Your response can't be prepared yet: 1 question still needs an answer. Answer it, then prepare your response.",
    },
    working: { main: "{open} required questions still open." },
  },
  36: {
    text: { main: "This is the card network that carried the payment: {network}." },
    working: { main: "Card network: {network}." },
  },
};

/** Every held figure shows this instead of a card (section D). */
/**
 * Words that differ by app, put into a card's text before its slots are
 * filled (they are not figures, so no screen prints them). WooCommerce keeps
 * its words exactly; Shopify's are new wording (full-Marlo build, 2026-11-27).
 */
export const CHANNEL_WORDS = {
  woo: { platform: "WooPayments", priceBasis: "your store's average order value" },
  shopify: { platform: "Shopify Payments", priceBasis: "your Shopify plan" },
} as const;
export type WordsChannel = keyof typeof CHANNEL_WORDS;

export const HOLD_LINE = "I can't explain this figure yet. If you have a question about it, write to hello@representments.com.";

/**
 * The phase-1 fixed lines (section D). Phase-2 lines (the AI introduction,
 * the consent ask, the polite no, account help) are not here: no chat runs
 * in phase 1. Stage 3 shows these; they live here so one linter reads them.
 */
export const FIXED_LINES = {
  introduction: "I'm Marlo, your chargeback assistant. I explain each figure on your screen using your store's own numbers.",
  firstVisit: "Tap the purple dot after any title and I'll explain the figures there, using your store's own numbers.",
  // Stage 3 fix 1: a store with no figures yet; founder 2026-11-23, "approved".
  noFigures: "Your chargeback figures aren't here yet. Once they are, tap the purple dot after any title and I'll explain the figures there, using your store's own numbers.",
  dueChargeback: "{ref} is due by {time} on {date}. If no response is sent by then, the {amount} is lost.",
  dueInquiry: "{ref} is an inquiry due by {time} on {date}. If it isn't answered by then, it can turn into a chargeback.",
  dueNotUsd: "{ref} is due by {time} on {date}. If no response is sent by then, the chargeback is lost.",
  dueButtonFight: "Start the response",
  dueButtonOther: "Open this chargeback",
  newSinceVisit: "Since your last visit, {c} new chargebacks and {i} new inquiries have come in, worth {amount}.",
  newButton: "See them",
  // Founder 2026-11-27, approved with the purple dot: a chargeback won since the last visit.
  won: "You won the chargeback on order {ref}. The {amount} is yours again.",
  wonButton: "See the result",
  // Fix 10; founder 2026-11-22, "Yes to both" (via the Marlo PM).
  stepAside: "Step aside",
  error: "I can't load this explanation right now. Try again in a moment.",
  offline: "You're offline, so I can't load this explanation. It will load when you're back online.",
  timeout: "This explanation is taking too long to load. Try again in a moment.",
  higherDecide: "Decide tells you whether to fight or accept each chargeback.",
  // Founder 2026-11-24: the merchant presses send (0.2.7), so "Fight sends" was untrue.
  higherFight: "With Fight, you send a response to every chargeback you choose to fight, and you keep everything you win.",
  higherButton: "See plans",
  hold: HOLD_LINE,
} as const;
