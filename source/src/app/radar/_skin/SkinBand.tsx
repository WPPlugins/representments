"use client";
/**
 * The line of figures under a screen's title: the money, or the screen's one
 * line when it has no money. Set on the paper ground in the serif, with no
 * fill (the approved paper design has no purple band). It renders only inside
 * <SkinProvider>, so a surface that hasn't opted in to the shared skin gets
 * nothing, not hidden markup.
 */
import { createContext, useContext, type ReactNode } from "react";

const Skinned = createContext(false);

export function SkinProvider({ children }: { children: ReactNode }) {
  return <Skinned.Provider value>{children}</Skinned.Provider>;
}

export function useSkinned(): boolean {
  return useContext(Skinned);
}

export function SkinBand({ label, amount, note, facts = [] }: {
  label?: string;
  amount?: string;
  note?: ReactNode;
  facts?: { label: string; value: string }[];
}) {
  if (!useSkinned()) return null;
  return (
    <section className="rep-band">
      {amount ? (
        <div>
          {label ? <p className="rep-band-k">{label}</p> : null}
          <p className="rep-amount">{amount}</p>
        </div>
      ) : null}
      {facts.map((f) => (
        <div key={f.label}>
          <p className="rep-band-k">{f.label}</p>
          <p className="rep-band-v">{f.value}</p>
        </div>
      ))}
      {note ? <p className="rep-band-note">{note}</p> : null}
    </section>
  );
}
