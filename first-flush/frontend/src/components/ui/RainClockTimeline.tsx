"use client";
import { useState } from "react";
import type { RainClockPlan, RainClockTask } from "@/lib/types";
import { formatTime } from "@/lib/utils";
import { Clock, ShieldCheck } from "lucide-react";

export function RainClockTimeline({
  plan,
  pending,
}: {
  plan: RainClockPlan | null;
  pending: boolean;
}) {
  const [selectedTask, setSelectedTask] = useState<RainClockTask | null>(null);
  if (!plan) return null;

  const activeTask =
    selectedTask &&
    plan.assignments
      .flatMap((t) => t.tasks)
      .find(
        (t) =>
          t.location_id === selectedTask.location_id &&
          t.team_id === selectedTask.team_id,
      );
  const total = Math.max(1, plan.total_available_minutes);
  const start = new Date(plan.computed_at).getTime();
  const hours = Math.floor(total / 60);
  const minutes = Math.floor(total % 60);

  return (
    <div className="rainclock-overview" aria-busy={pending}>
      <section className="rain-window glass-panel-elevated">
        <div className="rain-window-label">
          <Clock size={18} />
          <span>Pre-rain planning window</span>
          <span className="scenario-tag">SIMULATED</span>
        </div>
        <div className="rain-window-value">
          <div>
            <strong>
              {String(hours).padStart(2, "0")}
              <i>:</i>
              {String(minutes).padStart(2, "0")}
            </strong>
            <span>
              HOURS <b /> MINUTES
            </span>
          </div>
          <div className="rain-window-note">
            <span>Usable intervention window</span>
            <strong>{plan.usable_window_minutes} min</strong>
            <p>
              {plan.safety_buffer_minutes} min safety buffer · Arrival {total}m
            </p>
          </div>
        </div>
        <p className="rain-window-caption">
          {pending
            ? "Updating the plan…"
            : "Scenario lead time at calculation · not a live weather countdown"}
        </p>
      </section>

      <section className="rain-timeline glass-panel">
        <div className="panel-title">
          <h2>Pre-rain team schedule</h2>
          <span className="text-xs text-sea-glass">
            <ShieldCheck size={14} className="inline mr-1" />{" "}
            {plan.assignments.reduce((n, t) => n + t.tasks.length, 0)} feasible tasks
          </span>
        </div>
        <div className="timeline-scale">
          <span>Team / site</span>
          <div>
            {[0, 0.25, 0.5, 0.75, 1].map((n) => (
              <span key={n}>
                {Math.round(n * total)}m{n === 1 ? " Rain" : ""}
              </span>
            ))}
          </div>
        </div>

        {plan.assignments.flatMap((team) =>
          team.tasks.map((task) => {
            const left = Math.max(
              0,
              ((new Date(task.start_time).getTime() - start) / 60000 / total) * 100,
            );
            const width = Math.max(
              1.5,
              ((new Date(task.end_time).getTime() -
                new Date(task.start_time).getTime()) /
                60000 /
                total) *
                100,
            );
            const taskTotal = Math.max(
              1,
              task.travel_min + task.inspection_min + task.cleaning_min,
            );
            const travelPct = (task.travel_min / taskTotal) * 100;
            const inspectPct = (task.inspection_min / taskTotal) * 100;
            const cleanPct = (task.cleaning_min / taskTotal) * 100;

            return (
              <div
                className="timeline-row"
                key={`${team.team_id}-${task.location_id}`}
              >
                <div>
                  <strong>{task.location_id}</strong>
                  <span>
                    {team.team_id} · {task.buffer_before_rain_min}m left
                  </span>
                </div>
                <div className="timeline-track">
                  <button
                    type="button"
                    aria-label={`Inspect ${task.location_name} assignment for ${team.team_id}`}
                    onClick={() => setSelectedTask(task)}
                    className="timeline-task flex overflow-hidden p-0 border-0"
                    style={{
                      left: `${Math.min(100, left)}%`,
                      width: `${Math.max(0, Math.min(width, 100 - left))}%`,
                    }}
                    title={`${task.location_name}: ${task.travel_min}m travel · ${task.inspection_min}m inspect · ${task.cleaning_min}m clean · ${task.buffer_before_rain_min}m before storm`}
                  >
                    <span
                      style={{
                        width: `${travelPct}%`,
                        backgroundColor: "#AE9470",
                      }}
                      className="h-full block"
                    />
                    <span
                      style={{
                        width: `${inspectPct}%`,
                        backgroundColor: "#639698",
                      }}
                      className="h-full block"
                    />
                    <span
                      style={{
                        width: `${cleanPct}%`,
                        backgroundColor: "#19463F",
                      }}
                      className="h-full block"
                    />
                    <span className="sr-only">
                      {task.location_name}: {formatTime(task.start_time)} to{" "}
                      {formatTime(task.end_time)}
                    </span>
                  </button>
                  <span
                    className="timeline-buffer"
                    style={{
                      width: `${Math.min(100, (plan.safety_buffer_minutes / total) * 100)}%`,
                    }}
                  />
                </div>
              </div>
            );
          }),
        )}

        {plan.assignments.length === 0 && (
          <p className="text-sm text-muted-silver py-5">
            No safe pre-rain assignments for this scenario.
          </p>
        )}

        {activeTask && (
          <div className="timeline-task-detail" aria-live="polite">
            <div className="flex items-center justify-between gap-3">
              <strong>
                {activeTask.location_name} · {activeTask.team_id}
              </strong>
              <button
                aria-label="Close assignment details"
                onClick={() => setSelectedTask(null)}
              >
                Close
              </button>
            </div>
            <p>
              {formatTime(activeTask.start_time)} – {formatTime(activeTask.end_time)} ·{" "}
              <strong>{activeTask.buffer_before_rain_min} min remaining</strong> before storm arrival
            </p>
            <p>
              Travel {activeTask.travel_min} min · Inspection {activeTask.inspection_min} min · Cleaning {activeTask.cleaning_min} min
            </p>
          </div>
        )}

        <div className="timeline-key">
          <span>
            <i style={{ backgroundColor: "#AE9470" }} /> Travel
          </span>
          <span>
            <i style={{ backgroundColor: "#639698" }} /> Inspection
          </span>
          <span>
            <i style={{ backgroundColor: "#19463F" }} /> Cleaning
          </span>
          <span>Hatched area: {plan.safety_buffer_minutes}m safety buffer</span>
        </div>
      </section>
    </div>
  );
}
