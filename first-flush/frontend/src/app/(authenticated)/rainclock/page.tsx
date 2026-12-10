"use client";

import { RainClockSpatialPlan } from "@/components/ui/RainClockSpatialPlan";
import { RainClockTimeline } from "@/components/ui/RainClockTimeline";
import React, { useCallback, useEffect, useState } from "react";
import { AlertTriangle, CheckCircle2, Clock, Send, ShieldAlert, Users } from "lucide-react";
import toast from "react-hot-toast";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";
import { useDemo } from "@/components/demo/DemoContext";
import type { RainClockPlan } from "@/lib/types";
import { formatTime, getErrorMessage } from "@/lib/utils";
import { GlassPanel, PageSkeleton, RiskStatusBadge } from "@/components/ui/LiquidGlass";

export default function RainClockPage() {
  const { user } = useAuth();
  const { demoState, scenarioVersion } = useDemo();
  const [hoursUntilRain, setHoursUntilRain] = useState(demoState?.forecast_lead_hours ?? 3.5);
  const [numTeams, setNumTeams] = useState(2);
  const [inspectionMin, setInspectionMin] = useState(25);
  const [cleaningMin, setCleaningMin] = useState(55);
  const [travelMin, setTravelMin] = useState(20);
  const [rainfallActive, setRainfallActive] = useState(Boolean(demoState?.safety_lockout_active));

  const [plan, setPlan] = useState<RainClockPlan | null>(null);
  const [loading, setLoading] = useState(true);
  const inputKey = [hoursUntilRain, numTeams, inspectionMin, cleaningMin, travelMin, rainfallActive, scenarioVersion].join("|");
  const [computedFor, setComputedFor] = useState<string | null>(null);
  const computing = computedFor !== inputKey;
  const [humanApproved, setHumanApproved] = useState(false);
  const [dispatching, setDispatching] = useState(false);

  const runCompute = useCallback(async () => {
    const start = new Date(Date.now() + hoursUntilRain * 60 * 60 * 1000).toISOString();
    return api.computeRainClockPlan({
      rainfall_start_time: start,
      num_teams: numTeams,
      inspection_duration_min: inspectionMin,
      cleaning_duration_min: cleaningMin,
      travel_time_min: travelMin,
      rainfall_active: rainfallActive,
    });
  }, [hoursUntilRain, numTeams, inspectionMin, cleaningMin, travelMin, rainfallActive]);

  const demoSyncKey = demoState
    ? `${demoState.scenario_key}|${demoState.safety_lockout_active}|${demoState.forecast_lead_hours}|${scenarioVersion}`
    : "";
  const [prevDemoSyncKey, setPrevDemoSyncKey] = useState(demoSyncKey);
  if (demoState && demoSyncKey !== prevDemoSyncKey) {
    setPrevDemoSyncKey(demoSyncKey);
    setHoursUntilRain(demoState.forecast_lead_hours > 0 ? demoState.forecast_lead_hours : 0.5);
    setRainfallActive(Boolean(demoState.safety_lockout_active));
  }

  useEffect(() => {
    let active = true;
    runCompute()
      .then((res) => {
        if (!active) return;
        setPlan(res);
        setHumanApproved(false);
      })
      .catch((err: unknown) => {
        if (active) { setPlan(null); setHumanApproved(false); toast.error(getErrorMessage(err, "Failed to compute RainClock schedule")); }
      })
      .finally(() => {
        if (active) {
          setLoading(false);
          setComputedFor(inputKey);
        }
      });
    return () => {
      active = false;
    };
  }, [runCompute, inputKey]);

  const handleDispatch = async () => {
    if (!plan?.assignments?.length || computing || dispatching) return;
    const flatTasks = plan.assignments.flatMap((team) => team.tasks);
    if (!humanApproved) {
      toast.error("Confirm human supervisor approval before dispatching.");
      return;
    }
    setDispatching(true);
    try {
      const res = await api.dispatchRainClockPlan({
        assignments: flatTasks,
        plan_token: plan.plan_token,
        human_approved: true,
        approval_note: `Approved via RainClock simulator (${numTeams} teams, ${hoursUntilRain}h lead time).`,
      });
      toast.success(`Dispatched ${res.dispatched_count} preventive cleaning requests`);
      setHumanApproved(false);
    } catch (err: unknown) {
      toast.error(getErrorMessage(err, "Dispatch requires Admin or Analyst role"));
    } finally {
      setDispatching(false);
    }
  };

  if (loading) return <PageSkeleton />;

  const flatAssignments = plan?.assignments?.flatMap((t) => t.tasks) || [];
  const canApproveDispatch = user?.role === "admin" || user?.role === "analyst";

  return (
    <div className="rainclock-page p-4 md:p-6 lg:p-8 max-w-7xl mx-auto space-y-6">
      <div className="page-editorial-heading flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <p className="eyebrow mb-3">ACTION TIMING / CREW ORCHESTRATION</p><div className="flex flex-wrap items-center gap-2">
            <h1 className="text-2xl md:text-3xl font-semibold tracking-tight text-soft-ivory">
              RainClock Intervention Planner
            </h1>
            <span className="text-[11px] px-2.5 py-0.5 rounded-full bg-champagne/15 text-champagne font-medium">
              Simulated Planning Engine
            </span>
          </div>
          <p className="text-sm text-muted-silver mt-1">
            Constrained multi-team scheduling balancing risk priority, travel & cleaning duration, and pre-rain safety buffers.
          </p>
        </div>
      </div>

      <RainClockTimeline plan={plan} pending={computing}/>
      <RainClockSpatialPlan plan={plan} safetyLockoutActive={Boolean(demoState?.safety_lockout_active)}/>
      <div className="grid lg:grid-cols-12 gap-6">
        {/* What-If Controls */}
        <GlassPanel variant="elevated" className="lg:col-span-4 space-y-5">
          <div className="flex items-center gap-2 text-emerald-aqua">
            <Clock className="w-4 h-4" />
            <h2 className="font-semibold text-soft-ivory">What-If Controls</h2>
          </div>

          <div className="space-y-4 text-xs">
            <div>
              <div className="flex justify-between mb-1">
                <label htmlFor="rc-lead" className="text-muted-silver">Forecast Rain Arrival</label>
                <span className="font-mono text-emerald-aqua tabular-nums">{hoursUntilRain} hrs</span>
              </div>
              <input
                id="rc-lead"
                type="range"
                min={0.5}
                max={8}
                step={0.5}
                value={hoursUntilRain}
                onChange={(e) => setHoursUntilRain(Number(e.target.value))}
                className="w-full accent-emerald-aqua"
              />
              <div className="flex flex-wrap gap-1.5 mt-2">
                {[
                  { label: "3h 30m Initial", val: 3.5 },
                  { label: "2h 00m Tight", val: 2.0 },
                  { label: "1h 00m Critical", val: 1.0 },
                ].map((preset) => (
                  <button
                    key={preset.label}
                    type="button"
                    onClick={() => setHoursUntilRain(preset.val)}
                    className={`px-2 py-1 rounded-md border text-[11px] font-mono cursor-pointer transition-colors ${
                      hoursUntilRain === preset.val
                        ? "bg-emerald-aqua text-[#FAF9F6] border-emerald-aqua"
                        : "bg-obsidian/60 text-muted-silver border-white/15 hover:text-soft-ivory"
                    }`}
                  >
                    {preset.label}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <div className="flex justify-between mb-1">
                <label htmlFor="rc-teams" className="text-muted-silver">Available Field Teams</label>
                <span className="font-mono text-soft-ivory tabular-nums">{numTeams} team(s)</span>
              </div>
              <input
                id="rc-teams"
                type="range"
                min={1}
                max={5}
                step={1}
                value={numTeams}
                onChange={(e) => setNumTeams(Number(e.target.value))}
                className="w-full accent-emerald-aqua"
              />
            </div>

            <div className="grid grid-cols-3 gap-2">
              <div>
                <label htmlFor="rc-insp" className="text-muted-silver block mb-1">Inspect (m)</label>
                <input
                  id="rc-insp"
                  type="number"
                  min={10}
                  max={120}
                  value={inspectionMin}
                  onChange={(e) => setInspectionMin(Number(e.target.value))}
                  className="glass-input w-full px-2.5 py-2 text-xs min-h-[38px]"
                />
              </div>
              <div>
                <label htmlFor="rc-clean" className="text-muted-silver block mb-1">Clean (m)</label>
                <input
                  id="rc-clean"
                  type="number"
                  min={15}
                  max={180}
                  value={cleaningMin}
                  onChange={(e) => setCleaningMin(Number(e.target.value))}
                  className="glass-input w-full px-2.5 py-2 text-xs min-h-[38px]"
                />
              </div>
              <div>
                <label htmlFor="rc-travel" className="text-muted-silver block mb-1">Travel (m)</label>
                <input
                  id="rc-travel"
                  type="number"
                  min={5}
                  max={90}
                  value={travelMin}
                  onChange={(e) => setTravelMin(Number(e.target.value))}
                  className="glass-input w-full px-2.5 py-2 text-xs min-h-[38px]"
                />
              </div>
            </div>

            <label className="flex items-center gap-2.5 p-3 rounded-xl bg-obsidian/60 border border-white/10 cursor-pointer">
              <input
                type="checkbox"
                checked={rainfallActive}
                disabled={Boolean(demoState?.safety_lockout_active)}
                onChange={(e) => setRainfallActive(e.target.checked)}
                className="accent-risk-critical"
              />
              <span className="text-soft-ivory">
                {demoState?.safety_lockout_active
                  ? "Unexpected Rainfall Safety Lockout Enforced"
                  : "Simulate Active Rainfall Safety Lock"}
              </span>
            </label>
          </div>

          <div className="p-3.5 rounded-xl bg-obsidian/60 border border-white/10 text-xs space-y-1.5">
            <div className="flex justify-between">
              <span className="text-muted-silver">Total Window</span>
              <span className="font-mono text-soft-ivory">{plan?.total_available_minutes ?? 0} min</span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-silver">Usable (less {plan?.safety_buffer_minutes ?? 15}m buffer)</span>
              <span className="font-mono text-emerald-aqua">{plan?.usable_window_minutes ?? 0} min</span>
            </div>
          </div>

          {computing && (
            <p className="text-xs text-muted-silver">Recomputing feasible assignments…</p>
          )}
        </GlassPanel>

        {/* Plan Output */}
        <div className="lg:col-span-8 space-y-6">
          {/* Warnings */}
          {plan && plan.warnings.length > 0 && (
            <GlassPanel className="border-risk-moderate/30 bg-risk-moderate/5 space-y-2">
              <div className="flex items-center gap-2 text-risk-moderate text-sm font-semibold">
                <ShieldAlert className="w-4 h-4" /> Feasibility & Safety Warnings
              </div>
              <ul className="space-y-1 text-xs text-soft-ivory">
                {plan.warnings.map((w: string, i: number) => (
                  <li key={i}>• {w}</li>
                ))}
              </ul>
            </GlassPanel>
          )}

          {/* Team Assignments */}
          <GlassPanel className="space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-semibold text-soft-ivory flex items-center gap-2">
                <Users className="w-4 h-4 text-emerald-aqua" />
                Recommended Feasible Interventions ({flatAssignments.length})
              </h2>
            </div>

            {plan && plan.assignments.length > 0 ? (
              <div className="space-y-4">
                {plan.assignments.map((team) => (
                  <div key={team.team_id} className="p-4 rounded-xl bg-obsidian/55 border border-white/10 space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="font-mono text-sm font-semibold text-emerald-aqua">{team.team_id}</span>
                      <span className="text-xs text-muted-silver font-mono">
                        {team.elapsed_min} min total commitment
                      </span>
                    </div>
                    <div className="space-y-2">
                      {team.tasks.map((task) => (
                        <div
                          key={task.location_id}
                          className="p-3 rounded-lg bg-deep-ocean/70 border border-white/5 flex flex-wrap items-center justify-between gap-2 text-xs"
                        >
                          <div>
                            <span className="font-semibold text-soft-ivory">{task.location_name}</span>{" "}
                            <span className="font-mono text-muted-silver">({task.location_id})</span>
                            <p className="text-muted-silver mt-0.5">
                              Window: {formatTime(task.start_time)} – {formatTime(task.end_time)} ·{" "}
                              {task.buffer_before_rain_min}m before storm
                            </p>
                          </div>
                          <RiskStatusBadge category={task.risk_category} score={task.risk_score} />
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="p-6 text-center text-sm text-muted-silver bg-obsidian/40 rounded-xl border border-white/5">
                No pre-rain active-drain interventions are feasible under current window & safety constraints.
              </div>
            )}

            {/* Human Approval Dispatch Box */}
            {flatAssignments.length > 0 && (
              <div className="pt-4 border-t border-white/10 space-y-3">
                <label className="flex items-center gap-2.5 text-xs text-soft-ivory cursor-pointer">
                  <input
                    type="checkbox"
                    checked={humanApproved && !computing}
                    onChange={(e) => setHumanApproved(e.target.checked)}
                    disabled={!canApproveDispatch || computing}
                    className="accent-emerald-aqua"
                  />
                  <span>
                    Human Supervisor Approval: Confirm safe dispatch of {flatAssignments.length} recommended task(s)
                    {!canApproveDispatch && " (Admin or Analyst role required)"}
                  </span>
                </label>
                <button
                  type="button"
                  disabled={!humanApproved || !canApproveDispatch || dispatching || computing}
                  onClick={handleDispatch}
                  className="btn-primary text-xs px-5 py-2.5"
                >
                  <Send className="w-3.5 h-3.5" />
                  {dispatching ? "Dispatching..." : "Approve & Create Field Requests"}
                </button>
              </div>
            )}
          </GlassPanel>

          {/* Unassigned Locations */}
          {plan && plan.unassigned.length > 0 && (
            <GlassPanel className="space-y-3">
              <h2 className="text-base font-semibold text-soft-ivory">
                Unassigned Sites & Alternative Post-Rain Tasks ({plan.unassigned.length})
              </h2>
              <div className="space-y-2.5">
                {plan.unassigned.map((u, i) => (
                  <div key={i} className="p-3.5 rounded-xl bg-obsidian/55 border border-white/10 text-xs space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-soft-ivory">
                        {u.location?.name} ({u.location?.location_id})
                      </span>
                      <RiskStatusBadge category={u.location?.risk_category} score={u.location?.risk_score} />
                    </div>
                    <p className="text-risk-high">{u.reason}</p>
                    {u.alternative && (
                      <p className="text-sea-glass flex items-center gap-1.5">
                        <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                        Alternative: {u.alternative}
                      </p>
                    )}
                  </div>
                ))}
              </div>
            </GlassPanel>
          )}

          {/* Side-by-Side Comparison */}
          {plan?.comparison && (
            <GlassPanel className="space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="text-lg font-semibold text-soft-ivory">
                  Simulated Strategy Comparison
                </h2>
                <span className="text-[11px] text-champagne">Simulated only</span>
              </div>
              <div className="grid md:grid-cols-3 gap-4 text-xs">
                {(["routine", "risk_only", "rainclock"] as const).map((key) => {
                  const item = plan.comparison[key];
                  return (
                    <div
                      key={key}
                      className={`p-4 rounded-xl border space-y-2 ${
                        key === "rainclock"
                          ? "bg-emerald-aqua/10 border-emerald-aqua/30"
                          : "bg-obsidian/55 border-white/10"
                      }`}
                    >
                      <h3 className="font-semibold text-soft-ivory text-sm">{item.label}</h3>
                      <p className="text-muted-silver">{item.description}</p>
                      <div className="pt-2 border-t border-white/10 space-y-1 font-mono">
                        <div className="flex justify-between">
                          <span className="text-muted-silver">Covered Sites</span>
                          <span className="text-soft-ivory">{item.locations_covered}</span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-muted-silver">High/Critical</span>
                          <span className="text-emerald-aqua">{item.high_risk_covered}</span>
                        </div>
                        <div className="flex justify-between gap-3">
                          <span className="text-muted-silver">Feasible Window</span>
                          <span className={item.feasible_within_window ? "text-emerald-aqua" : "text-risk-critical"}>
                            {item.feasible_within_window ? "Yes" : "Overruns"}
                          </span>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
              <p className="text-[11px] text-muted-silver flex items-center gap-1.5">
                <AlertTriangle className="w-3.5 h-3.5 text-champagne shrink-0" />
                {plan.comparison.note}
              </p>
            </GlassPanel>
          )}
        </div>
      </div>
    </div>
  );
}
