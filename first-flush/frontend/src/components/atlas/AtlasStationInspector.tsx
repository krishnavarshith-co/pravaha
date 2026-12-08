"use client";

import Image from "next/image";
import Link from "next/link";
import { ArrowRight, GitBranch, ShieldAlert, X } from "lucide-react";
import { resolveUploadUrl } from "@/lib/api";
import type {
  MonitoringLocation,
  Observation,
  RainClockPlan,
  RecoveryRecord,
  RequestItem,
  RiskAssessment,
} from "@/lib/types";
import { formatDateTime } from "@/lib/utils";
import { riskColor } from "@/components/atlas/atlas-model";

export default function AtlasStationInspector({
  selected,
  selectedRisk,
  riskRank,
  monitoredTotal,
  observations,
  requests,
  recoveries,
  rainclockPlan,
  safetyLockoutActive,
  userRole,
  loading,
  warnings,
  onRetry,
  onClose,
  onTraceDownstream,
  onTraceUpstream,
  hasUpstream,
  hasDownstream,
}: {
  selected: MonitoringLocation;
  selectedRisk?: RiskAssessment;
  riskRank?: number | null;
  monitoredTotal: number;
  observations: Observation[];
  requests: RequestItem[];
  recoveries: RecoveryRecord[];
  rainclockPlan: RainClockPlan | null;
  safetyLockoutActive: boolean;
  userRole?: string;
  loading: boolean;
  warnings: string[];
  onRetry: () => void;
  onClose: () => void;
  onTraceDownstream: () => void;
  onTraceUpstream: () => void;
  hasUpstream: boolean;
  hasDownstream: boolean;
}) {
  const siteObs = observations
    .filter((o) => o.location_id === selected.id)
    .sort((a, b) => Date.parse(b.observation_date) - Date.parse(a.observation_date));

  const siteRecoveries = recoveries.filter((r) => r.location_id === selected.id);
  const collectedKg = siteRecoveries.reduce((sum, r) => sum + Number(r.measured_weight_kg || 0), 0);
  const verifiedKg = siteRecoveries
    .filter((r) => r.weight_is_verified && r.verification_status === "verified")
    .reduce((sum, r) => sum + Number(r.measured_weight_kg || 0), 0);

  const activeReqs = requests.filter(
    (r) =>
      r.location_id === selected.id &&
      !["completed", "cancelled", "rejected", "closed"].includes(r.status),
  );
  const heldReqs = activeReqs.filter((r) => r.status === "safety_hold");

  const assignedTask = rainclockPlan?.assignments
    .flatMap((team) => team.tasks)
    .find((t) => t.location_db_id === selected.id);

  const photoObs = siteObs.find((o) => o.before_photo_url || o.after_photo_url);
  const beforeUrl = resolveUploadUrl(photoObs?.before_photo_url);
  const afterUrl = resolveUploadUrl(photoObs?.after_photo_url);

  return (
    <aside className="atlas-details twin-details" aria-label="Environmental station inspector">
      <div className="atlas-panel-title">
        <span className="atlas-kicker">STATION INTELLIGENCE</span>
        <button aria-label="Collapse site details" onClick={onClose}>
          <X size={16} />
        </button>
      </div>

      <p className="atlas-station-id">
        {selected.location_id} / CONCEPTUAL
        {riskRank != null && selected.is_monitored ? ` · PRIORITY #${riskRank} OF ${monitoredTotal}` : ""}
      </p>
      <h2>{selected.name}</h2>
      <p>{selected.description}</p>

      <div
        className="atlas-risk-summary"
        style={{ borderColor: riskColor(selectedRisk?.risk_category) }}
      >
        <strong>
          {selectedRisk?.total_risk_score ?? "—"}
          <small>/100</small>
        </strong>
        <div>
          <span style={{ color: riskColor(selectedRisk?.risk_category) }}>
            {selected.is_monitored
              ? selectedRisk?.risk_category || "Unassessed"
              : selected.node_type}
          </span>
          <small>
            {selectedRisk?.scenario_type || "No risk assessment"}
          </small>
        </div>
      </div>

      <p className="atlas-small">
        Illustrative 5-factor prioritization heuristic — not a calibrated flood probability.
      </p>

      {(safetyLockoutActive || heldReqs.length > 0) && selected.is_monitored && (
        <div className="atlas-inspector-alert" role="status">
          <ShieldAlert size={15} aria-hidden="true" />
          <div>
            <strong>Safety Restriction Active</strong>
            <span>
              {heldReqs.length
                ? `${heldReqs.length} request(s) currently placed in SAFETY HOLD.`
                : "Global unexpected-rainfall lockout restricts in-drain entry."}
            </span>
          </div>
        </div>
      )}

      {assignedTask && (
        <div className="atlas-inspector-rc" role="status">
          <strong>
            RainClock {assignedTask.team_id} · Rank #{assignedTask.priority_rank}
          </strong>
          <span>
            {assignedTask.inspection_min + assignedTask.cleaning_min} min task +{" "}
            {assignedTask.travel_min} min travel ·{" "}
            {assignedTask.buffer_before_rain_min} min buffer before storm
          </span>
        </div>
      )}

      {loading && <p role="status">Loading station telemetry…</p>}
      {warnings.length > 0 && (
        <p className="atlas-warning" role="status">
          {warnings.join(" · ")}{" "}
          <button type="button" onClick={onRetry}>
            Retry data
          </button>
        </p>
      )}

      <div className="atlas-network-trace-bar">
        <button type="button" disabled={!hasUpstream} onClick={onTraceUpstream}>
          <GitBranch size={13} aria-hidden="true" /> Upstream node
        </button>
        <button type="button" disabled={!hasDownstream} onClick={onTraceDownstream}>
          Downstream node <ArrowRight size={13} aria-hidden="true" />
        </button>
      </div>

      <dl className="atlas-facts">
        <div>
          <dt>Latest inspection</dt>
          <dd>
            {siteObs[0]
              ? formatDateTime(siteObs[0].observation_date)
              : loading
                ? "Loading…"
                : "No inspection available"}
          </dd>
        </div>
        <div>
          <dt>Drain condition</dt>
          <dd>
            {siteObs[0]?.drainage_condition?.replaceAll("_", " ") || "Not recorded"}
          </dd>
        </div>
        <div>
          <dt>Land use</dt>
          <dd>{selected.land_use?.replaceAll("_", " ") || "Not recorded"}</dd>
        </div>
        <div>
          <dt>Assessment rainfall</dt>
          <dd>
            {selectedRisk?.rainfall_intensity_mm_hr != null
              ? `${selectedRisk.rainfall_intensity_mm_hr} mm/hr`
              : "Missing"}
          </dd>
        </div>
        <div>
          <dt>Antecedent dry period</dt>
          <dd>
            {selectedRisk?.antecedent_dry_days != null
              ? `${selectedRisk.antecedent_dry_days} days`
              : "Missing"}
          </dd>
        </div>
        <div>
          <dt>Factor completeness</dt>
          <dd>
            {selectedRisk?.factor_contributions
              ? `${Object.values(selectedRisk.factor_contributions).filter((f) => f.status === "available").length} / ${Object.keys(selectedRisk.factor_contributions).length}`
              : "Unavailable"}
          </dd>
        </div>
        <div>
          <dt>Sample collected weight</dt>
          <dd>
            {siteRecoveries.length
              ? `${collectedKg.toFixed(1)} kg`
              : "No logged batch"}
          </dd>
        </div>
        <div>
          <dt>Verified measured recovery</dt>
          <dd>
            {verifiedKg > 0 ? `${verifiedKg.toFixed(1)} kg` : "0.0 kg (unverified)"}
          </dd>
        </div>
        <div>
          <dt>Active intervention tasks</dt>
          <dd>
            {activeReqs.length} open
            {heldReqs.length > 0 ? ` (${heldReqs.length} safety hold)` : ""}
          </dd>
        </div>
      </dl>

      {selectedRisk?.factor_contributions && (
        <section>
          <h3>Explainable risk factors</h3>
          {Object.entries(selectedRisk.factor_contributions).map(([name, f]) => (
            <div className="atlas-factor" key={name}>
              <div>
                <span>
                  {name.replaceAll("_", " ")} ({Math.round((f.adjusted_weight ?? f.weight) * 100)}%)
                </span>
                <strong>
                  {f.status === "missing" ? "Missing" : `${f.contribution ?? "—"} pts`}
                </strong>
              </div>
              <meter
                min={0}
                max={30}
                value={f.contribution ?? 0}
                aria-label={name.replaceAll("_", " ")}
              />
            </div>
          ))}
        </section>
      )}

      {(beforeUrl || afterUrl) && (
        <section className="atlas-evidence-thumbs">
          <h3>Before &amp; After Evidence</h3>
          <div className="atlas-thumb-grid">
            {beforeUrl && (
              <figure>
                <Image
                  src={beforeUrl}
                  alt={`Before cleanup at ${selected.name}`}
                  width={180}
                  height={110}
                  unoptimized
                />
                <figcaption>Before sweep</figcaption>
              </figure>
            )}
            {afterUrl && (
              <figure>
                <Image
                  src={afterUrl}
                  alt={`After cleanup at ${selected.name}`}
                  width={180}
                  height={110}
                  unoptimized
                />
                <figcaption>After sweep</figcaption>
              </figure>
            )}
          </div>
          {photoObs?.before_photo_url?.startsWith("/assets/demo/") && (
            <p className="atlas-small">
              Demonstration evidence — not actual project field photography.
            </p>
          )}
        </section>
      )}

      {selectedRisk?.missing_data_warnings?.map((w) => (
        <p className="atlas-warning" key={w}>
          {w}
        </p>
      ))}

      {siteObs.length > 0 && (
        <details>
          <summary>Recent inspection history ({siteObs.length})</summary>
          {siteObs.slice(0, 8).map((o) => (
            <p className="atlas-history" key={o.id}>
              {formatDateTime(o.observation_date)}
              <span>
                {o.drainage_condition?.replaceAll("_", " ") || "Condition not recorded"}
              </span>
            </p>
          ))}
        </details>
      )}

      <div className="atlas-station-actions">
        {userRole !== "analyst" && (
          <Link
            href={`/daily-monitoring?station=${encodeURIComponent(selected.location_id)}`}
          >
            Open Daily Monitoring <ArrowRight size={14} aria-hidden="true" />
          </Link>
        )}
        <Link href="/forecast-intelligence">
          View forecast intelligence <ArrowRight size={14} aria-hidden="true" />
        </Link>
        <Link href="/rainclock">
          Open RainClock <ArrowRight size={14} aria-hidden="true" />
        </Link>
        <Link href="/requests">
          View Intervention Requests <ArrowRight size={14} aria-hidden="true" />
        </Link>
        <Link href="/recovery">
          View Recovery Records <ArrowRight size={14} aria-hidden="true" />
        </Link>
      </div>

      <p className="atlas-small">
        Only verified scale receipts count as verified recovery; never treated as ocean-plastic prevention proof.
      </p>
    </aside>
  );
}
