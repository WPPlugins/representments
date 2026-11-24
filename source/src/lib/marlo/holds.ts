/**
 * Marlo phase 1: every figure that shows the hold line instead of a card.
 * H1-H24 are section C of the approved cards; N1-N4 and the card-1 range are
 * ruling 28's additions. The rest are release rules written into the cards
 * themselves (a card branch with no approved wording). Each hold shows
 * HOLD_LINE; `figure` says which figure it covers, for the coverage test and
 * the PR, never for the merchant.
 */
export const HOLDS = {
  H1: "\"Live\" in the page head when the update time is missing",
  H2: "Win rate (hero, tile, by month, by reason)",
  H3: "Month charts (won back, win rate, chargebacks by month)",
  H4: "Chargeback counts, and buttons that print counts",
  H5: "The bar under To fight",
  H6: "\"N chargebacks worth $X were never fought.\"",
  H7: "Due in the next 14 days",
  H8: "Measure's top line",
  H9: "Customers with more than one chargeback",
  H10: "Chargebacks by bank",
  H11: "Rate per card type and its lights",
  H12: "Worth fighting (total, column, detail)",
  H13: "Average chance (column, detail, Fight side card, Where to focus)",
  H14: "Evidence the bank looks for, and the Fight meter",
  H15: "Refund advice on filed chargebacks",
  H16: "Fraud panels on Decide's empty state",
  H17: "Calculations and Help pages",
  H18: "Any amount not in US dollars",
  H19: "Lost and the stand groups",
  H20: "Fight head \"N to fight\"",
  H21: "Fight cases not in the store's figures",
  H22: "Fight side card tracker, status after sending, and the done line",
  H23: "Step 5 \"Sent to the bank.\"",
  H24: "Step 4 response panel states",
  N1: "Decide \"At stake\" headline",
  N2: "Decide why-sentence",
  N3: "Fight brief for a chargeback not marked Fight",
  N4: "Fight step 4 blocked line",
  C1R: "Card 1's {range} slot and its working line (ruling 28), so the whole card",
  T4: "A date or time card before the store's time zone is known (note 4)",
  R19: "Card 19 with no deadline, or a deadline with no time",
  R20: "Card 20 branches with no approved working line (Covered, or an inquiry marked Accept)",
  R22: "Card 22 when Inquiry leads, or an Other group is larger than the first named reason",
  R25: "Card 25 on a Decide-plan tile with no band read",
  R26: "Card 26 when no open chargeback has a recommendation yet",
  R27: "Card 27 once Responded or Decided is no longer Not yet",
  R30: "Card 30 for an inquiry, or with no deadline time",
  R33: "Card 33 before any answer is in the response",
  R35: "Fight's not-ready lines other than the open-questions count",
  R36: "Card 36 on a Fight case with no card network",
} as const;

export type HoldId = keyof typeof HOLDS;
