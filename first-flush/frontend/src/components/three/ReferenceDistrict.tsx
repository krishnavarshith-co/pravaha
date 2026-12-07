"use client";

import Image from "next/image";
import { useId } from "react";
import { CATCHMENT_EDGES, CATCHMENT_NODES, getRiskPaletteColor, type ComputedStationRisk } from "@/lib/catchment-twin-data";

// Positions belong to the conceptual illustration, never surveyed coordinates.
const positions: Record<string, [number, number]> = {
  "loc-001": [755, 535], "loc-002": [940, 536], "loc-003": [1100, 614],
  "loc-004": [656, 665], "loc-005": [910, 693], "junc-001": [864, 608], "outfall-001": [955, 788],
};

export function ReferenceDistrict({ risks, selected, onSelect, flow, risk, paused, onExplore, rainfall }: {
  risks: Map<string, ComputedStationRisk>; selected: string | null;
  onSelect: (id: string) => void; flow: boolean; risk: boolean; paused: boolean;
  onExplore: () => void; rainfall: number;
}) {
  const id = useId().replaceAll(":", "");
  return <div className={`reference-district ${paused ? "is-paused" : ""}`} data-weather={rainfall >= 30 ? "rain" : "calm"}>
    <Image src="/assets/reference/coastal-district.webp" alt="Conceptual coastal district with a seafront promenade, contemporary architecture, and drainage outfall" fill sizes="100vw" className="reference-district-image" />
    <svg viewBox="0 0 1672 941" preserveAspectRatio="xMidYMax slice" className="reference-district-network" aria-label="Conceptual drainage network; select a station to inspect its risk factors">
      <defs><filter id={`${id}-glow`}><feGaussianBlur stdDeviation="5" /></filter></defs>
      {flow && CATCHMENT_EDGES.map(edge => {
        const a = positions[edge.fromId], b = positions[edge.toId];
        if (!a || !b) return null;
        const path = `M${a[0]} ${a[1]} Q${(a[0] + b[0]) / 2} ${b[1] + 5} ${b[0]} ${b[1]}`;
        return <g key={edge.id} aria-hidden="true"><path d={path} fill="none" stroke="#9cfff0" strokeWidth="10" opacity=".7" filter={`url(#${id}-glow)`}/><path d={path} fill="none" stroke="#b7fff0" strokeWidth="3"/><path className="reference-flow-motion" d={path} fill="none" stroke="white" strokeWidth="3" strokeDasharray="6 24"/></g>;
      })}
      {CATCHMENT_NODES.map(node => {
        const p = positions[node.id]; if (!p) return null;
        const score = risks.get(node.id);
        const color = risk && score ? getRiskPaletteColor(score.category) : "#278f7b";
        return <g key={node.id} className="reference-station" role="button" tabIndex={0}
          aria-label={`Select ${node.locationId.replace("MUM-", "")}`} aria-pressed={selected === node.id}
          onClick={() => onSelect(node.id)} onKeyDown={event => {if (event.key === "Enter" || event.key === " ") {event.preventDefault();onSelect(node.id);}}}>
          <circle cx={p[0]} cy={p[1]} r="12" fill="#85eedd" opacity=".7" filter={`url(#${id}-glow)`}/>
          <circle cx={p[0]} cy={p[1]} r="5" fill="#e3fff6"/>
          <rect x={p[0]-48} y={p[1]-43} width="96" height="32" rx="16" fill="#fafbf5" stroke={selected === node.id ? "#19463f" : "#c8cbb8"} strokeWidth="2"/>
          <circle cx={p[0]-31} cy={p[1]-27} r="4" fill={color}/>
          <text x={p[0]+5} y={p[1]-23} textAnchor="middle" fill="#193b34" fontSize="13" fontFamily="var(--font-sans)">{node.locationId.replace("MUM-", "")}</text>
        </g>;
      })}
    </svg>
    <button type="button" className="district-live-button" onClick={onExplore}>Orbit in live 3D</button>
    <span className="district-artwork-caption">Conceptual district illustration</span>
  </div>;
}
