"use client";
import { useSyncExternalStore } from "react";
import type { MonitoringLocation, RiskAssessment } from "@/lib/types";
import { downstreamIds, riskColor, upstreamIds } from "./atlas-model";

const POS: Record<string, [number, number]> = {
  "loc-001": [150, 100],
  "loc-002": [150, 245],
  "loc-003": [150, 390],
  "loc-004": [410, 490],
  "junc-001": [460, 240],
  "loc-005": [700, 240],
  "outfall-001": [880, 420],
};

const MOBILE_POS: Record<string, [number, number]> = {
  "loc-001": [65, 55],
  "loc-002": [210, 55],
  "loc-003": [355, 55],
  "junc-001": [210, 205],
  "loc-004": [65, 345],
  "loc-005": [325, 345],
  "outfall-001": [210, 490],
};

const subscribeMobile = (notify: () => void) => {
  const query = window.matchMedia("(max-width: 600px)");
  query.addEventListener("change", notify);
  return () => query.removeEventListener("change", notify);
};

export default function AtlasTopology({
  locations,
  risks,
  selectedId,
  onSelect,
  flow,
  paused,
  flowSpeed = 1,
  traceUpstream = false,
  showRisk,
  labels,
  network,
}: {
  locations: MonitoringLocation[];
  risks: Map<string, RiskAssessment>;
  selectedId?: string;
  onSelect: (l: MonitoringLocation) => void;
  flow: boolean;
  paused: boolean;
  flowSpeed?: 0.5 | 1 | 2;
  traceUpstream?: boolean;
  showRisk: boolean;
  labels: boolean;
  network: boolean;
}) {
  const mobile = useSyncExternalStore(
    subscribeMobile,
    () => window.matchMedia("(max-width: 600px)").matches,
    () => false,
  );
  const positions = mobile ? MOBILE_POS : POS;
  const downRoute = downstreamIds(locations, selectedId);
  const upRoute = traceUpstream ? upstreamIds(locations, selectedId) : new Set<string>();
  const flowDuration = flowSpeed === 2 ? "0.75s" : flowSpeed === 0.5 ? "2.6s" : "1.4s";

  return (
    <div className="atlas-topology">
      <div className="atlas-view-caption">
        <span className="atlas-kicker">CONCEPTUAL NETWORK TOPOLOGY</span>
        <h2>From catchment to coast.</h2>
        <p>Five monitored drains. Connected through JUNC-A to OUT-01.</p>
      </div>
      <svg
        viewBox={mobile ? "0 0 420 590" : "0 0 1020 600"}
        role="group"
        aria-label="Conceptual drainage connectivity"
      >
        <defs>
          <marker
            id="atlas-arrow"
            viewBox="0 0 10 10"
            refX="8"
            refY="5"
            markerWidth="5"
            markerHeight="5"
            orient="auto"
          >
            <path d="M 0 0 L 10 5 L 0 10 z" fill="#526762" />
          </marker>
        </defs>
        {network &&
          locations.flatMap((l) =>
            l.downstream_connections.map((id) => {
              const a = positions[l.id],
                b = positions[id];
              if (!a || !b) return null;
              const d = mobile
                ? `M${a[0]},${a[1] + 24} C${a[0]},${(a[1] + b[1]) / 2} ${b[0]},${(a[1] + b[1]) / 2} ${b[0]},${b[1] - 24}`
                : `M${a[0]},${a[1]} C${a[0] + 120},${a[1]} ${b[0] - 120},${b[1]} ${b[0] - 24},${b[1]}`;
              const isDown = downRoute.has(l.id);
              const isUp = upRoute.has(l.id) && upRoute.has(id) && l.id !== selectedId;
              return (
                <g key={l.id + id}>
                  <path
                    d={d}
                    fill="none"
                    stroke={isUp ? "#B69A70" : isDown ? "#214E45" : "#B5C4BB"}
                    strokeWidth={isUp || isDown ? 3 : 1.5}
                    markerEnd="url(#atlas-arrow)"
                  />
                  {flow && (
                    <path
                      d={d}
                      fill="none"
                      stroke="#B39A72"
                      strokeWidth="3"
                      strokeDasharray="3 26"
                      style={{ animationDuration: flowDuration }}
                      className={paused ? "" : "atlas-flow-path"}
                    />
                  )}
                </g>
              );
            }),
          )}
        {locations.map((l) => {
          const p = positions[l.id];
          if (!p) return null;
          const r = risks.get(l.id),
            color =
              showRisk && l.is_monitored
                ? riskColor(r?.risk_category)
                : "#214E45";
          return (
            <g
              key={l.id}
              role="button"
              tabIndex={0}
              aria-label={`Select ${l.name}`}
              aria-pressed={l.id === selectedId}
              onClick={() => onSelect(l)}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  onSelect(l);
                }
              }}
            >
              <title>{l.name}</title>
              <rect
                x={p[0] - (mobile ? 55 : 112)}
                y={p[1] - 30}
                width={mobile ? 110 : 224}
                height={122}
                fill="transparent"
                pointerEvents="all"
              />
              {l.id === selectedId && (
                <circle
                  cx={p[0]}
                  cy={p[1]}
                  r="29"
                  fill="none"
                  stroke="#B39A72"
                  strokeWidth="2"
                />
              )}
              <circle
                cx={p[0]}
                cy={p[1]}
                r="22"
                fill="#FDFCF9"
                stroke={color}
                strokeWidth="2"
              />
              <text
                x={p[0]}
                y={p[1] + 6}
                textAnchor="middle"
                fill={color}
                fontSize="21"
              >
                {l.is_outfall ? "↧" : l.is_monitored ? "≋" : "◇"}
              </text>
              <text
                x={p[0]}
                y={p[1] + 49}
                textAnchor="middle"
                className="atlas-svg-id"
              >
                {l.location_id.replace("MUM-", "")}
              </text>
              {labels && (
                <text
                  x={p[0]}
                  y={p[1] + 68}
                  textAnchor="middle"
                  className="atlas-svg-name"
                >
                  {l.name}
                </text>
              )}
              <text
                x={p[0]}
                y={p[1] + 86}
                textAnchor="middle"
                className="atlas-svg-risk"
                fill={color}
              >
                {l.is_monitored
                  ? `${r?.total_risk_score ?? "—"} · ${r?.risk_category || "Unassessed"}`
                  : l.node_type}
              </text>
            </g>
          );
        })}
      </svg>
      <p className="atlas-view-note">
        Illustrative network graph only · not a validated hydraulic simulation
      </p>
    </div>
  );
}
