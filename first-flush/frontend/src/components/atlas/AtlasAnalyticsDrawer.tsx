"use client";

import Link from "next/link";
import { ArrowRight, BarChart3, Clock, Recycle, ShieldAlert, X } from "lucide-react";
import type {
  ForecastPoint,
  MonitoringLocation,
  Observation,
  RainClockPlan,
  RecoveryRecord,
  RequestItem,
  RiskAssessment,
} from "@/lib/types";
import { formatDateTime } from "@/lib/utils";
import { riskColor } from "@/components/atlas/atlas-model";

export default function AtlasAnalyticsDrawer({
  locations,
  risks,
  forecast,
  observations,
  requests,
  recoveries,
  rainclockPlan,
  selectedId,
  timelineIndex,
  onSelectLocation,
  onClose,
}: {
  locations: MonitoringLocation[];
  risks: Map<string, RiskAssessment>;
  forecast: ForecastPoint[];
  observations: Observation[];
  requests: RequestItem[];
  recoveries: RecoveryRecord[];
  rainclockPlan: RainClockPlan | null;
  selectedId?: string;
  timelineIndex: number;
  onSelectLocation: (loc: MonitoringLocation) => void;
  onClose: () => void;
}) {
  const monitored = locations
    .filter((l) => l.is_monitored)
    .map((loc) => ({
      loc,
      risk: risks.get(loc.id),
      score: risks.get(loc.id)?.total_risk_score ?? 0,
    }))
    .sort((a, b) => b.score - a.score);

  const forecastSample = forecast.slice(0, 24);
  const maxMm = Math.max(
    1,
    ...forecastSample.map((f) => Number(f.precipitation_mm || 0)),
  );

  const activeCount = requests.filter((r) =>
    ["submitted", "under_review", "approved", "assigned", "in_progress"].includes(r.status),
  ).length;
  const heldCount = requests.filter((r) => r.status === "safety_hold").length;
  const closedCount = requests.filter((r) =>
    ["completed", "verified", "closed"].includes(r.status),
  ).length;

  const collectedKg = recoveries.reduce(
    (s, r) => s + Number(r.measured_weight_kg || 0),
    0,
  );
  const verifiedKg = recoveries
    .filter((r) => r.weight_is_verified && r.verification_status === "verified")
    .reduce((s, r) => s + Number(r.measured_weight_kg || 0), 0);
  const partnerAcceptedCount = recoveries.filter((r) => r.partner_accepted).length;

  const feasibleTasks = rainclockPlan?.assignments.flatMap((t) => t.tasks) || [];
  const deferredCount = rainclockPlan?.unassigned?.length ?? 0;

  const selectedObs = (selectedId
    ? observations.filter((o) => o.location_id === selectedId)
    : observations
  )
    .slice()
    .sort((a, b) => Date.parse(b.observation_date) - Date.parse(a.observation_date))
    .slice(0, 4);

  const locById = new Map(locations.map((l) => [l.id, l]));

  return (
    <section
      className="atlas-analytics-drawer"
      aria-label="Compact Map Analytical Workspace"
    >
      <div className="atlas-panel-title">
        <span className="atlas-kicker">
          <BarChart3 size={13} aria-hidden="true" /> MAP ANALYTICS WORKSPACE
        </span>
        <button aria-label="Close analytics workspace" onClick={onClose}>
          <X size={16} />
        </button>
      </div>

      <div className="atlas-analytics-grid">
        {/* 1. Station Risk Ranking */}
        <article className="atlas-analytics-card">
          <h3>Risk Distribution by Station</h3>
          <div className="atlas-bars">
            {monitored.map(({ loc, risk, score }, idx) => (
              <button
                key={loc.id}
                type="button"
                className={`atlas-bar-row ${loc.id === selectedId ? "is-selected" : ""}`}
                onClick={() => onSelectLocation(loc)}
              >
                <span className="atlas-bar-label">
                  #{idx + 1} {loc.location_id.replace("MUM-", "")}
                </span>
                <span className="atlas-bar-track">
                  <span
                    className="atlas-bar-fill"
                    style={{
                      width: `${Math.min(100, Math.max(4, score))}%`,
                      background: riskColor(risk?.risk_category),
                    }}
                  />
                </span>
                <strong className="atlas-mono-value">{risk?.total_risk_score ?? "—"}</strong>
              </button>
            ))}
          </div>
        </article>

        {/* 2. Forecast Intensity Series */}
        <article className="atlas-analytics-card">
          <h3>Rainfall Intensity Profile (24h)</h3>
          <div className="atlas-rain-bars" role="img" aria-label="24-hour forecast rainfall bars">
            {forecastSample.map((pt, i) => {
              const mm = Number(pt.precipitation_mm || 0);
              const pct = Math.max(6, Math.round((mm / maxMm) * 100));
              return (
                <span
                  key={pt.id || i}
                  title={`${formatDateTime(pt.forecast_time)}: ${mm.toFixed(1)} mm/hr`}
                  className={`atlas-rain-col ${i === timelineIndex ? "is-active" : ""}`}
                  style={{ height: `${pct}%` }}
                />
              );
            })}
          </div>
          <p className="atlas-small">
            Peak {maxMm.toFixed(1)} mm/hr · Highlighted bar tracks active timeline cursor
          </p>
        </article>

        {/* 3. RainClock Feasibility */}
        <article className="atlas-analytics-card">
          <h3>
            <Clock size={13} aria-hidden="true" /> RainClock Intervention Feasibility
          </h3>
          {rainclockPlan ? (
            <div className="atlas-kv-list">
              <div>
                <span>Total / Usable Window</span>
                <strong>
                  {rainclockPlan.total_available_minutes} / {rainclockPlan.usable_window_minutes} min
                </strong>
              </div>
              <div>
                <span>Safety Buffer · Teams</span>
                <strong>
                  {rainclockPlan.safety_buffer_minutes} min · {rainclockPlan.assignments.length} teams
                </strong>
              </div>
              <div>
                <span>Feasible vs Deferred</span>
                <strong>
                  {feasibleTasks.length} assigned · {deferredCount} deferred
                </strong>
              </div>
              <div>
                <span>Human Approval Gate</span>
                <strong>{rainclockPlan.requires_human_approval ? "Required" : "Optional"}</strong>
              </div>
            </div>
          ) : (
            <p className="atlas-small">RainClock plan unavailable in current state.</p>
          )}
          <Link className="atlas-inline-link" href="/rainclock">
            Open RainClock planner <ArrowRight size={12} />
          </Link>
        </article>

        {/* 4. Requests & Safety Hold */}
        <article className="atlas-analytics-card">
          <h3>
            <ShieldAlert size={13} aria-hidden="true" /> Workflow Requests Status
          </h3>
          <div className="atlas-kv-list">
            <div>
              <span>Active Interventions</span>
              <strong>{activeCount}</strong>
            </div>
            <div>
              <span>Safety Hold</span>
              <strong style={{ color: heldCount > 0 ? "#B74B49" : undefined }}>
                {heldCount}
              </strong>
            </div>
            <div>
              <span>Verified / Closed</span>
              <strong>{closedCount}</strong>
            </div>
          </div>
          <Link className="atlas-inline-link" href="/requests">
            Inspect intervention requests <ArrowRight size={12} />
          </Link>
        </article>

        {/* 5. Recovery Evidence Summary */}
        <article className="atlas-analytics-card">
          <h3>
            <Recycle size={13} aria-hidden="true" /> Sample vs Verified Recovery
          </h3>
          <div className="atlas-kv-list">
            <div>
              <span>Sample Collected Mass</span>
              <strong>{collectedKg.toFixed(2)} kg</strong>
            </div>
            <div>
              <span>Verified Evidence Mass</span>
              <strong>{verifiedKg.toFixed(2)} kg</strong>
            </div>
            <div>
              <span>Partner Handed Off</span>
              <strong>{partnerAcceptedCount} / {recoveries.length}</strong>
            </div>
          </div>
          <Link className="atlas-inline-link" href="/recovery">
            Open Recovery Ledger <ArrowRight size={12} />
          </Link>
        </article>

        {/* 6. Latest Observations */}
        <article className="atlas-analytics-card">
          <h3>{selectedId ? "Selected Station Observations" : "Recent Observations"}</h3>
          {selectedObs.length ? (
            <div className="atlas-obs-mini">
              {selectedObs.map((obs) => (
                <div key={obs.id}>
                  <span>{locById.get(obs.location_id)?.location_id || obs.location_id}</span>
                  <strong>{obs.drainage_condition?.replaceAll("_", " ") || obs.status}</strong>
                  <small>{obs.measured_weight_kg != null ? `${obs.measured_weight_kg} kg` : "—"}</small>
                </div>
              ))}
            </div>
          ) : (
            <p className="atlas-small">No observations recorded for this station.</p>
          )}
        </article>
      </div>
    </section>
  );
}
