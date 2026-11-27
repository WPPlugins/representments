"use client";

import { useState } from "react";
import type { ClientQuestion } from "@/app/radar/api/fight/_lib/session";
import type { Answer } from "@/lib/atlas/types";
import { fightFieldLabel, FIGHT_COPY } from "./fight-copy";

/**
 * A typed date as the stored form, YYYY-MM-DD, or null when it is not a real
 * day. Takes MM/DD/YYYY (the hint) and YYYY-MM-DD. Plain text inputs, not
 * type="date": a browser's segmented date box swallowed typed digits
 * ("mm/dd/102026", Stripe check 2026-11-15).
 */
export function parseTypedDate(raw: string): string | null {
  const v = raw.trim();
  const us = /^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})$/.exec(v);
  const iso = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(v);
  const [y, m, d] = us ? [+us[3], +us[1], +us[2]] : iso ? [+iso[1], +iso[2], +iso[3]] : [NaN, NaN, NaN];
  if (!Number.isInteger(y) || m < 1 || m > 12 || d < 1) return null;
  const day = new Date(Date.UTC(y, m - 1, d));
  if (day.getUTCMonth() !== m - 1 || day.getUTCDate() !== d) return null;
  return `${y}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
}

/**
 * The Date box as the merchant types (Shopify Build 1b, finding 5): digits
 * only, with the slashes of MM/DD/YYYY written in for them. Backspace over a
 * slash the box added takes the digit before it too, or the slash would come
 * straight back. A pasted YYYY-MM-DD is kept as it is (parseTypedDate reads it).
 */
export function formatTypedDate(prev: string, next: string): string {
  if (/^\d{4}-\d{1,2}-\d{1,2}$/.test(next.trim())) return next.trim();
  let d = next.replace(/\D/g, "").slice(0, 8);
  if (prev.endsWith("/") && next === prev.slice(0, -1)) d = d.slice(0, -1);
  let out = d.slice(0, 2);
  if (d.length >= 2) out += "/" + d.slice(2, 4);
  if (d.length >= 4) out += "/" + d.slice(4, 8);
  return out;
}

/** A typed time as the stored form, HH:MM (24-hour), or null. The screen asks for the 12-hour clock ("3:25 PM", Stripe time formatting) and still takes 10:05 and 14:30. */
export function parseTypedTime(raw: string): string | null {
  const t = /^(\d{1,2}):(\d{2})\s*([ap]\.?m\.?)?$/i.exec(raw.trim());
  if (!t) return null;
  let h = +t[1];
  const min = +t[2];
  const half = t[3]?.[0]?.toLowerCase();
  if (half) {
    if (h < 1 || h > 12) return null;
    h = (h % 12) + (half === "p" ? 12 : 0);
  }
  if (h > 23 || min > 59) return null;
  return `${String(h).padStart(2, "0")}:${String(min).padStart(2, "0")}`;
}

/**
 * One Atlas question, rendered by shape. Keeps its own draft state (the
 * chosen radio, typed fields, ticked boxes) and only calls `onSave` when the
 * merchant presses Save, so a 422 from the server marks the question invalid
 * without ever clearing what the merchant typed — the parent just sets
 * `invalid`, it never remounts this component or resets its state.
 */
export function QuestionField({
  question,
  invalid,
  initial,
  onSave,
}: {
  question: ClientQuestion;
  invalid?: boolean;
  /** Field values to start with, for a fact we can suggest (the browser's time zone). */
  initial?: Record<string, string>;
  onSave: (answer: Answer) => void;
}) {
  // A saved answer reopens as it was saved (Stripe check 5, m6): the ticked
  // boxes, "None of these" for a saved empty list, the chosen answer, and
  // what was typed. Dates show in the MM/DD/YYYY form the box asks for.
  // Only what the question offers now: an earlier answer can change that
  // ("shipped" drops the digital delivery email), and a hidden saved tick was
  // sent with every Save and refused (Stripe final check 8, M1).
  const saved = question.saved;
  const savedDate = saved?.date && /^\d{4}-\d{2}-\d{2}$/.test(saved.date) ? `${saved.date.slice(5, 7)}/${saved.date.slice(8, 10)}/${saved.date.slice(0, 4)}` : "";
  const offeredChoice = question.choices?.some((c) => c.id === saved?.choice) ? saved?.choice : undefined;
  const asked = new Set([...(question.fields ?? []).map((f) => f.id), ...(question.choices ?? []).flatMap((c) => c.fields ?? [])]);
  const savedFields = Object.fromEntries(Object.entries(saved?.fields ?? {}).filter(([id]) => asked.has(id)));
  const savedTicks = (saved?.ticks ?? []).filter((id) => question.ticks?.some((t) => t.id === id));
  const [choiceId, setChoiceId] = useState<string | undefined>(offeredChoice);
  const [date, setDate] = useState(savedDate);
  const [time, setTime] = useState(saved?.time ?? "");
  const [fields, setFields] = useState<Record<string, string>>({ ...(initial ?? {}), ...savedFields });
  const [ticks, setTicks] = useState<string[]>(savedTicks);
  const [none, setNone] = useState(question.shape === "ticks" && Array.isArray(saved?.ticks) && saved!.ticks!.length === 0);

  const selectedChoice = question.choices?.find((c) => c.id === choiceId);
  const choiceNeeds = selectedChoice?.needs ?? [];
  const choiceFields = selectedChoice?.fields ?? [];
  const needs = question.shape === "choice" ? choiceNeeds : (question.needs ?? []);

  function setField(id: string, value: string) {
    setFields((cur) => ({ ...cur, [id]: value }));
  }

  const filled = (v: string | undefined) => (v ?? "").trim() !== "";
  // A date or time typed but not readable holds Save and says how to write it.
  const askDate = needs.includes("date");
  const askTime = needs.includes("time");
  const dateValue = askDate && filled(date) ? parseTypedDate(date) : "";
  const timeValue = askTime && filled(time) ? parseTypedTime(time) : "";
  const badDate = dateValue === null;
  const badTime = timeValue === null;
  const fieldIds = question.shape === "choice" ? choiceFields : (question.fields?.map((f) => f.id) ?? []);
  // Save stays disabled until the answer says something; the server refuses
  // an empty answer too (validate.ts). A ticks question takes "None of these"
  // as an explicit answer.
  const hasAnswer =
    question.shape === "choice"
      ? choiceId !== undefined
      : question.shape === "ticks"
        ? ticks.length > 0 || none
        : fieldIds.some((id) => filled(fields[id])) ||
          (askDate && filled(date)) ||
          (askTime && filled(time));
  const canSave = hasAnswer && !badDate && !badTime;

  function save() {
    if (question.shape === "choice") {
      const answer: Answer = { choice: choiceId };
      if (askDate) answer.date = dateValue ?? "";
      if (askTime) answer.time = timeValue ?? "";
      if (choiceFields.length) answer.fields = { ...fields };
      onSave(answer);
      return;
    }
    if (question.shape === "fields") {
      const answer: Answer = { fields: { ...fields } };
      if (askDate) answer.date = dateValue ?? "";
      if (askTime) answer.time = timeValue ?? "";
      onSave(answer);
      return;
    }
    onSave({ ticks });
  }

  return (
    <div className={invalid ? "rr-fight-question rr-fight-question-invalid" : "rr-fight-question"}>
      <p>{question.text}</p>

      {question.shape === "choice" &&
        question.choices?.map((c) => (
          <label key={c.id} className="rr-fight-choice">
            <input
              type="radio"
              name={question.id}
              value={c.id}
              aria-label={c.label}
              checked={choiceId === c.id}
              onChange={() => setChoiceId(c.id)}
            />
            {c.label}
          </label>
        ))}

      {question.shape === "choice" &&
        choiceFields.map((id) => (
          <label key={id} className="rr-fight-field">
            {selectedChoice?.fieldLabels?.[id] ?? fightFieldLabel(id)}
            <input type="text" maxLength={2000} value={fields[id] ?? ""} onChange={(e) => setField(id, e.target.value)} />
          </label>
        ))}

      {question.shape === "fields" &&
        question.fields?.map((f) => (
          <label key={f.id} className="rr-fight-field">
            {f.label}
            <input type="text" maxLength={2000} value={fields[f.id] ?? ""} onChange={(e) => setField(f.id, e.target.value)} />
          </label>
        ))}

      {question.shape === "ticks" &&
        question.ticks?.map((t) => (
          <label key={t.id} className="rr-fight-tick">
            <input
              type="checkbox"
              value={t.id}
              aria-label={t.label}
              checked={ticks.includes(t.id)}
              onChange={(e) => {
                if (e.target.checked) setNone(false);
                setTicks((cur) => (e.target.checked ? [...cur, t.id] : cur.filter((id) => id !== t.id)));
              }}
            />
            {t.label}
          </label>
        ))}
      {question.shape === "ticks" && (
        <label className="rr-fight-tick">
          <input
            type="checkbox"
            value="none"
            aria-label={FIGHT_COPY.noneOfThese}
            checked={none}
            onChange={(e) => {
              setNone(e.target.checked);
              if (e.target.checked) setTicks([]);
            }}
          />
          {FIGHT_COPY.noneOfThese}
        </label>
      )}

      {needs.includes("date") && (
        <label className="rr-fight-field">
          Date
          <input type="text" inputMode="numeric" autoComplete="off" placeholder="MM/DD/YYYY" maxLength={10} value={date} onChange={(e) => { const v = e.target.value; setDate((cur) => formatTypedDate(cur, v)); }} aria-invalid={badDate || undefined} />
        </label>
      )}
      {badDate ? <p className="rr-fight-note" role="alert">Enter the date as MM/DD/YYYY.</p> : null}
      {needs.includes("time") && (
        <label className="rr-fight-field">
          Time
          <input type="text" autoComplete="off" placeholder="3:25 PM" maxLength={8} value={time} onChange={(e) => setTime(e.target.value)} aria-invalid={badTime || undefined} />
        </label>
      )}
      {badTime ? <p className="rr-fight-note" role="alert">Enter the time like 3:25 PM.</p> : null}

      <button type="button" className="rr-btn s16-pri" onClick={save} disabled={!canSave}>
        {FIGHT_COPY.saveButton}
      </button>
    </div>
  );
}
