import { StateScreen } from "../_skin/StateScreen";

/**
 * A platform payment token, written the way a merchant would recognise it.
 *
 * The labels arrive as whatever the platform called them —
 * `shop_pay_installments` from a Shopify `paymentMethodName`,
 * `LocalPaymentMethods` from a trimmed union type name, or a card brand string
 * the platform already wrote for people, like `Cartes Bancaires`. Showing the
 * raw token would be showing our own plumbing, which the brand rules forbid on
 * a merchant surface; inventing a friendly name for each would go stale the
 * first time a payment type is added.
 */
export function humanPaymentMethod(label: string): string {
  const spaced = label
    .trim()
    .replace(/[_-]+/g, " ")
    // camel/Pascal case: LocalPaymentMethods → Local Payment Methods. Applied
    // after the underscore pass so a token that uses both survives.
    .replace(/([a-z0-9])([A-Z])/g, "$1 $2")
    .replace(/\s+/g, " ")
    .trim();
  return spaced
    .split(" ")
    .map((w) => (w.length > 0 && w[0] === w[0].toUpperCase() ? w : w[0].toUpperCase() + w.slice(1)))
    .join(" ");
}

/** "Shop Pay Installments and PayPal", or "" when the platform named none. */
export function methodList(methods: string[]): string {
  const named = methods.filter((m) => m.trim().length > 0).map(humanPaymentMethod);
  if (named.length === 0) return "";
  if (named.length === 1) return named[0];
  return `${named.slice(0, -1).join(", ")} and ${named[named.length - 1]}`;
}

/**
 * Connected, trading, and we cannot name the card behind the money.
 *
 * Distinct from the onboarding panel, which tells a store it has no sales, and
 * from the error panel, which tells a store the fault is ours and we have been
 * notified. Both were false for the first real merchant to hit this, and the
 * second is worse than the first because it promises a fix that will never
 * arrive: nothing is broken.
 */
export function UnreadablePaymentsPanel({
  methods,
  onRefresh,
}: {
  methods: string[];
  onRefresh: () => void;
}) {
  const named = methodList(methods);
  return (
    <StateScreen
      title="Your dashboard fills in as card sales arrive."
      actions={
        <button type="button" className="s16-pri" onClick={onRefresh}>
          Refresh now
        </button>
      }
    >
      <p>
        Your orders are here and your sales have settled. These payments
        {named ? ` came through as ${named} and` : ""} have no card brand
        attached, so they sit outside your chargeback rate. Your rate is the
        chargebacks in a month divided by the card sales that settled that
        month.
      </p>
      <p className="s16-mutev">
        There is nothing you need to change. Your figures appear here as card
        sales settle.
      </p>
    </StateScreen>
  );
}
