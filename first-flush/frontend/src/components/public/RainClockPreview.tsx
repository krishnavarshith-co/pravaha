"use client";
import { useMemo, useState, useId } from "react";
import Link from "next/link";
import {
  CATCHMENT_NODES,
  CATCHMENT_EDGES,
  calculateCatchmentRisk,
} from "@/lib/catchment-twin-data";
import { Clock, ShieldCheck, Droplet, CalendarDays, ArrowRight } from "lucide-react";

export function RainClockPreview() {
  const [minutes, setMinutes] = useState(210),
    [selected, setSelected] = useState("loc-004");
  const id = useId();
  const ranked = useMemo(
    () =>
      CATCHMENT_NODES.filter((n) => n.isMonitored)
        .map((n) => ({
          node: n,
          risk: calculateCatchmentRisk(n, 24, 12, "forecast"),
        }))
        .sort((a, b) => b.risk.totalScore - a.risk.totalScore),
    [],
  );
  const capacity = Math.min(5, 2 * Math.floor(Math.max(0, minutes - 15) / 100)),
    focus = ranked.find((n) => n.node.id === selected),
    rank = ranked.findIndex((n) => n.node.id === selected);
  const position = (id: string) => {
    const points: Record<string, {x:number;y:number}> = {
      "loc-001":{x:155,y:85}, "loc-002":{x:260,y:35}, "loc-003":{x:420,y:55},
      "junc-001":{x:300,y:105}, "loc-004":{x:200,y:170}, "loc-005":{x:368,y:140}, "outfall-001":{x:480,y:178},
    };
    return points[id];
  };
  return (
    <div className="rainclock-preview">
      <header>
        <p className="eyebrow"><Droplet size={35} aria-hidden="true"/>RainClock / Scenario Lab</p>
        <span className="scenario-tag">ILLUSTRATIVE CAPACITY MODEL</span>
      </header>
      <div className="preview-planning-grid">
        <div className="preview-window">
          <p>Time changes what is possible.</p>
          <div className="preview-clock" aria-live="polite">
            {String(Math.floor(minutes / 60)).padStart(2, "0")}
            <span>:</span>
            {String(minutes % 60).padStart(2, "0")}
          </div>
          <p className="font-mono text-xs">
            HOURS / MINUTES BEFORE SIMULATED RAIN
          </p>
          <label htmlFor={id} className="block mt-7 mb-2 text-sm">
            Explore the arrival window
          </label>
          <input
            id={id}
            aria-label="Public scenario arrival window"
            type="range"
            min={30}
            max={360}
            step={15}
            value={minutes}
            onChange={(e) => setMinutes(Number(e.target.value))}
          />
          <div className="preview-window-facts">
            <span>
              <b>{capacity}</b> feasible sites
            </span>
            <span>
              <b>{5 - capacity}</b> deferred
            </span>
            <span>
              <ShieldCheck size={15} />
              15m safety buffer
            </span>
          </div>
          <p className="preview-disclosure">
            Two crews · 20m travel + 25m inspection + 55m cleaning per site.
            Simplified local capacity model with illustrative risk ordering; it
            does not run the server planner or authorize dispatch.
          </p>
        </div>
        <div className="planning-network">
          <p className="eyebrow">Select a location</p>
          <svg
            viewBox="0 0 600 265"
            aria-label="Conceptual catchment planning schematic"
          >
            <defs>
              <linearGradient id={`${id}-sea`} x1="0" y1="0" x2="0" y2="1">
                <stop stopColor="#f2e8c9"/><stop offset=".16" stopColor="#87b9a6"/><stop offset=".40" stopColor="#205e53"/><stop offset=".68" stopColor="#91b9a8"/><stop offset="1" stopColor="#f7f3ed"/>
              </linearGradient>
              <radialGradient id={`${id}-node`} cx=".3" cy=".2" r=".8"><stop stopColor="#719e90"/><stop offset=".4" stopColor="#2b5850"/><stop offset="1" stopColor="#102e2a"/></radialGradient>
            </defs>
            <path
              d="M0 219C75 125 125 153 218 202S345 251 436 220S540 193 600 229V265H0Z"
              fill={`url(#${id}-sea)`}
            />
            <path d="M0 245C110 151 151 223 272 231S432 182 600 248" fill="none" stroke="#f9fff4" strokeWidth="2" opacity=".65"/>
            {CATCHMENT_EDGES.map((e) => {
              const a = position(e.fromId),
                b = position(e.toId);
              return (
                <path
                  key={e.id}
                  d={`M${a.x} ${a.y} Q${a.x} ${b.y} ${b.x} ${b.y}`}
                  fill="none"
                  stroke={
                    e.fromId === selected || e.toId === selected
                      ? "#83c8b8"
                      : "#334653"
                  }
                  strokeWidth="2"
                />
              );
            })}
            {CATCHMENT_NODES.map((n) => {
              const p = position(n.id),
                index = ranked.findIndex((r) => r.node.id === n.id),
                feasible = index >= 0 && index < capacity;
              return (
                <g
                  key={n.id}
                  role="button"
                  tabIndex={0}
                  aria-label={`Preview ${n.name}`}
                  onClick={() => setSelected(n.id)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      setSelected(n.id);
                    }
                  }}
                  className="planning-node"
                >
                  <circle
                    cx={p.x}
                    cy={p.y}
                    r={selected === n.id ? 11 : 7}
                    fill={feasible ? "#8bd1bc" : `url(#${id}-node)`}
                    stroke={selected === n.id ? "#f5f3ed" : "#b1bdc4"}
                  />
                  <text x={p.x} y={p.y - 18} textAnchor="middle">
                    {n.locationId.replace("MUM-", "")}
                  </text>
                </g>
              );
            })}
          </svg>
          <p className="text-xs text-ink-secondary">
            Conceptual network · not surveyed geography
          </p>
          <div className="planning-selection" aria-live="polite">
            <strong>
              {focus?.node.name || "Supporting drainage infrastructure"}
            </strong>
            <p>
              {focus
                ? rank < capacity
                  ? `Illustrative priority ${rank + 1}. A complete 100-minute task fits before the safety buffer.`
                  : "Deferred: no complete task fits on either crew within this window. Review post-rain inspection."
                : "The junction and outfall provide network context; they are not additional monitored sites."}
            </p>
          </div>
        </div>
      </div>
      <div className="preview-schedule-title"><CalendarDays size={20}/><em>Intervention Schedule</em></div>
      <div className="preview-timeline-ticks"><span>Now</span><span>+30m</span><span>+1h</span><span>+1h 30m</span><span>+2h</span><span>+2h 30m</span><span>+3h</span><span>+3h 30m</span></div>
      <div className="preview-team-lanes">
        {[0, 1].map((team) => (
          <div key={team}>
            <span>Team {team === 0 ? "A" : "B"}</span>
            <div className="preview-track">
              {ranked
                .slice(0, capacity)
                .filter((_, i) => i % 2 === team)
                .map((r, i) => (
                  <button
                    key={r.node.id}
                    aria-label={`Inspect preview assignment ${r.node.locationId}`}
                    onClick={() => setSelected(r.node.id)}
                    style={{
                      left: `${((i * 100 + 20) / minutes) * 100}%`,
                      width: `${(80 / minutes) * 100}%`,
                    }}
                  >
                    {r.node.locationId.replace("MUM-", "")}
                  </button>
                ))}
              <i style={{ width: `${(15 / minutes) * 100}%` }} />
            </div>
          </div>
        ))}
      </div>
      <footer>
        <span>
          <Clock size={14} />
          Planning preview · no live weather or recovery claims
        </span>
        <Link href="/rainclock" prefetch={false} className="btn-primary">
          Open the operational planner <ArrowRight size={17}/>
        </Link>
      </footer>
    </div>
  );
}
