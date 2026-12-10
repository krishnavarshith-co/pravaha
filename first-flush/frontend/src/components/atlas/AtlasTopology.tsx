"use client";

import { useRef, useState, useSyncExternalStore } from "react";
import type { MonitoringLocation, RiskAssessment } from "@/lib/types";
import { downstreamIds, riskColor, upstreamIds } from "./atlas-model";

const POS: Record<string, [number, number]> = {
  "loc-001": [165, 110],
  "loc-002": [165, 240],
  "loc-003": [165, 370],
  "loc-004": [470, 405],
  "junc-001": [510, 225],
  "loc-005": [760, 190],
  "outfall-001": [960, 345],
};

const MOBILE_POS: Record<string, [number, number]> = {
  "loc-001": [75, 65],
  "loc-002": [215, 65],
  "loc-003": [355, 65],
  "junc-001": [215, 225],
  "loc-004": [75, 370],
  "loc-005": [345, 370],
  "outfall-001": [215, 525],
};

const subscribeMobile = (notify: () => void) => {
  const query = window.matchMedia("(max-width: 600px)");
  query.addEventListener("change", notify);
  return () => query.removeEventListener("change", notify);
};

export interface TopologyCommand {
  action: "fit" | "in" | "out";
  nonce: number;
}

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
  command,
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
  command?: TopologyCommand;
}) {
  const mobile = useSyncExternalStore(
    subscribeMobile,
    () => window.matchMedia("(max-width: 600px)").matches,
    () => false,
  );
  const positions = mobile ? MOBILE_POS : POS;
  const downRoute = downstreamIds(locations, selectedId);
  const upRoute = upstreamIds(locations, selectedId);
  const flowDuration = flowSpeed === 2 ? "0.75s" : flowSpeed === 0.5 ? "2.6s" : "1.4s";

  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [isDragging, setIsDragging] = useState(false);
  const dragRef = useRef<{ active: boolean; x: number; y: number }>({
    active: false,
    x: 0,
    y: 0,
  });

  const [prevNonce, setPrevNonce] = useState(command?.nonce ?? 0);
  if (command && command.nonce !== prevNonce) {
    setPrevNonce(command.nonce);
    if (command.action === "fit") {
      setZoom(1);
      setPan({ x: 0, y: 0 });
    } else if (command.action === "in") {
      setZoom((z) => Math.min(2.2, Number((z + 0.2).toFixed(2))));
    } else if (command.action === "out") {
      setZoom((z) => Math.max(0.65, Number((z - 0.2).toFixed(2))));
    }
  }

  const baseW = mobile ? 440 : 1140;
  const baseH = mobile ? 620 : 640;

  return (
    <div
      className="atlas-topology"
      onWheel={(e) => {
        if (Math.abs(e.deltaY) < 2) return;
        const delta = e.deltaY < 0 ? 0.1 : -0.1;
        setZoom((z) => Math.min(2.2, Math.max(0.65, Number((z + delta).toFixed(2)))));
      }}
      onPointerDown={(e) => {
        if ((e.target as HTMLElement).closest('g[role="button"], button')) return;
        dragRef.current = { active: true, x: e.clientX, y: e.clientY };
        setIsDragging(true);
      }}
      onPointerMove={(e) => {
        if (!dragRef.current.active) return;
        const dx = e.clientX - dragRef.current.x;
        const dy = e.clientY - dragRef.current.y;
        dragRef.current = { active: true, x: e.clientX, y: e.clientY };
        setPan((p) => ({ x: p.x + dx, y: p.y + dy }));
      }}
      onPointerUp={() => {
        dragRef.current.active = false;
        setIsDragging(false);
      }}
      onPointerLeave={() => {
        dragRef.current.active = false;
        setIsDragging(false);
      }}
    >
      <div className="atlas-view-caption">
        <span className="atlas-kicker">CONCEPTUAL NETWORK TOPOLOGY · GRAPH EXPLORER</span>
        <h2>Catchment Tributary Topology</h2>
        <p>5 conceptual monitoring drains → JUNC-A interceptor → OUT-01 outfall.</p>
      </div>

      {/* Interactive Zoom / Fit & Trace Legend */}
      <div className="atlas-topology-hud" role="group" aria-label="Topology explorer controls">
        <span className="atlas-topology-legend">
          <i style={{ background: "#19463F" }} /> Downstream
        </span>
        {traceUpstream && (
          <span className="atlas-topology-legend">
            <i style={{ background: "#AE9470" }} /> Upstream
          </span>
        )}
        <button
          type="button"
          onClick={() => setZoom((z) => Math.min(2.2, Number((z + 0.2).toFixed(2))))}
          aria-label="Zoom in topology graph"
        >
          +
        </button>
        <button
          type="button"
          onClick={() => setZoom((z) => Math.max(0.65, Number((z - 0.2).toFixed(2))))}
          aria-label="Zoom out topology graph"
        >
          −
        </button>
        <button
          type="button"
          onClick={() => {
            setZoom(1);
            setPan({ x: 0, y: 0 });
          }}
        >
          ⟲ Fit
        </button>
      </div>

      <svg
        viewBox={`0 0 ${baseW} ${baseH}`}
        role="group"
        aria-label="Conceptual drainage connectivity"
        style={{
          transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`,
          transformOrigin: "50% 50%",
          transition: isDragging ? "none" : "transform 160ms ease-out",
          cursor: isDragging ? "grabbing" : "grab",
        }}
      >
        <defs>
          <marker
            id="atlas-arrow"
            viewBox="0 0 10 10"
            refX="8"
            refY="5"
            markerWidth="5.5"
            markerHeight="5.5"
            orient="auto"
          >
            <path d="M 0 0 L 10 5 L 0 10 z" fill="#52645E" />
          </marker>
          <marker
            id="atlas-arrow-active"
            viewBox="0 0 10 10"
            refX="8"
            refY="5"
            markerWidth="5.5"
            markerHeight="5.5"
            orient="auto"
          >
            <path d="M 0 0 L 10 5 L 0 10 z" fill="#19463F" />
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
                : `M${a[0]},${a[1]} C${a[0] + 135},${a[1]} ${b[0] - 135},${b[1]} ${b[0] - 28},${b[1]}`;
              const isDown = downRoute.has(l.id);
              const isUp = traceUpstream && upRoute.has(l.id) && upRoute.has(id) && l.id !== selectedId;
              return (
                <g key={l.id + id}>
                  <path
                    d={d}
                    fill="none"
                    stroke={isUp ? "#AE9470" : isDown ? "#19463F" : "#B8CBC3"}
                    strokeWidth={isUp || isDown ? 3.5 : 1.75}
                    markerEnd="url(#atlas-arrow)"
                  />
                  {flow && (
                    <path
                      d={d}
                      fill="none"
                      stroke={isUp ? "#AE9470" : "#19463F"}
                      strokeOpacity={isDown || isUp ? 0.85 : 0.4}
                      strokeWidth={isDown || isUp ? 3 : 2}
                      strokeDasharray="4 22"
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
          const r = risks.get(l.id);
          const color =
            showRisk && l.is_monitored
              ? riskColor(r?.risk_category)
              : "#19463F";
          const hasMissing = Boolean(r?.missing_data_warnings?.length);
          const isSelected = l.id === selectedId;
          const onPath = downRoute.has(l.id) || (traceUpstream && upRoute.has(l.id));
          const typeLabel = l.is_outfall
            ? "OUTFALL"
            : l.is_monitored
              ? "DRAIN STATION"
              : "JUNCTION";

          return (
            <g
              key={l.id}
              role="button"
              tabIndex={0}
              aria-label={`Select ${l.name}`}
              aria-pressed={isSelected}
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
                x={p[0] - (mobile ? 56 : 116)}
                y={p[1] - 28}
                width={mobile ? 112 : 232}
                height={128}
                fill="transparent"
                pointerEvents="all"
              />
              {isSelected && (
                <circle
                  cx={p[0]}
                  cy={p[1]}
                  r="31"
                  fill="none"
                  stroke="#AE9470"
                  strokeWidth="2.5"
                />
              )}
              <circle
                cx={p[0]}
                cy={p[1]}
                r="23"
                fill="#FDFCF9"
                stroke={color}
                strokeWidth={onPath ? 2.8 : 2}
              />
              <text
                x={p[0]}
                y={p[1] + 6}
                textAnchor="middle"
                fill={color}
                fontSize="20"
              >
                {l.is_outfall ? "↧" : l.is_monitored ? "≋" : "◇"}
              </text>

              {/* Node Card Label Container */}
              <rect
                x={p[0] - (mobile ? 58 : 108)}
                y={p[1] + 30}
                width={mobile ? 116 : 216}
                height={labels ? 64 : 46}
                rx="9"
                fill={isSelected ? "#FDFCF9" : "rgba(253, 252, 249, 0.94)"}
                stroke={isSelected ? "#AE9470" : "#D9DFD7"}
                strokeWidth={isSelected ? 1.5 : 1}
              />
              <text
                x={p[0]}
                y={p[1] + 47}
                textAnchor="middle"
                className="atlas-svg-id"
              >
                {l.location_id.replace("MUM-", "")} · {typeLabel}
              </text>
              {labels && (
                <text
                  x={p[0]}
                  y={p[1] + 64}
                  textAnchor="middle"
                  className="atlas-svg-name"
                >
                  {l.name}
                </text>
              )}
              <text
                x={p[0]}
                y={p[1] + (labels ? 82 : 64)}
                textAnchor="middle"
                className="atlas-svg-risk"
                fill={color}
              >
                {l.is_monitored
                  ? `${r?.total_risk_score ?? "—"} · ${r?.risk_category || "Unassessed"}${hasMissing ? " · Incomplete" : ""}`
                  : l.node_type}
              </text>
            </g>
          );
        })}
      </svg>

      <p className="atlas-view-note">
        Illustrative network graph · drag to pan, scroll or use controls to zoom · not a validated hydraulic simulation
      </p>
    </div>
  );
}
