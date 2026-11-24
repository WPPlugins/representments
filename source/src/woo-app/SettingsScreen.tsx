import { useState } from "react";
import { SkinBand } from "@/app/radar/_skin/SkinBand";
import { rest, type StoreRead } from "./data";

/** Settings: whether the store is connected, and Disconnect. Since 0.2.7 there is no auto-filing switch. */
export function SettingsScreen({ read, onChange }: { read: StoreRead; onChange: () => void }) {
  const [error, setError] = useState<string | null>(null);
  async function disconnect() {
    // The plugin refuses while a paid plan is live (representments_plan_active): without the
    // connection, the plan could not be cancelled from here (app review I3).
    const res = await rest<{ code?: string; message?: string }>("disconnect", { method: "POST", body: "{}" });
    if (!res.ok) {
      return setError(
        res.json.code === "representments_plan_active"
          ? "Cancel your plan first: open Plans and choose Cancel or change plan. Disconnecting now would leave it billing."
          : "We could not disconnect this store. Try again in a moment.",
      );
    }
    onChange();
  }
  return (
    <div className="rep-screen">
      <h1>Settings</h1>
      <SkinBand note={read.paymentsActive ? "Reading chargebacks from WooPayments." : "WooPayments isn't active on this store."} />
      <div className="rep-stack">
      <p>{read.connected ? "This store is connected to representments.com." : "This store isn't connected. Your free screens work without connecting."}</p>
      {read.connected ? <button type="button" className="rep-ghost" onClick={disconnect}>Disconnect</button> : null}
      {error && <p role="alert">{error}</p>}
      </div>
    </div>
  );
}
