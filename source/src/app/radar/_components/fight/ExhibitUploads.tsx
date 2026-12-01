"use client";

import type { Checklist, ChecklistFile } from "@/lib/atlas/checklist";
import { EXHIBIT_UPLOAD_COPY } from "./fight-copy";

/** What the server takes: JPEG or PNG only (founder, 2026-11-17), each drawn
 * behind the response. The server checks each file's own bytes too (upload-guard.ts). */
export const EXHIBIT_ACCEPT = "image/jpeg,image/png";

/**
 * Every exhibit the response names, once each, in checklist order, whichever
 * step names it (evidence uploads, 2026-11-17). The server accepts the same
 * set (`exhibitLabelsOf` in approved-letter.ts).
 */
export function exhibitFiles(checklist: Checklist): ChecklistFile[] {
  const out: ChecklistFile[] = [];
  for (const step of checklist.steps) {
    for (const f of step.files) if (f.kind === "exhibit" && !out.some((o) => o.label === f.label)) out.push(f);
  }
  return out;
}

/**
 * The file inputs before Send on Stripe and Woo and before Place on Shopify:
 * one per exhibit, the chosen files held by the caller and sent with the
 * response. Nothing renders when the response names no exhibit.
 */
export function ExhibitUploads({
  exhibits,
  onChange,
}: {
  exhibits: ChecklistFile[];
  onChange: (label: string, file: File | null) => void;
}) {
  if (exhibits.length === 0) return null;
  return (
    <>
      <p className="rr-fight-note">{EXHIBIT_UPLOAD_COPY.prompt}</p>
      {exhibits.map((exhibit) => {
        const inputId = `rr-fight-exhibit-${exhibit.label.replace(/\s+/g, "-")}`;
        return (
          <div key={exhibit.label} className="rr-fight-exhibit">
            <label htmlFor={inputId}>
              {exhibit.description ? `${exhibit.label} — ${exhibit.description}` : exhibit.label}
            </label>
            <input id={inputId} type="file" accept={EXHIBIT_ACCEPT} onChange={(e) => onChange(exhibit.label, e.target.files?.[0] ?? null)} />
          </div>
        );
      })}
    </>
  );
}
