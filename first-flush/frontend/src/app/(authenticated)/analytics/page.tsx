"use client";

import { DataUnavailable } from "@/components/ui/DataUnavailable";
import React, { useEffect, useState } from "react";
import { BarChart3, Camera, Clock, Info, Recycle, Scale, ShieldCheck } from "lucide-react";
import toast from "react-hot-toast";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { api } from "@/lib/api";
import { useDemo } from "@/components/demo/DemoContext";
import type { AnalyticsSummary } from "@/lib/types";
import { formatDateTime, formatTime, formatWeight } from "@/lib/utils";
import { GlassMetricCard, GlassPanel, PageSkeleton } from "@/components/ui/LiquidGlass";

const RISK_PIE_COLORS: Record<string, string> = {
  low: "#397C69",
  moderate: "#A67B29",
  high: "#C06B37",
  critical: "#B64C49",
  unassessed: "#65756F",
};

const TOOLTIP_STYLE = {
  backgroundColor: "#FAF9F6",
  border: "1px solid #AE9470",
  borderRadius: "12px",
  color: "#182D29",
  fontSize: "12px",
};

export default function AnalyticsPage() {
  const { isDemoSession, scenarioVersion } = useDemo();
  const [data, setData] = useState<AnalyticsSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [stationFilter, setStationFilter] = useState("all");
  const [dateFilter, setDateFilter] = useState<"all" | "24h" | "7d">("all");

  useEffect(() => {
    let active = true;
    api
      .getAnalytics()
      .then((res) => {
        if (active) setData(res);
      })
      .catch((err) => {
        if (active) {
          setLoadError(err.message || "Failed to load analytics");
          toast.error(err.message || "Failed to load analytics");
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [scenarioVersion]);

  if (loading) return <PageSkeleton />;
  if (loadError) return <DataUnavailable message={loadError} />;

  const pieData = Object.entries(data?.risk_distribution || {})
    .filter(([, v]) => Number(v) > 0)
    .map(([name, value]) => ({ name, value: Number(value) }));

  const hourlyData = (data?.hourly_rainfall || []).slice(0, 24).map((pt) => ({
    time: pt.forecast_time ? formatTime(pt.forecast_time) : "",
    observedMm: pt.data_kind === "observed" ? pt.precipitation_mm : 0,
    forecastMm: pt.data_kind !== "observed" ? pt.precipitation_mm : 0,
  }));

  const stationOptions = data?.inspections_per_location || [];
  const filteredInspections = stationFilter === "all"
    ? stationOptions
    : stationOptions.filter((s) => s.location_id === stationFilter);

  const referenceMs = (data?.recovery_traceability || []).reduce((latest, rec) => {
    const t = rec.collection_date ? new Date(rec.collection_date).getTime() : 0;
    return Number.isFinite(t) && t > latest ? t : latest;
  }, 0);

  const filteredRecoveryTraceability = (data?.recovery_traceability || []).filter((rec) => {
    if (stationFilter !== "all" && rec.location_id !== stationFilter) return false;
    if (dateFilter !== "all" && referenceMs > 0 && rec.collection_date) {
      const recMs = new Date(rec.collection_date).getTime();
      const maxAge = dateFilter === "24h" ? 24 * 3600 * 1000 : 7 * 24 * 3600 * 1000;
      if (referenceMs - recMs > maxAge) return false;
    }
    return true;
  });

  const weightComparisonData = [
    {
      stage: isDemoSession ? "Sample Collected" : "Measured Collected",
      kg: data?.total_weight_kg ?? 0,
    },
    {
      stage: isDemoSession ? "Sample Verified" : "Verified Recovery",
      kg: data?.verified_weight_kg ?? 0,
    },
    {
      stage: "Partner Accepted",
      kg: data?.partner_accepted_kg ?? 0,
    },
  ];

  const ba = data?.before_after_comparison;
  const rcComp = data?.rainclock_feasibility?.comparison;
  const rcStrategies = [
    rcComp?.routine,
    rcComp?.risk_only,
    rcComp?.rainclock,
  ].filter(Boolean);

  return (
    <div className="p-4 md:p-6 lg:p-8 max-w-7xl mx-auto space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="eyebrow mb-3">EVIDENCE / MEASURED OUTCOMES</p>
          <h1 className="text-2xl md:text-3xl font-semibold tracking-tight text-soft-ivory">
            Analytics & Evidence Provenance
          </h1>
          <p className="text-sm text-muted-silver mt-1">
            All metrics reflect persisted {isDemoSession ? "isolated demo session" : "operational"} database records.
          </p>
        </div>
        {isDemoSession && (
          <span
            className="px-3 py-1.5 rounded-full bg-[#F1EBE1] border border-[#AE9470] text-[#182D29] font-mono text-xs"
            data-testid="analytics-simulated-badge"
          >
            Simulated Demonstration Analytics · Not Real Field Diversion
          </span>
        )}
      </div>

      {/* Station & Date Range Slice Filters */}
      <GlassPanel className="py-3 px-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5 text-xs">
          <span className="font-mono text-[11px] font-semibold text-[#52645E] uppercase">
            Slice Filter
          </span>
          <select
            aria-label="Filter analytics by station"
            value={stationFilter}
            onChange={(e) => setStationFilter(e.target.value)}
            data-testid="analytics-station-filter"
            className="glass-input px-3 py-1.5 text-xs min-h-[36px]"
          >
            <option value="all">All Monitored Stations</option>
            {stationOptions.map((st) => (
              <option key={st.location_id} value={st.location_id}>
                {st.code} · {st.name}
              </option>
            ))}
          </select>
          <select
            aria-label="Filter analytics by date range"
            value={dateFilter}
            onChange={(e) => setDateFilter(e.target.value as "all" | "24h" | "7d")}
            data-testid="analytics-date-filter"
            className="glass-input px-3 py-1.5 text-xs min-h-[36px]"
          >
            <option value="all">All Dates</option>
            <option value="24h">Latest 24 Hours</option>
            <option value="7d">Latest 7 Days</option>
          </select>
        </div>
        {(stationFilter !== "all" || dateFilter !== "all") && (
          <button
            type="button"
            onClick={() => {
              setStationFilter("all");
              setDateFilter("all");
            }}
            className="text-xs font-medium text-[#19463F] hover:underline cursor-pointer"
          >
            Reset filters
          </button>
        )}
      </GlassPanel>

      {/* Summary KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <GlassMetricCard
          title="Field Observations"
          value={data?.total_observations ?? 0}
          subtitle={`${data?.submitted_observations ?? 0} submitted · ${data?.total_cleanups ?? 0} cleanups`}
          provenance={isDemoSession ? "simulated" : "persisted"}
          icon={<BarChart3 className="w-5 h-5" />}
        />
        <GlassMetricCard
          title={isDemoSession ? "Sample Collected Weight" : "Measured Collected"}
          value={formatWeight(data?.total_weight_kg)}
          subtitle="Explicit field scale entries only"
          provenance={isDemoSession ? "simulated" : "observed"}
          icon={<Scale className="w-5 h-5" />}
        />
        <GlassMetricCard
          title={isDemoSession ? "Sample Verified Recovery" : "Verified Recovery"}
          value={formatWeight(data?.verified_weight_kg)}
          subtitle={`${data?.verified_recoveries ?? 0} verified / ${data?.unverified_recoveries ?? 0} pending`}
          provenance={isDemoSession ? "simulated" : "persisted"}
          icon={<ShieldCheck className="w-5 h-5" />}
        />
        <GlassMetricCard
          title="Task Completion Rate"
          value={`${data?.task_completion_rate_pct ?? 0}%`}
          subtitle={`${data?.completed_requests ?? 0} of ${data?.total_requests ?? 0} workflow tasks closed`}
          provenance={isDemoSession ? "simulated" : "persisted"}
        />
      </div>

      {/* Row 1: Hourly Rainfall + Risk Tier Distribution */}
      <div className="grid lg:grid-cols-12 gap-6">
        <GlassPanel className="lg:col-span-7 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-display font-semibold text-ink-primary">
              Hourly Rainfall Profile (mm/hr)
            </h2>
            <span className="text-xs font-mono text-muted-silver">Observed vs Forecast</span>
          </div>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={hourlyData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#D8DDD5" />
                <XAxis dataKey="time" stroke="#65756F" fontSize={11} minTickGap={22} />
                <YAxis stroke="#65756F" fontSize={11} unit=" mm" width={54} />
                <Tooltip contentStyle={TOOLTIP_STYLE} />
                <Legend wrapperStyle={{ fontSize: 12, paddingTop: 10 }} />
                <Bar isAnimationActive={false} dataKey="observedMm" name="Observed (mm/hr)" fill="#A67B29" radius={[4, 4, 0, 0]} />
                <Bar isAnimationActive={false} dataKey="forecastMm" name="Forecast (mm/hr)" fill="#19463F" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </GlassPanel>

        <GlassPanel className="lg:col-span-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-display font-semibold text-ink-primary">Risk Tier Distribution</h2>
            <span className="text-xs text-glacial-platinum font-mono">Illustrative Heuristic</span>
          </div>
          <div className="h-56 w-full">
            {pieData.length === 0 && <p className="text-sm text-ink-secondary">No assessed locations yet.</p>}
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  isAnimationActive={false}
                  data={pieData}
                  dataKey="value"
                  nameKey="name"
                  innerRadius={50}
                  outerRadius={80}
                  paddingAngle={4}
                >
                  {pieData.map((entry) => (
                    <Cell key={entry.name} fill={RISK_PIE_COLORS[entry.name] || "#65756F"} />
                  ))}
                </Pie>
                <Tooltip contentStyle={TOOLTIP_STYLE} />
              </PieChart>
            </ResponsiveContainer>
          </div>
          <div className="flex flex-wrap justify-center gap-3 text-xs">
            {pieData.map((item) => (
              <span key={item.name} className="inline-flex items-center gap-1.5 capitalize text-muted-silver">
                <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: RISK_PIE_COLORS[item.name] }} />
                {item.name}: {item.value}
              </span>
            ))}
          </div>
        </GlassPanel>
      </div>

      {/* Row 2: Inspections by Station + Sample Collected vs Verified Weight */}
      <div className="grid lg:grid-cols-12 gap-6">
        <GlassPanel className="lg:col-span-7 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-display font-semibold text-ink-primary">
              Inspections & Collected Mass by Station
            </h2>
            <span className="text-xs text-ocean-crystal font-mono">Session Persisted Data</span>
          </div>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={filteredInspections}>
                <CartesianGrid strokeDasharray="3 3" stroke="#D8DDD5" />
                <XAxis dataKey="code" stroke="#65756F" fontSize={11} />
                <YAxis yAxisId="count" stroke="#77978D" fontSize={11} allowDecimals={false} width={38} />
                <YAxis yAxisId="weight" orientation="right" stroke="#19463F" fontSize={11} unit=" kg" width={54} />
                <Legend wrapperStyle={{ fontSize: 12, paddingTop: 10 }} />
                <Tooltip contentStyle={TOOLTIP_STYLE} />
                <Bar isAnimationActive={false} yAxisId="count" dataKey="observations" name="Inspections" fill="#77978D" radius={[4, 4, 0, 0]} />
                <Bar isAnimationActive={false} yAxisId="weight" dataKey="measured_weight_kg" name="Sample Weight (kg)" fill="#19463F" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </GlassPanel>

        <GlassPanel className="lg:col-span-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-display font-semibold text-ink-primary">
              Collected vs Verified Recovery (kg)
            </h2>
            <span className="text-xs font-mono text-muted-silver">Strict Evidence Gate</span>
          </div>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={weightComparisonData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#D8DDD5" />
                <XAxis dataKey="stage" stroke="#65756F" fontSize={11} />
                <YAxis stroke="#19463F" fontSize={11} unit=" kg" width={52} />
                <Tooltip contentStyle={TOOLTIP_STYLE} />
                <Bar isAnimationActive={false} dataKey="kg" name="Weight (kg)" radius={[6, 6, 0, 0]}>
                  <Cell fill="#A67B29" />
                  <Cell fill="#19463F" />
                  <Cell fill="#397C69" />
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </GlassPanel>
      </div>

      {/* Row 3: Request Completion Status + Before/After Inspection Comparison */}
      <div className="grid lg:grid-cols-12 gap-6">
        <GlassPanel className="lg:col-span-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-display font-semibold text-ink-primary">
              Request Workflow Status
            </h2>
            <span className="text-xs font-mono text-muted-silver">
              {data?.total_requests ?? 0} total tasks
            </span>
          </div>
          <div className="h-56 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data?.request_status_breakdown || []}>
                <CartesianGrid strokeDasharray="3 3" stroke="#D8DDD5" />
                <XAxis dataKey="label" stroke="#65756F" fontSize={11} />
                <YAxis stroke="#19463F" fontSize={11} allowDecimals={false} width={34} />
                <Tooltip contentStyle={TOOLTIP_STYLE} />
                <Bar isAnimationActive={false} dataKey="count" name="Requests" fill="#456D86" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </GlassPanel>

        <GlassPanel className="lg:col-span-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-display font-semibold text-ink-primary flex items-center gap-2">
              <Camera className="w-4 h-4 text-[#19463F]" />
              Before & After Inspection Comparison
            </h2>
            <span className="text-xs font-mono text-muted-silver">Evidence Completeness</span>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 text-xs">
            <div className="p-3.5 rounded-xl bg-obsidian/55 border border-white/10">
              <span className="text-muted-silver block">Before Photos Logged</span>
              <strong className="text-2xl font-mono text-soft-ivory">
                {ba?.with_before_photo ?? 0}
              </strong>
            </div>
            <div className="p-3.5 rounded-xl bg-obsidian/55 border border-white/10">
              <span className="text-muted-silver block">After Photos Logged</span>
              <strong className="text-2xl font-mono text-emerald-aqua">
                {ba?.with_after_photo ?? 0}
              </strong>
            </div>
            <div className="p-3.5 rounded-xl bg-obsidian/55 border border-white/10">
              <span className="text-muted-silver block">Paired Before & After</span>
              <strong className="text-2xl font-mono text-champagne">
                {ba?.with_both_photos ?? 0}
              </strong>
            </div>
            <div className="p-3.5 rounded-xl bg-obsidian/55 border border-white/10">
              <span className="text-muted-silver block">Cleanups Completed</span>
              <strong className="text-2xl font-mono text-soft-ivory">
                {ba?.cleanup_completed ?? 0}
              </strong>
            </div>
            <div className="p-3.5 rounded-xl bg-obsidian/55 border border-white/10 sm:col-span-2">
              <span className="text-muted-silver block">Mean Reported Blockage</span>
              <strong className="text-2xl font-mono text-risk-high">
                {ba?.average_blockage_pct ?? 0}%
              </strong>
            </div>
          </div>
        </GlassPanel>
      </div>

      {/* Row 4: RainClock Intervention Feasibility */}
      {data?.rainclock_feasibility && (
        <GlassPanel className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-lg font-display font-semibold text-ink-primary flex items-center gap-2">
              <Clock className="w-4 h-4 text-[#19463F]" />
              RainClock Intervention Feasibility Snapshot
            </h2>
            <span className="text-xs font-mono text-muted-silver">
              Usable Window: {data.rainclock_feasibility.usable_window_minutes} min (incl.{" "}
              {data.rainclock_feasibility.safety_buffer_minutes}m buffer) ·{" "}
              {data.rainclock_feasibility.feasible_count} feasible / {data.rainclock_feasibility.deferred_count} deferred
            </span>
          </div>
          <div className="grid md:grid-cols-3 gap-4 text-xs">
            {rcStrategies.map((st, idx) =>
              st ? (
                <div
                  key={idx}
                  className={`p-4 rounded-xl border space-y-1.5 ${
                    st.label.includes("RainClock")
                      ? "bg-[#E8F1ED]/70 border-[#19463F]/40"
                      : "bg-obsidian/55 border-white/10"
                  }`}
                >
                  <p className="font-semibold text-soft-ivory text-sm">{st.label}</p>
                  <p className="text-muted-silver">{st.description}</p>
                  <div className="flex justify-between pt-2 border-t border-white/10 font-mono">
                    <span>Feasible Sites: {st.locations_covered}</span>
                    <span>High/Crit: {st.high_risk_covered}</span>
                  </div>
                </div>
              ) : null
            )}
          </div>
        </GlassPanel>
      )}

      {/* Row 5: Recovery Traceability Ledger & Audit Trail */}
      <div className="grid lg:grid-cols-12 gap-6">
        <GlassPanel className="lg:col-span-7 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-display font-semibold text-ink-primary flex items-center gap-2">
              <Recycle className="w-4 h-4 text-[#19463F]" />
              Recovery Traceability Matrix
            </h2>
            <span className="text-xs font-mono text-muted-silver">Batch Provenance</span>
          </div>
          <div className="table-wrapper" tabIndex={0} role="region" aria-label="Recovery traceability ledger">
            <table role="table" className="w-full text-xs text-left border-collapse">
              <thead>
                <tr className="border-b border-white/10 uppercase tracking-wider text-muted-silver">
                  <th className="py-2.5 pr-3">Batch</th>
                  <th className="py-2.5 pr-3">Station</th>
                  <th className="py-2.5 pr-3">Weight</th>
                  <th className="py-2.5 pr-3">Status</th>
                  <th className="py-2.5">Receipt</th>
                </tr>
              </thead>
              <tbody>
                {filteredRecoveryTraceability.map((rec) => (
                  <tr key={rec.id} className="border-b border-white/5">
                    <td className="py-2.5 pr-3 font-mono text-sea-glass">{rec.recovery_number}</td>
                    <td className="py-2.5 pr-3 font-medium text-soft-ivory">{rec.location_name}</td>
                    <td className="py-2.5 pr-3 font-mono">{rec.measured_weight_kg} kg</td>
                    <td className="py-2.5 pr-3 uppercase font-mono">{rec.verification_status}</td>
                    <td className="py-2.5 font-mono text-muted-silver">
                      {rec.receipt_reference || "Pending handoff"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </GlassPanel>

        <GlassPanel className="lg:col-span-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-display font-semibold text-ink-primary">
              Session Audit Trail
            </h2>
            <span className="text-xs font-mono text-muted-silver">Latest Events</span>
          </div>
          <div className="space-y-2 max-h-64 overflow-y-auto text-xs">
            {(data?.audit_trail || []).slice(0, 10).map((entry) => (
              <div
                key={entry.id}
                className="p-2.5 rounded-xl bg-obsidian/55 border border-white/10 flex items-center justify-between gap-2"
              >
                <div className="min-w-0">
                  <p className="font-mono font-medium text-soft-ivory truncate">
                    {entry.action.replace(/_/g, " ")}
                  </p>
                  <p className="text-[11px] text-muted-silver truncate">
                    {entry.entity_type} · {entry.entity_id}
                  </p>
                </div>
                <span className="font-mono text-[10px] text-muted-silver shrink-0">
                  {formatDateTime(entry.timestamp)}
                </span>
              </div>
            ))}
          </div>
        </GlassPanel>
      </div>

      {/* Explicit Provenance & Non-Fabrication Disclosure */}
      <GlassPanel variant="elevated" className="space-y-2 text-xs text-muted-silver">
        <div className="flex items-center gap-2 text-soft-ivory font-semibold text-sm">
          <Info className="w-4 h-4 text-emerald-aqua" /> Provenance & Scientific Honesty Statement
        </div>
        <p className="leading-relaxed">
          {data?.provenance_note} Latest observation timestamp:{" "}
          <span className="font-mono text-soft-ivory">
            {formatDateTime(data?.data_freshness?.latest_observation_at)}
          </span>
          . Uncalibrated AI accuracy percentages, unmeasured carbon savings, and unverified ocean plastic
          prevention claims are intentionally omitted.
        </p>
      </GlassPanel>
    </div>
  );
}
