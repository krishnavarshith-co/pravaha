"use client";
import { useEffect, useMemo, useState } from "react";
import dynamic from "next/dynamic";
import { api } from "@/lib/api";
import { DEFAULT_LAYERS } from "@/components/atlas/atlas-model";
import type {
  MonitoringLocation,
  RainClockPlan,
  RequestItem,
  RiskAssessment,
} from "@/lib/types";
import { formatTime } from "@/lib/utils";

const CoastalAtlasMap = dynamic(
  () => import("@/components/atlas/AtlasGeographicMap"),
  {
    ssr: false,
    loading: () => <div className="skeleton h-full w-full" />,
  },
);

export function RainClockSpatialPlan({
  plan,
  safetyLockoutActive = false,
}: {
  plan: RainClockPlan | null;
  safetyLockoutActive?: boolean;
}) {
  const [locations, setLocations] = useState<MonitoringLocation[]>([]);
  const [risks, setRisks] = useState<RiskAssessment[]>([]);
  const [requests, setRequests] = useState<RequestItem[]>([]);
  const [selected, setSelected] = useState("");
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let active = true;
    Promise.all([api.getLocations(), api.getLatestRisks(), api.getRequests().catch(() => [])])
      .then(([l, r, reqs]) => {
        if (active) {
          setLocations(l);
          setRisks(r);
          setRequests(reqs);
        }
      })
      .catch(() => {
        if (active) setFailed(true);
      });
    return () => {
      active = false;
    };
  }, []);

  const riskMap = useMemo(
    () => new globalThis.Map(risks.map((r) => [r.location_id, r])),
    [risks],
  );

  const spatialLayers = useMemo(
    () => ({
      ...DEFAULT_LAYERS,
      rainclock: { visible: true, opacity: 1 },
      safety: { visible: safetyLockoutActive, opacity: 1 },
      riskHalos: { visible: false, opacity: 0.25 },
      terrain: { visible: false, opacity: 0.45 },
      buildings: { visible: false, opacity: 0.7 },
    }),
    [safetyLockoutActive],
  );

  if (!plan) return null;
  const tasks = plan.assignments.flatMap((team) => team.tasks);
  const chosen =
    locations.find((l) => l.id === selected) ||
    locations.find((l) => l.id === tasks[0]?.location_db_id);
  const task = tasks.find((t) => t.location_db_id === chosen?.id);
  const deferred = plan.unassigned.find(
    (u) => u.location.location_id === chosen?.location_id,
  );
  const siteRequests = chosen
    ? requests.filter((r) => r.location_id === chosen.id)
    : [];
  const latestSiteReq = siteRequests[0];

  const operationalTag = (() => {
    if (safetyLockoutActive || latestSiteReq?.status === "safety_hold") {
      return {
        label: "SAFETY HOLD",
        cls: "bg-[#B64C49]/15 border-[#B64C49]/35 text-[#B64C49]",
      };
    }
    if (latestSiteReq && ["verified", "closed"].includes(latestSiteReq.status)) {
      return {
        label: "COMPLETED TASK",
        cls: "bg-[#387D69]/15 border-[#387D69]/35 text-[#387D69]",
      };
    }
    if (latestSiteReq && ["approved", "assigned", "in_progress"].includes(latestSiteReq.status)) {
      return {
        label: `APPROVED · ${latestSiteReq.request_number}`,
        cls: "bg-[#19463F]/12 border-[#19463F]/30 text-[#19463F]",
      };
    }
    if (task) {
      return {
        label: `FEASIBLE · ${task.team_id}`,
        cls: "bg-[#19463F]/12 border-[#19463F]/30 text-[#19463F]",
      };
    }
    if (deferred) {
      return {
        label: "DEFERRED",
        cls: "bg-[#C47743]/15 border-[#C47743]/35 text-[#C47743]",
      };
    }
    return null;
  })();

  return (
    <section className="planner-spatial glass-panel">
      <div className="planner-spatial-map">
        <CoastalAtlasMap
          locations={locations}
          risks={riskMap}
          requests={requests}
          rainclockPlan={plan}
          safetyLockoutActive={safetyLockoutActive}
          selectedId={chosen?.id}
          onSelectLocation={(l) => setSelected(l.id)}
          styleId="coastal_atlas"
          layers={spatialLayers}
          compact
        />
        {failed && (
          <p className="absolute inset-x-4 bottom-4 p-3 bg-[#FAF9F6] rounded-lg text-xs text-[#182D29] border border-[#D9DFD7]">
            Geographic context unavailable. The computed schedule remains available above.
          </p>
        )}
        <span className="planning-map-caption">
          Coastal Atlas view · conceptual coordinates · operational plan from API
        </span>
      </div>

      <div className="planner-spatial-detail">
        <p className="eyebrow">Plan / Location context</p>
        <h2>{chosen?.name || "Select an intervention location"}</h2>
        <div className="flex flex-wrap gap-2 my-4">
          {locations
            .filter((l) => l.is_monitored)
            .map((l) => {
              const isFeasible = tasks.some((t) => t.location_db_id === l.id);
              const isHold =
                safetyLockoutActive ||
                requests.some((r) => r.location_id === l.id && r.status === "safety_hold");
              return (
                <button
                  key={l.id}
                  type="button"
                  aria-pressed={chosen?.id === l.id}
                  className="planner-site-chip inline-flex items-center gap-1.5"
                  onClick={() => setSelected(l.id)}
                >
                  <span
                    className="w-1.5 h-1.5 rounded-full"
                    style={{
                      backgroundColor: isHold
                        ? "#B74B49"
                        : isFeasible
                          ? "#19463F"
                          : "#C47743",
                    }}
                    aria-hidden="true"
                  />
                  {l.location_id.replace("MUM-", "")}
                </button>
              );
            })}
        </div>

        <div aria-live="polite">
          {operationalTag && (
            <span
              className={`inline-flex items-center px-2.5 py-0.5 rounded-full border font-mono text-[11px] font-semibold ${operationalTag.cls}`}
            >
              {operationalTag.label}
            </span>
          )}

          {task ? (
            <>
              <p className="text-sm text-ink-secondary mt-3">
                Priority {task.priority_rank} · risk score{" "}
                {task.risk_score ?? "unavailable"}. Fits {task.team_id} window with{" "}
                <strong className="text-ink-primary">
                  {task.buffer_before_rain_min} min
                </strong>{" "}
                remaining before rainfall.
              </p>
              <dl className="passport-facts">
                <div>
                  <dt>Scheduled</dt>
                  <dd>
                    {formatTime(task.start_time)}–{formatTime(task.end_time)}
                  </dd>
                </div>
                <div>
                  <dt>Travel / Inspect / Clean</dt>
                  <dd>
                    {task.travel_min}m / {task.inspection_min}m / {task.cleaning_min}m
                  </dd>
                </div>
              </dl>
            </>
          ) : deferred ? (
            <>
              <p className="text-sm text-ink-secondary mt-3">{deferred.reason}</p>
              <p className="text-sm text-ocean-crystal mt-2">{deferred.alternative}</p>
            </>
          ) : (
            <p className="text-sm text-ink-secondary mt-2">
              Select a monitored location to inspect its feasibility in the current plan.
            </p>
          )}
        </div>

        <p className="preview-disclosure">
          Map selection does not dispatch work. Review the server plan and confirm
          supervisor approval before creating requests.
        </p>
      </div>
    </section>
  );
}
