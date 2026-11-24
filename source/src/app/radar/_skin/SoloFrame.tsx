"use client";
import type { ReactNode } from "react";
import { BrandLockup } from "../_components/kit";
import { useChannel } from "./CoBrand";

/**
 * A screen with no sidebar (a platform's own plans or settings, a loading or
 * error state) still carries the co-brand lockup, on a white strip above it
 * (v16, 2026-11-13).
 */
export function SoloFrame({ children }: { children: ReactNode }) {
  const channel = useChannel();
  return (
    <div className="rep-solo">
      <div className="rep-solo-top">
        <div className="rep-lockup">
          <BrandLockup channel={channel} />
        </div>
      </div>
      <div className="rep-solo-body">{children}</div>
    </div>
  );
}
