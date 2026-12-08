"use client";

import {
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  CloudRain,
  Pause,
  Play,
  RotateCcw,
} from "lucide-react";
import type { ForecastPoint } from "@/lib/types";
import { formatDateTime } from "@/lib/utils";

export default function AtlasTimelineBar({
  forecast,
  activeIndex,
  onSelectIndex,
  playing,
  onTogglePlay,
  onReset,
  horizonHours,
  onHorizonChange,
  speed,
  onSpeedChange,
  collapsed,
  onToggleCollapse,
}: {
  forecast: ForecastPoint[];
  activeIndex: number;
  onSelectIndex: (idx: number) => void;
  playing: boolean;
  onTogglePlay: () => void;
  onReset: () => void;
  horizonHours: 12 | 24 | 48;
  onHorizonChange: (h: 12 | 24 | 48) => void;
  speed: 1 | 2;
  onSpeedChange: (s: 1 | 2) => void;
  collapsed: boolean;
  onToggleCollapse: () => void;
}) {
  const windowed = forecast.slice(0, Math.max(1, Math.min(forecast.length, horizonHours)));
  const safeIdx = Math.max(0, Math.min(windowed.length - 1, activeIndex));
  const current = windowed[safeIdx];
  const mm = current?.precipitation_mm;

  if (!windowed.length) return null;

  return (
    <section
      className={`atlas-timeline ${collapsed ? "is-collapsed" : ""}`}
      aria-label="Rainfall intelligence timeline"
    >
      <div className="atlas-timeline-header">
        <div className="atlas-timeline-title">
          <CloudRain size={15} aria-hidden="true" />
          <strong>Rainfall Intelligence Timeline</strong>
          <span className="atlas-provenance-tag">
            {current?.data_kind === "observed" ? "Observed Hour" : "Forecast Series · Not Weather Radar"}
          </span>
        </div>

        <div className="atlas-timeline-readout">
          <span className="atlas-mono-value">
            {current ? formatDateTime(current.forecast_time) : "—"}
          </span>
          <strong className="atlas-timeline-mm">
            {mm != null ? `${mm.toFixed(1)} mm/hr` : "Rainfall value missing"}
          </strong>
        </div>

        <button
          type="button"
          className="atlas-timeline-collapse"
          aria-expanded={!collapsed}
          aria-label={collapsed ? "Expand rainfall timeline" : "Collapse rainfall timeline"}
          onClick={onToggleCollapse}
        >
          {collapsed ? <ChevronUp size={15} /> : <ChevronDown size={15} />}
        </button>
      </div>

      {!collapsed && (
        <div className="atlas-timeline-body">
          <div className="atlas-timeline-controls" role="group" aria-label="Timeline playback controls">
            <button
              type="button"
              aria-label="Previous forecast hour"
              disabled={safeIdx <= 0}
              onClick={() => onSelectIndex(Math.max(0, safeIdx - 1))}
            >
              <ChevronLeft size={15} />
            </button>
            <button
              type="button"
              aria-label={playing ? "Pause rainfall playback" : "Play rainfall playback"}
              onClick={onTogglePlay}
            >
              {playing ? <Pause size={15} /> : <Play size={15} />}
            </button>
            <button
              type="button"
              aria-label="Next forecast hour"
              disabled={safeIdx >= windowed.length - 1}
              onClick={() => onSelectIndex(Math.min(windowed.length - 1, safeIdx + 1))}
            >
              <ChevronRight size={15} />
            </button>
            <button type="button" aria-label="Reset timeline" onClick={onReset}>
              <RotateCcw size={14} />
            </button>
          </div>

          <div className="atlas-timeline-scrubber">
            <input
              type="range"
              aria-label="Select forecast hour"
              min={0}
              max={Math.max(0, windowed.length - 1)}
              step={1}
              value={safeIdx}
              style={
                {
                  "--control-value": String(safeIdx),
                  "--attr-min": "0",
                  "--attr-max": String(Math.max(1, windowed.length - 1)),
                } as React.CSSProperties
              }
              onChange={(e) => onSelectIndex(Number(e.target.value))}
            />
          </div>

          <div className="atlas-timeline-meta">
            <div className="atlas-speed-pills" role="group" aria-label="Timeline horizon">
              {([12, 24, 48] as const).map((h) => (
                <button
                  key={h}
                  type="button"
                  aria-pressed={horizonHours === h}
                  onClick={() => onHorizonChange(h)}
                >
                  {h}h
                </button>
              ))}
            </div>
            <div className="atlas-speed-pills" role="group" aria-label="Timeline speed">
              {([1, 2] as const).map((s) => (
                <button
                  key={s}
                  type="button"
                  aria-pressed={speed === s}
                  onClick={() => onSpeedChange(s)}
                >
                  {s}×
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
