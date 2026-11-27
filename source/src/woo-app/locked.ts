/**
 * When opening Fight shows Plans: a store that isn't connected or isn't on
 * Fight. One rule for the screen (Screen.tsx) and for Marlo's Fight line
 * (MarloHost.tsx), so he says it only where Plans stands in for Fight.
 */
export function fightGoesToPlans(route: string, store: { read: { connected: boolean }; quote: { plan: string } | null }): boolean {
  return (route === "/fight" || route.startsWith("/fight/")) && (!store.read.connected || store.quote?.plan !== "premium");
}

/**
 * Whether Marlo may say the Fight line: Plans stands in for Fight, and the
 * store is known to be without Fight. A connected store whose plan could not
 * be read (the quote call failed) may be on Fight, so nothing is said.
 */
export function fightLineApplies(route: string, store: { read: { connected: boolean }; quote: { plan: string } | null }): boolean {
  return fightGoesToPlans(route, store) && (!store.read.connected || store.quote !== null);
}
