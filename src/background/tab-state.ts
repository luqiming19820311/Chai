export type TabState = "active" | "paused" | "disabled";
export type TabStateEvent = "pause" | "resume" | "disable" | "enable";

export function resolveTabState(siteEnabled: boolean, paused: boolean): TabState {
  if (!siteEnabled) return "disabled";
  return paused ? "paused" : "active";
}

export function transitionTabState(state: TabState, event: TabStateEvent): TabState {
  if (event === "disable") return "disabled";
  if (event === "enable") return "active";
  if (state === "disabled") return state;
  return event === "pause" ? "paused" : "active";
}
