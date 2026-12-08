import type { MonitoringLocation } from "@/lib/types";
export const RISK_COLORS: Record<string, string> = {
  low: "#387D69",
  moderate: "#B28B39",
  high: "#C47743",
  critical: "#B74B49",
};
export const riskColor = (category?: string | null) =>
  RISK_COLORS[category || ""] || "#73847D";
export type AtlasView = "map" | "3d" | "topology";
export type CameraCommand = {
  action:
    | "fit"
    | "reset"
    | "selected"
    | "junction"
    | "outfall"
    | "north"
    | "in"
    | "out";
  nonce: number;
};
export function downstreamIds(
  locations: MonitoringLocation[],
  selected?: string,
): Set<string> {
  const visited = new Set<string>();
  const queue = selected ? [selected] : [];
  while (queue.length) {
    const id = queue.shift()!;
    if (visited.has(id)) continue;
    visited.add(id);
    queue.push(
      ...(locations.find((l) => l.id === id)?.downstream_connections || []),
    );
  }
  return visited;
}
export const GUIDE = [
  {
    title: "Mumbai Coastal Context",
    body: "Explore real geographic imagery around Mumbai. The seven station coordinates represent a conceptual catchment, not surveyed drains.",
  },
  {
    title: "Monitoring Network",
    body: "Five monitored drains connect through a supporting junction to the coastal outfall. Select a station to inspect its stored evidence.",
  },
  {
    title: "Risk Intelligence",
    body: "Inspect the weighted factors and missing inputs. Scores prioritize attention; they are not calibrated flood probabilities.",
  },
  {
    title: "Rainfall Scenario",
    body: "Change simulated rainfall and dry days, then apply the scenario to calculate risk through the existing scoring service.",
  },
  {
    title: "Downstream Flow",
    body: "Trace the actual graph connections to the outfall. Moving lines illustrate direction, not hydraulic velocity or measured runoff.",
  },
  {
    title: "Intervention Planning",
    body: "Continue to RainClock to review feasible work. Human approval and active-rain safety checks remain required before dispatch.",
  },
];
