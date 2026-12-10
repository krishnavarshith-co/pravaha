"use client";

import { DataUnavailable } from "@/components/ui/DataUnavailable";
import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  CheckCircle2,
  CloudLightning,
  ShieldAlert,
  ShieldCheck,
} from "lucide-react";
import toast from "react-hot-toast";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";
import { useDemo } from "@/components/demo/DemoContext";
import type { RainEvent, UnexpectedRainfallResult } from "@/lib/types";
import { formatDateTime, getErrorMessage } from "@/lib/utils";
import { GlassPanel, PageSkeleton, RiskStatusBadge } from "@/components/ui/LiquidGlass";

export default function UnexpectedRainfallPage() {
  const { user } = useAuth();
  const {
    isDemoSession,
    demoState,
    scenarioVersion,
    triggerUnexpectedRainfall,
    clearUnexpectedRainfall,
  } = useDemo();

  const [events, setEvents] = useState<RainEvent[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [triggering, setTriggering] = useState(false);
  const [lastOutcome, setLastOutcome] = useState<UnexpectedRainfallResult | null>(null);

  const [title, setTitle] = useState("Unexpected Coastal Rainfall (34 mm/hr)");
  const [intensity, setIntensity] = useState("34");
  const [totalMm, setTotalMm] = useState("47.6");
  const [deviationMm, setDeviationMm] = useState("45.9");
  const [notes, setNotes] = useState(
    "Observed unforecast coastal rainfall cell exceeding threshold — active-drain entry locked out."
  );

  // Supervisor clearance state
  const [verifiedSubsided, setVerifiedSubsided] = useState(false);
  const [clearanceNote, setClearanceNote] = useState(
    "Verified surface runoff subsided below weir mark and perimeter safety checks completed."
  );
  const [clearing, setClearing] = useState(false);

  const loadEvents = useCallback(async () => {
    const list = await api.getRainEvents();
    setEvents(list);
  }, []);

  useEffect(() => {
    let active = true;
    api
      .getRainEvents()
      .then((list) => {
        if (active) setEvents(list);
      })
      .catch((err: unknown) => {
        if (active) {
          setLoadError(getErrorMessage(err, "Failed to load rain events"));
          toast.error(getErrorMessage(err, "Failed to load rain events"));
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [scenarioVersion]);

  const handleSimulateUnexpectedDemo = async () => {
    if (triggering) return;
    setTriggering(true);
    try {
      const res = await triggerUnexpectedRainfall();
      if (res) setLastOutcome(res);
      await loadEvents();
    } catch (err: unknown) {
      toast.error(getErrorMessage(err, "Failed to simulate unexpected rainfall"));
    } finally {
      setTriggering(false);
    }
  };

  const handleTrigger = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isDemoSession) {
      await handleSimulateUnexpectedDemo();
      return;
    }
    setTriggering(true);
    try {
      const res = await api.triggerUnexpectedRainfall({
        event_type: "unexpected",
        title: title.trim() || "Unexpected Rainfall Event",
        start_time: new Date().toISOString(),
        intensity_mm_hr: Number(intensity) || 34,
        total_mm: Number(totalMm) || 47.6,
        was_forecast: false,
        forecast_deviation_mm: Number(deviationMm) || 45.9,
        is_simulated_trigger: true,
        notes,
      });
      setLastOutcome(res);
      toast.success(
        `Unexpected rainfall recorded. Generated ${res.generated_requests?.length || 0} post-rain inspection request(s).`
      );
      await loadEvents();
    } catch (err: unknown) {
      toast.error(getErrorMessage(err, "Failed to trigger unexpected rainfall workflow"));
    } finally {
      setTriggering(false);
    }
  };

  const handleSupervisorClearance = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!verifiedSubsided) {
      toast.error("Confirm runoff subsidence and perimeter check before granting clearance.");
      return;
    }
    setClearing(true);
    try {
      await clearUnexpectedRainfall(clearanceNote);
      setVerifiedSubsided(false);
      await loadEvents();
    } catch {
      // handled cleanly by context toast
    } finally {
      setClearing(false);
    }
  };

  if (loading) return <PageSkeleton />;
  if (loadError) return <DataUnavailable message={loadError} />;

  const lockoutActive = Boolean(demoState?.safety_lockout_active);
  const canClearSafety = user?.role === "admin" || user?.role === "analyst";

  return (
    <div className="p-4 md:p-6 lg:p-8 max-w-7xl mx-auto space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <p className="eyebrow mb-3">EVENT MANAGEMENT / SAFETY FIRST</p>
          <h1 className="text-2xl md:text-3xl font-semibold tracking-tight text-soft-ivory">
            Unexpected Rainfall Response Mode
          </h1>
          <p className="text-sm text-muted-silver mt-1">
            When unforecast rain occurs: suspend active-drain entry, reassess vulnerable sites, and
            dispatch post-rainfall inspections.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 self-start">
          {isDemoSession && (
            <button
              type="button"
              disabled={triggering}
              onClick={handleSimulateUnexpectedDemo}
              className="btn-primary text-xs px-4 py-2.5"
              data-testid="simulate-unexpected-rainfall-btn"
            >
              <CloudLightning className="w-4 h-4" aria-hidden="true" />
              {triggering ? "Activating Lockout..." : "Simulate Unexpected Rainfall"}
            </button>
          )}
          <span className="text-xs px-3 py-1.5 rounded-full bg-risk-high/15 border border-risk-high/30 text-risk-high">
            Does NOT claim to predict all unforecast storms
          </span>
        </div>
      </div>

      {/* Active Safety Lockout Alert Banner */}
      <GlassPanel
        className={`flex items-start gap-3 ${
          lockoutActive
            ? "border-[#B64C49] bg-[#B64C49]/12"
            : "border-risk-critical/35 bg-risk-critical/10"
        }`}
        data-testid="unexpected-safety-banner"
      >
        <ShieldAlert className="w-5 h-5 text-risk-critical shrink-0 mt-0.5" />
        <div className="text-sm space-y-1 flex-1">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="font-semibold text-soft-ivory">
              {lockoutActive
                ? `SAFETY LOCKOUT ACTIVE — Unexpected Coastal Rainfall (${demoState?.active_rainfall_mm_hr ?? 34} mm/hr)`
                : "Active-Drain Safety Protocol"}
            </p>
            <span className="font-mono text-[11px] px-2.5 py-0.5 rounded-full border border-[#B64C49]/35 bg-[#FAF9F6] text-[#9A3735]">
              {lockoutActive ? "State: Safety Lockout" : "Standing Protocol"}
            </span>
          </div>
          <p className="text-muted-silver text-xs leading-relaxed">
            During unexpected or active rainfall, the platform automatically suppresses active in-drain
            cleaning recommendations, updates Digital Twin weather hydrology, flags affected requests,
            and requires explicit supervisor safety clearance before reopening drain work. Timer expiration
            alone never authorizes drain entry. Operational Safety Lockout state derives directly from
            persisted backend checks — scenario buttons cannot bypass unresolved safety holds.
          </p>
        </div>
      </GlassPanel>

      {/* Supervisor Review & Clearance Step (strictly non-timer governance) */}
      {isDemoSession && lockoutActive && (
        <GlassPanel
          variant="elevated"
          className="border-[#AE9470] bg-[#F1EBE1]/75 space-y-4"
          data-testid="supervisor-clearance-panel"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <ShieldCheck className="w-5 h-5 text-[#19463F]" />
              <h2 className="font-editorial text-xl text-[#182D29]">
                Supervisor Review & Safety Clearance
              </h2>
            </div>
            <span className="font-mono text-[10px] uppercase tracking-[0.14em] px-2.5 py-0.5 rounded-full bg-[#FAF9F6] border border-[#AE9470]/60 text-[#19463F]">
              Mandatory Before Reopening Work
            </span>
          </div>

          <form onSubmit={handleSupervisorClearance} className="space-y-3 text-xs">
            <label className="flex items-start gap-2.5 p-3 rounded-xl bg-[#FAF9F6] border border-[#D8D2C5] cursor-pointer">
              <input
                type="checkbox"
                checked={verifiedSubsided}
                disabled={!canClearSafety}
                onChange={(e) => setVerifiedSubsided(e.target.checked)}
                className="accent-[#19463F] mt-0.5"
                data-testid="clearance-confirm-checkbox"
              />
              <span className="text-[#182D29] leading-relaxed">
                Confirm field verification that coastal storm runoff has subsided and drain entry is
                safe (simulated clearance — a rainfall timer ending never reopens active drain entry).
                {!canClearSafety && " (Requires Administrator or Analyst role)"}
              </span>
            </label>

            <div>
              <label htmlFor="clearance-note" className="block text-[#495D58] font-medium mb-1">
                Supervisor Clearance Note
              </label>
              <input
                id="clearance-note"
                type="text"
                minLength={5}
                required
                disabled={!canClearSafety}
                value={clearanceNote}
                onChange={(e) => setClearanceNote(e.target.value)}
                className="glass-input w-full px-3.5 py-2 text-xs"
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3">
              <span className="text-[#65756F]">
                Affected active tasks in queue: {demoState?.affected_requests?.length ?? 0} request(s)
              </span>
              <button
                type="submit"
                disabled={!canClearSafety || !verifiedSubsided || clearing}
                className="btn-primary text-xs px-4 py-2 min-h-[38px]"
                data-testid="complete-supervisor-clearance-btn"
              >
                <ShieldCheck className="w-4 h-4" aria-hidden="true" />
                {clearing ? "Logging Clearance..." : "Complete Supervisor Clearance"}
              </button>
            </div>
          </form>
        </GlassPanel>
      )}

      {isDemoSession && !lockoutActive && demoState?.cleared_by && (
        <GlassPanel className="border-[#19463F]/30 bg-[#E8F1ED]/60 text-xs flex flex-wrap items-center justify-between gap-2">
          <span className="flex items-center gap-2 text-[#19463F] font-medium">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            Supervisor clearance logged by <strong>{demoState.cleared_by}</strong> — “{demoState.clearance_note}”
          </span>
          <span className="font-mono text-[#65756F]">
            {formatDateTime(demoState.cleared_at)}
          </span>
        </GlassPanel>
      )}

      <div className="grid lg:grid-cols-12 gap-6">
        {/* Trigger Form */}
        <GlassPanel variant="elevated" className="lg:col-span-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-semibold text-soft-ivory flex items-center gap-2">
              <CloudLightning className="w-4 h-4 text-risk-high" />
              Record / Simulate Unexpected Event
            </h2>
            <span className="text-[10px] px-2 py-0.5 rounded-full bg-champagne/15 text-champagne">
              Demo Trigger
            </span>
          </div>

          <form onSubmit={handleTrigger} className="space-y-4 text-sm">
            <div>
              <label htmlFor="ur-title" className="block text-xs text-muted-silver mb-1">
                Event Label
              </label>
              <input
                id="ur-title"
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="glass-input w-full px-3.5 py-2.5 text-sm"
              />
            </div>

            <div className="grid grid-cols-3 gap-3">
              <div>
                <label htmlFor="ur-int" className="block text-xs text-muted-silver mb-1">
                  Intensity (mm/hr)
                </label>
                <input
                  id="ur-int"
                  type="number"
                  min={1}
                  step="0.5"
                  value={intensity}
                  onChange={(e) => setIntensity(e.target.value)}
                  className="glass-input w-full px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label htmlFor="ur-tot" className="block text-xs text-muted-silver mb-1">
                  Observed (mm)
                </label>
                <input
                  id="ur-tot"
                  type="number"
                  min={1}
                  step="any"
                  value={totalMm}
                  onChange={(e) => setTotalMm(e.target.value)}
                  className="glass-input w-full px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label htmlFor="ur-dev" className="block text-xs text-muted-silver mb-1">
                  Forecast Δ (mm)
                </label>
                <input
                  id="ur-dev"
                  type="number"
                  min={0}
                  step="any"
                  value={deviationMm}
                  onChange={(e) => setDeviationMm(e.target.value)}
                  className="glass-input w-full px-3 py-2 text-sm"
                />
              </div>
            </div>

            <div>
              <label htmlFor="ur-notes" className="block text-xs text-muted-silver mb-1">
                Context Notes
              </label>
              <textarea
                id="ur-notes"
                rows={2}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                className="glass-input w-full px-3.5 py-2 text-sm"
              />
            </div>

            <button type="submit" disabled={triggering} className="btn-primary w-full text-sm">
              <CloudLightning className="w-4 h-4" />
              {triggering ? "Triggering Reassessment..." : "Trigger Unexpected Rainfall Protocol"}
            </button>
          </form>
        </GlassPanel>

        {/* Results & History */}
        <div className="lg:col-span-7 space-y-6">
          {lastOutcome && (
            <GlassPanel variant="elevated" className="space-y-4 border-risk-high/35">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-base font-semibold text-soft-ivory">Latest Protocol Execution</h2>
                <span className="text-xs font-mono text-risk-high">Event Linked</span>
              </div>

              <p className="text-xs text-risk-moderate bg-risk-moderate/10 border border-risk-moderate/25 p-3 rounded-xl flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 shrink-0" />
                {lastOutcome.safety_protocol}
              </p>

              <div className="space-y-2">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-silver">
                  Reassessed Stations
                </h3>
                <div className="grid sm:grid-cols-2 gap-2.5">
                  {lastOutcome.reassessed_locations?.map((loc) => (
                    <div
                      key={loc.location_id}
                      className="p-3 rounded-xl bg-obsidian/60 border border-white/10 text-xs space-y-1"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold text-soft-ivory">{loc.name}</span>
                        <RiskStatusBadge category={loc.risk_category} score={loc.risk_score} />
                      </div>
                      <p className="text-muted-silver">
                        {loc.historically_vulnerable
                          ? "Flagged historically vulnerable → Post-rain inspection queued"
                          : "Monitor post-event"}
                      </p>
                    </div>
                  ))}
                </div>
              </div>

              {lastOutcome.generated_requests?.length > 0 && (
                <div className="pt-2 border-t border-white/10 space-y-2">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-emerald-aqua flex items-center gap-1.5">
                      <CheckCircle2 className="w-4 h-4" />
                      Recommended Post-Rainfall Requests ({lastOutcome.generated_requests.length})
                    </span>
                    <Link prefetch={false} href="/requests" className="text-emerald-aqua hover:underline">
                      Open Requests Queue →
                    </Link>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {lastOutcome.generated_requests.map((r) => (
                      <span
                        key={r.id}
                        className="text-[11px] font-mono px-2.5 py-1 rounded-lg bg-emerald-aqua/10 border border-emerald-aqua/25 text-soft-ivory"
                      >
                        {r.request_number} · {r.location_name}
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </GlassPanel>
          )}

          {isDemoSession && demoState && demoState.affected_requests.length > 0 && (
            <GlassPanel className="space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-base font-semibold text-soft-ivory">
                  Affected Field Requests & Post-Rain Queue ({demoState.affected_requests.length})
                </h2>
                <Link prefetch={false} href="/requests" className="text-xs text-emerald-aqua hover:underline">
                  Manage in Requests →
                </Link>
              </div>
              <div className="grid sm:grid-cols-2 gap-2.5 text-xs">
                {demoState.affected_requests.slice(0, 6).map((req) => (
                  <div key={req.id} className="p-3 rounded-xl bg-obsidian/55 border border-white/10 space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-sea-glass">{req.request_number}</span>
                      <span className="uppercase text-[10px] px-2 py-0.5 rounded-full bg-white/10 text-soft-ivory">
                        {req.status.replace(/_/g, " ")}
                      </span>
                    </div>
                    <p className="font-medium text-soft-ivory">{req.location_name}</p>
                    <p className="text-muted-silver line-clamp-1">{req.title}</p>
                  </div>
                ))}
              </div>
            </GlassPanel>
          )}

          <GlassPanel className="space-y-4">
            <h2 className="text-lg font-semibold text-soft-ivory">Recorded Rain Events</h2>
            <div className="space-y-3">
              {events.map((ev) => (
                <div
                  key={ev.id}
                  className="p-4 rounded-xl bg-obsidian/55 border border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs"
                >
                  <div className="space-y-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-semibold text-sm text-soft-ivory">{ev.title || ev.event_type}</span>
                      <span
                        className={`px-2 py-0.5 rounded-full uppercase text-[10px] font-semibold ${
                          ev.was_forecast
                            ? "bg-emerald-aqua/15 text-emerald-aqua"
                            : "bg-risk-high/15 text-risk-high"
                        }`}
                      >
                        {ev.was_forecast ? "Forecasted" : "Unexpected"}
                      </span>
                      {ev.is_simulated_trigger && (
                        <span className="px-2 py-0.5 rounded-full bg-champagne/15 text-champagne text-[10px]">
                          Simulated Trigger
                        </span>
                      )}
                    </div>
                    <p className="text-muted-silver">{ev.notes}</p>
                    <p className="font-mono text-muted-silver/80">
                      Started: {formatDateTime(ev.start_time)} · Deviation vs forecast: {ev.forecast_deviation_mm ?? 0} mm
                    </p>
                  </div>
                  <div className="text-right font-mono shrink-0">
                    <span className="text-base font-semibold text-sea-glass block">
                      {ev.intensity_mm_hr ?? 0} mm/hr
                    </span>
                    <span className="text-muted-silver">{ev.total_mm ?? 0} mm total</span>
                  </div>
                </div>
              ))}
              {events.length === 0 && (
                <p className="text-sm text-muted-silver text-center py-6">No rain events recorded yet.</p>
              )}
            </div>
          </GlassPanel>
        </div>
      </div>
    </div>
  );
}
