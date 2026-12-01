import { CARDS, CHANNEL_WORDS, HOLD_LINE, type CardId, type WordsChannel } from "./copy";
import type { HoldId } from "./holds";

/**
 * What one ⓘ shows: cards whose slots carry the exact strings the screen
 * printed, and holds. Nothing here computes a figure.
 */
export type CardItem = { kind: "card"; card: CardId; variant: string; working: string | null; slots: Record<string, string> };
export type HoldItem = { kind: "hold"; hold: HoldId };
export type Item = CardItem | HoldItem;

/** Facts every section shares: note 2 (USD) and note 4 (store time zone). */
export interface Gates { usd: boolean; zone: boolean }

export const hold = (h: HoldId): HoldItem => ({ kind: "hold", hold: h });
export const card = (id: CardId, slots: Record<string, string> = {}, variant = "main", working: string | null = "main"): CardItem =>
  ({ kind: "card", card: id, variant, working, slots });
/** A money card, or H18 when any amount isn't in US dollars. */
export const money = (g: Gates, c: CardItem): Item => (g.usd ? c : hold("H18"));
/** A date card, or the note-4 hold until the store's time zone is known. */
export const dated = (g: Gates, c: Item): Item => (g.zone ? c : hold("T4"));

export type Piece = { text: string } | { slot: string; value: string };

/** Split a template into text and filled slots; a slot with no value throws, so a missing figure can't print as "{name}". */
export function fill(template: string, slots: Record<string, string>): Piece[] {
  const out: Piece[] = [];
  let last = 0;
  for (const m of template.matchAll(/\{(\w+)\}/g)) {
    if (m.index! > last) out.push({ text: template.slice(last, m.index) });
    const value = slots[m[1]];
    if (value === undefined) throw new Error(`Marlo: no value for {${m[1]}}`);
    out.push({ slot: m[1], value });
    last = m.index! + m[0].length;
  }
  if (last < template.length) out.push({ text: template.slice(last) });
  return out;
}

/** A card's text with the app's own words in (CHANNEL_WORDS), before its slots are filled. */
function words(t: string, channel: WordsChannel): string {
  const w: Record<string, string> = CHANNEL_WORDS[channel];
  return t.replace(/\{(platform|priceBasis)\}/g, (_, k: string) => w[k]);
}

/** The text and working line of a card item, as pieces, in the app's own words. */
export function render(item: CardItem, channel: WordsChannel): { text: Piece[]; working: Piece[] | null } {
  const c = CARDS[item.card];
  const raw = c.text[item.variant];
  const text = raw === undefined ? undefined : words(raw, channel);
  if (text === undefined) throw new Error(`Marlo: card ${item.card} has no variant ${item.variant}`);
  const working = item.working === null ? null : c.working[item.working];
  if (item.working !== null && working === undefined) throw new Error(`Marlo: card ${item.card} has no working line ${item.working}`);
  return { text: fill(text, item.slots), working: working == null ? null : fill(words(working, channel), item.slots) };
}

/** Plain text of pieces (for tests and the linter). */
export const plain = (p: Piece[]) => p.map((x) => ("text" in x ? x.text : x.value)).join("");

/** Neighbouring holds say the same line once; the line names every hold it stands for. */
export type Shown = CardItem | { kind: "hold"; holds: HoldId[] };
export function collapse(items: Item[]): Shown[] {
  const out: Shown[] = [];
  for (const it of items) {
    const last = out[out.length - 1];
    if (it.kind === "card") out.push(it);
    else if (last && last.kind === "hold") last.holds.push(it.hold);
    else out.push({ kind: "hold", holds: [it.hold] });
  }
  return out;
}

export { HOLD_LINE };
