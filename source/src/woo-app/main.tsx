/**
 * The app inside WP admin: the live screens, in hash routes. Plans and Settings
 * are Woo's own. The shared skin and the WooCommerce lockup wrap every screen.
 */
import { useCallback, useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import { loadStore, type Loaded } from "./data";
import { Screen } from "./Screen";
import { LoadErrorScreen, LoadingScreen } from "@/app/radar/_skin/StateScreen";
import { RepSkin } from "@/app/radar/_skin/RepSkin";

function useRoute(): string {
  const [hash, setHash] = useState(() => window.location.hash);
  useEffect(() => {
    const on = () => setHash(window.location.hash);
    window.addEventListener("hashchange", on);
    return () => window.removeEventListener("hashchange", on);
  }, []);
  return hash.replace(/^#/, "").split("?")[0] || "/";
}

function App() {
  const route = useRoute();
  const [loaded, setLoaded] = useState<Loaded | null>(null);
  const reload = useCallback(() => {
    setLoaded(null);
    loadStore().then(setLoaded, () => setLoaded({ state: "error", message: "We could not read your store." }));
  }, []);
  useEffect(reload, [reload]);

  if (!loaded) return <LoadingScreen />;
  if (loaded.state === "error") return <LoadErrorScreen message={`${loaded.message} Check your connection, then try again.`} onRetry={reload} />;

  return <Screen route={route} loaded={loaded} reload={reload} />;
}

const mount = document.getElementById("representments-app");
if (mount) {
  createRoot(mount).render(
    <RepSkin channel="woo">
      <App />
    </RepSkin>,
  );
}
