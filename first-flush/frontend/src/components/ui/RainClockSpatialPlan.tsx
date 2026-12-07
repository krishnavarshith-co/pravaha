"use client";
import { useEffect, useMemo, useState } from "react";
import dynamic from "next/dynamic";
import { api } from "@/lib/api";
import type {
  MonitoringLocation,
  RiskAssessment,
  RainClockPlan,
} from "@/lib/types";
import { formatTime } from "@/lib/utils";
const Map = dynamic(() => import("@/components/maps/DigitalTwinMap"), {
  ssr: false,
  loading: () => <div className="skeleton h-full" />,
});
export function RainClockSpatialPlan({ plan }: { plan: RainClockPlan | null }) {
  const [locations, setLocations] = useState<MonitoringLocation[]>([]),
    [risks, setRisks] = useState<RiskAssessment[]>([]),
    [selected, setSelected] = useState(""),
    [failed, setFailed] = useState(false);
  useEffect(() => {
    let active = true;
    Promise.all([api.getLocations(), api.getLatestRisks()])
      .then(([l, r]) => {
        if (active) {
          setLocations(l);
          setRisks(r);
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
  if (!plan) return null;
  const tasks = plan.assignments.flatMap((team) => team.tasks),
    chosen =
      locations.find((l) => l.id === selected) ||
      locations.find((l) => l.id === tasks[0]?.location_db_id),
    task = tasks.find((t) => t.location_db_id === chosen?.id),
    deferred = plan.unassigned.find(
      (u) => u.location.location_id === chosen?.location_id,
    );
  return (
    <section className="planner-spatial glass-panel">
      <div className="planner-spatial-map">
        <Map
          locations={locations}
          risks={riskMap}
          selectedId={chosen?.id}
          onSelectLocation={(l) => setSelected(l.id)}
          basemap="dark"
          showNetwork
          showLabels
        />
        {failed && (
          <p className="absolute inset-x-4 bottom-4 p-3 bg-atlantic-black rounded text-sm text-ink-primary border border-arctic-silver/15">
            Geographic context unavailable. The computed schedule remains
            available above.
          </p>
        )}
        <span className="planning-map-caption">
          Illustrative coordinates · operational plan from API
        </span>
      </div>
      <div className="planner-spatial-detail">
        <p className="eyebrow">Plan / Location context</p>
        <h2>{chosen?.name || "Select an intervention location"}</h2>
        <div className="flex flex-wrap gap-2 my-4">
          {locations
            .filter((l) => l.is_monitored)
            .map((l) => (
              <button
                key={l.id}
                aria-pressed={chosen?.id === l.id}
                className="planner-site-chip"
                onClick={() => setSelected(l.id)}
              >
                {l.location_id.replace("MUM-", "")}
              </button>
            ))}
        </div>
        <div aria-live="polite">
          {task ? (
            <>
              <span className="scenario-tag">FEASIBLE · {task.team_id}</span>
              <p className="text-sm text-ink-secondary mt-4">
                Priority {task.priority_rank} · risk score{" "}
                {task.risk_score ?? "unavailable"}. This location fits the
                selected crew’s schedule with {task.buffer_before_rain_min}{" "}
                minutes remaining before rainfall.
              </p>
              <dl className="passport-facts">
                <div>
                  <dt>Scheduled</dt>
                  <dd>
                    {formatTime(task.start_time)}–{formatTime(task.end_time)}
                  </dd>
                </div>
                <div>
                  <dt>Travel / work</dt>
                  <dd>
                    {task.travel_min}m /{" "}
                    {task.inspection_min + task.cleaning_min}m
                  </dd>
                </div>
              </dl>
            </>
          ) : deferred ? (
            <>
              <span className="scenario-tag">DEFERRED</span>
              <p className="text-sm text-ink-secondary mt-4">
                {deferred.reason}
              </p>
              <p className="text-sm text-ocean-crystal mt-3">
                {deferred.alternative}
              </p>
            </>
          ) : (
            <p className="text-sm text-ink-secondary">
              Select a monitored location to inspect its feasibility in the
              current plan.
            </p>
          )}
        </div>
        <p className="preview-disclosure">
          Map selection does not dispatch work. Review the server plan and
          confirm supervisor approval before creating requests.
        </p>
      </div>
    </section>
  );
}
