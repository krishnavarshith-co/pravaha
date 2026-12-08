"use client";

import { useEffect, useState } from "react";
import { GitCompare, ShieldAlert, X } from "lucide-react";
import { api } from "@/lib/api";
import type { MonitoringLocation, RiskAssessment } from "@/lib/types";
import {
  DEFAULT_LAYERS,
  riskColor,
  type CameraSnapshot,
  type MapStyleId,
} from "@/components/atlas/atlas-model";
import AtlasGeographicMap from "@/components/atlas/AtlasGeographicMap";

type PresetKey = "normal" | "forecast" | "unexpected";

const COMPARE_PRESETS: Record<
  PresetKey,
  { label: string; rain: number; dry: number; styleId: MapStyleId; lockout: boolean }
> = {
  normal: {
    label: "Normal Monitoring (4.5 mm/hr · 6 dry days)",
    rain: 4.5,
    dry: 6,
    styleId: "coastal_atlas",
    lockout: false,
  },
  forecast: {
    label: "Forecast Rainfall (26 mm/hr · 12 dry days)",
    rain: 26,
    dry: 12,
    styleId: "risk",
    lockout: false,
  },
  unexpected: {
    label: "Unexpected Squall (34 mm/hr · Safety Hold)",
    rain: 34,
    dry: 12,
    styleId: "risk",
    lockout: true,
  },
};

export default function AtlasCompareView({
  locations,
  selectedId,
  onSelectLocation,
  onClose,
}: {
  locations: MonitoringLocation[];
  selectedId?: string;
  onSelectLocation: (loc: MonitoringLocation) => void;
  onClose: () => void;
}) {
  const [leftKey, setLeftKey] = useState<PresetKey>("normal");
  const [rightKey, setRightKey] = useState<PresetKey>("forecast");
  const [leftRisks, setLeftRisks] = useState<Map<string, RiskAssessment>>(new Map());
  const [rightRisks, setRightRisks] = useState<Map<string, RiskAssessment>>(new Map());
  const [computing, setComputing] = useState(false);
  const [syncedCamera, setSyncedCamera] = useState<CameraSnapshot | null>(null);
  const [driverSide, setDriverSide] = useState<"left" | "right">("left");

  const monitored = locations.filter((l) => l.is_monitored);

  useEffect(() => {
    let active = true;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- Compute side-by-side comparison scores cleanly from backend API.
    setComputing(true);

    const runScenario = async (preset: PresetKey) => {
      const cfg = COMPARE_PRESETS[preset];
      const res = await Promise.allSettled(
        monitored.map((loc) =>
          api.calculateRisk({
            location_id: loc.id,
            rainfall_intensity_mm_hr: cfg.rain,
            antecedent_dry_days: cfg.dry,
            scenario_type: "simulated",
          }),
        ),
      );
      return new Map(
        res
          .filter((r): r is PromiseFulfilledResult<RiskAssessment> => r.status === "fulfilled")
          .map((r) => [r.value.location_id, r.value]),
      );
    };

    Promise.all([runScenario(leftKey), runScenario(rightKey)])
      .then(([lMap, rMap]) => {
        if (!active) return;
        setLeftRisks(lMap);
        setRightRisks(rMap);
      })
      .finally(() => {
        if (active) setComputing(false);
      });

    return () => {
      active = false;
    };
  }, [leftKey, rightKey, monitored.length]); // eslint-disable-line react-hooks/exhaustive-deps

  const leftCfg = COMPARE_PRESETS[leftKey];
  const rightCfg = COMPARE_PRESETS[rightKey];

  return (
    <div className="atlas-compare-shell" aria-label="Scenario comparison mode">
      <div className="atlas-compare-header">
        <div>
          <span className="atlas-kicker">
            <GitCompare size={13} aria-hidden="true" /> SYNCHRONIZED SCENARIO COMPARISON
          </span>
          <p>
            Camera pan/zoom synchronized · Risk deltas computed via backend scoring engine
          </p>
        </div>
        <button type="button" onClick={onClose} className="atlas-compare-close">
          <X size={15} /> Exit Comparison
        </button>
      </div>

      <div className="atlas-compare-panes">
        <div className="atlas-compare-pane">
          <div className="atlas-compare-bar">
            <label>
              <span>Scenario A:</span>
              <select
                aria-label="Scenario A preset"
                value={leftKey}
                onChange={(e) => setLeftKey(e.target.value as PresetKey)}
              >
                {Object.entries(COMPARE_PRESETS).map(([k, cfg]) => (
                  <option key={k} value={k}>
                    {cfg.label}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <div className="atlas-compare-map">
            <AtlasGeographicMap
              locations={locations}
              risks={leftRisks}
              safetyLockoutActive={leftCfg.lockout}
              selectedId={selectedId}
              onSelectLocation={onSelectLocation}
              styleId={leftCfg.styleId}
              layers={{ ...DEFAULT_LAYERS, terrain: { visible: false, opacity: 0 }, buildings: { visible: false, opacity: 0 } }}
              compact
              onCameraChange={(snap) => {
                setDriverSide("left");
                setSyncedCamera(snap);
              }}
              externalCamera={driverSide === "right" ? syncedCamera : null}
            />
          </div>
        </div>

        <div className="atlas-compare-pane">
          <div className="atlas-compare-bar">
            <label>
              <span>Scenario B:</span>
              <select
                aria-label="Scenario B preset"
                value={rightKey}
                onChange={(e) => setRightKey(e.target.value as PresetKey)}
              >
                {Object.entries(COMPARE_PRESETS).map(([k, cfg]) => (
                  <option key={k} value={k}>
                    {cfg.label}
                  </option>
                ))}
              </select>
            </label>
            {rightCfg.lockout && (
              <span className="atlas-safety-pill">
                <ShieldAlert size={12} /> Lockout active
              </span>
            )}
          </div>
          <div className="atlas-compare-map">
            <AtlasGeographicMap
              locations={locations}
              risks={rightRisks}
              safetyLockoutActive={rightCfg.lockout}
              selectedId={selectedId}
              onSelectLocation={onSelectLocation}
              styleId={rightCfg.styleId}
              layers={{ ...DEFAULT_LAYERS, terrain: { visible: false, opacity: 0 }, buildings: { visible: false, opacity: 0 } }}
              compact
              onCameraChange={(snap) => {
                setDriverSide("right");
                setSyncedCamera(snap);
              }}
              externalCamera={driverSide === "left" ? syncedCamera : null}
            />
          </div>
        </div>
      </div>

      <div className="atlas-compare-deltas">
        <strong>
          {computing ? "Recalculating delta scores…" : "Station Risk & Feasibility Delta"}
        </strong>
        <div className="atlas-delta-chips">
          {monitored.map((loc) => {
            const a = leftRisks.get(loc.id);
            const b = rightRisks.get(loc.id);
            const sA = a?.total_risk_score;
            const sB = b?.total_risk_score;
            const delta = sA != null && sB != null ? Number((sB - sA).toFixed(1)) : null;
            return (
              <button
                key={loc.id}
                type="button"
                className={`atlas-delta-chip ${loc.id === selectedId ? "is-selected" : ""}`}
                onClick={() => onSelectLocation(loc)}
              >
                <span>{loc.location_id.replace("MUM-", "")}</span>
                <span>
                  {sA ?? "—"} →{" "}
                  <strong style={{ color: riskColor(b?.risk_category) }}>{sB ?? "—"}</strong>
                </span>
                {delta != null && (
                  <em>
                    {delta > 0 ? `+${delta}` : delta} pts
                  </em>
                )}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
