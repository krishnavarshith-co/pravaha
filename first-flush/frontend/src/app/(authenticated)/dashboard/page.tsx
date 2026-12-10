"use client";

import { DataUnavailable } from "@/components/ui/DataUnavailable";
import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import dynamic from "next/dynamic";
import {
  Activity,
  AlertTriangle,
  ArrowUpRight,
  ClipboardList,
  CloudRain,
  Eye,
  MapPin,
  Recycle,
  RefreshCw,
  Scale,
  Search,
} from "lucide-react";
import toast from "react-hot-toast";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";
import { useDemo } from "@/components/demo/DemoContext";
import type {
  AnalyticsSummary,
  ForecastPoint,
  MonitoringLocation,
  RequestItem,
  RiskAssessment,
} from "@/lib/types";
import { formatDateTime, formatWeight, getErrorMessage, timeAgo } from "@/lib/utils";
import {
  GlassDropdown,
  GlassMetricCard,
  GlassModal,
  GlassPanel,
  PageSkeleton,
  RiskStatusBadge,
} from "@/components/ui/LiquidGlass";

const CoastalOperations = dynamic(() => import("@/components/dashboard/CoastalOperations"), { ssr: false, loading: () => <div className="skeleton h-[480px] w-full"/> });

export default function DashboardPage() {
  const { user } = useAuth();
  const { isDemoSession, demoState, scenarioVersion, setPresentationOpen, setPresentationHidden } = useDemo();
  const [analytics, setAnalytics] = useState<AnalyticsSummary | null>(null);
  const [locations, setLocations] = useState<MonitoringLocation[]>([]);
  const [risks, setRisks] = useState<RiskAssessment[]>([]);
  const [forecasts, setForecasts] = useState<ForecastPoint[]>([]);
  const [requests, setRequests] = useState<RequestItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [refreshing, setRefreshing] = useState(false);

  const [searchQuery, setSearchQuery] = useState("");
  const [riskFilter, setRiskFilter] = useState("all");
  const [selectedLoc, setSelectedLoc] = useState<MonitoringLocation | null>(null);

  const fetchDashboard = useCallback(async () => {
    const [aData, locData, riskData, fData, reqData] = await Promise.all([
      api.getAnalytics(),
      api.getLocations(true),
      api.getLatestRisks().catch(() => [] as RiskAssessment[]),
      api.getForecast(24).catch(() => [] as ForecastPoint[]),
      api.getRequests({ limit: 20 }).catch(() => [] as RequestItem[]),
    ]);
    setAnalytics(aData);
    setLocations(locData);
    setRisks(riskData);
    setForecasts(fData);
    setRequests(reqData);
  }, []);

  const handleManualRefresh = async () => {
    setRefreshing(true);
    try {
      await fetchDashboard();
      toast.success("Dashboard synced with persisted records");
    } catch (err: unknown) {
      toast.error(getErrorMessage(err, "Failed to load dashboard"));
    } finally {
      setRefreshing(false);
    }
  };

  useEffect(() => {
    let active = true;
    Promise.all([
      api.getAnalytics(),
      api.getLocations(true),
      api.getLatestRisks().catch(() => [] as RiskAssessment[]),
      api.getForecast(24).catch(() => [] as ForecastPoint[]),
      api.getRequests({ limit: 20 }).catch(() => [] as RequestItem[]),
    ])
      .then(([aData, locData, riskData, fData, reqData]) => {
        if (!active) return;
        setAnalytics(aData);
        setLocations(locData);
        setRisks(riskData);
        setForecasts(fData);
        setRequests(reqData);
      })
      .catch((err: unknown) => {
        if (active) { setLoadError(getErrorMessage(err, "Failed to load dashboard")); toast.error(getErrorMessage(err, "Failed to load dashboard")); }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [scenarioVersion]);

  const riskByLoc = useMemo(() => {
    const map = new Map<string, RiskAssessment>();
    risks.forEach((r) => map.set(r.location_id, r));
    return map;
  }, [risks]);

  const rainfallStats = useMemo(() => {
    const observed = forecasts.filter((f) => f.data_kind === "observed");
    const upcoming = forecasts.filter((f) => f.data_kind !== "observed");
    const latestObs = observed[observed.length - 1];
    const peakUpcoming = upcoming.reduce<ForecastPoint | null>(
      (max, cur) => ((cur.precipitation_mm ?? 0) > (max?.precipitation_mm ?? -1) ? cur : max),
      null
    );
    const isDemo = forecasts.length > 0 ? forecasts[0].is_demo_data : true;
    return { latestObs, peakUpcoming, isDemo, source: forecasts[0]?.source || "demo-scenario" };
  }, [forecasts]);

  const highCriticalCount = useMemo(
    () =>
      risks.filter(
        (r) => r.risk_category === "high" || r.risk_category === "critical"
      ).length,
    [risks]
  );

  const activeInterventionsCount = useMemo(
    () =>
      requests.filter((r) =>
        ["approved", "assigned", "in_progress"].includes(r.status)
      ).length,
    [requests]
  );

  const filteredLocations = useMemo(() => {
    return locations.filter((loc) => {
      const r = riskByLoc.get(loc.id);
      const cat = (r?.risk_category || "unassessed").toLowerCase();
      const matchesFilter = riskFilter === "all" || cat === riskFilter;
      const q = searchQuery.trim().toLowerCase();
      const matchesSearch =
        !q ||
        loc.name.toLowerCase().includes(q) ||
        loc.location_id.toLowerCase().includes(q) ||
        (loc.land_use || "").toLowerCase().includes(q);
      return matchesFilter && matchesSearch;
    });
  }, [locations, riskByLoc, riskFilter, searchQuery]);

  if (loading) return <PageSkeleton />;
  if (loadError) return <DataUnavailable message={loadError}/>;

  const selectedRisk = selectedLoc ? riskByLoc.get(selectedLoc.id) : undefined;

  return (
    <div className="command-center p-4 md:p-6 lg:p-8 mx-auto space-y-6">
      <div className="command-masthead">
      {/* Header */}
      <div className="command-title flex flex-col justify-between gap-4">
        <div>
          <p className="eyebrow mb-3">COMMAND CENTER</p>
          <h1 aria-label="Command Center — Coastal Operations" className="text-2xl md:text-3xl font-semibold tracking-tight text-soft-ivory">
            Coastal Operations.
          </h1>
          <p className="text-sm text-muted-silver mt-1">
            Signed in as <span className="text-soft-ivory font-medium">{user?.full_name}</span> ·{" "}
            <span className="capitalize">{user?.role?.replace(/_/g, " ")}</span>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {isDemoSession && (
            <button
              type="button"
              onClick={() => {
                setPresentationOpen(true);
                setPresentationHidden(false);
              }}
              className="btn-secondary text-xs px-4 py-2 min-h-[38px]"
              data-testid="command-center-presentation-btn"
            >
              Open Presentation Guide
            </button>
          )}
          <Link prefetch={false} href="/daily-monitoring" className="btn-primary text-xs px-4 py-2 min-h-[38px]">
            + Record Inspection
          </Link>
          <button
            type="button"
            onClick={handleManualRefresh}
            disabled={refreshing}
            className="btn-secondary text-xs px-4 py-2 min-h-[38px]"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? "animate-spin" : ""}`} />
            Refresh
          </button>
        </div>
      </div>

      {/* Primary KPI Grid — Actionable Navigation */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <Link prefetch={false} href="/digital-twin" className="block focus:outline-none">
          <GlassMetricCard
            title="Monitored Sites"
            value={analytics?.active_locations ?? 0}
            subtitle={`${highCriticalCount} high/critical priority · +${analytics?.supporting_nodes ?? 2} network nodes`}
            provenance="persisted"
            icon={<MapPin className="w-5 h-5" />}
          />
        </Link>
        <Link prefetch={false} href="/requests" className="block focus:outline-none">
          <GlassMetricCard
            title="Workflow Queue"
            value={analytics?.pending_requests ?? 0}
            subtitle={`${activeInterventionsCount} active interventions · ${analytics?.total_requests ?? 0} total`}
            provenance="persisted"
            icon={<ClipboardList className="w-5 h-5" />}
          />
        </Link>
        <Link prefetch={false} href="/daily-monitoring" className="block focus:outline-none">
          <GlassMetricCard
            title="Measured Collected"
            value={formatWeight(analytics?.total_weight_kg)}
            subtitle={`From ${analytics?.total_cleanups ?? 0} logged field cleanups`}
            provenance="observed"
            icon={<Scale className="w-5 h-5" />}
          />
        </Link>
        <Link prefetch={false} href="/recovery" className="block focus:outline-none">
          <GlassMetricCard
            title="Verified Recovery"
            value={analytics?.verified_recoveries ?? 0}
            subtitle={`${analytics?.unverified_recoveries ?? 0} pending · ${analytics?.partner_accepted_count ?? 0} partner-accepted`}
            provenance="persisted"
            icon={<Recycle className="w-5 h-5" />}
          />
        </Link>
      </div>

      </div>
      {isDemoSession && (
        <div
          className="px-4 py-2.5 rounded-2xl border border-[#AE9470]/45 bg-[#F1EBE1]/75 flex flex-wrap items-center justify-between gap-2 text-xs text-[#182D29]"
          data-testid="command-center-demo-banner"
        >
          <span>
            <strong className="font-semibold text-[#19463F]">
              {demoState?.scenario_name || "Mumbai Coastal Intelligence — First Flush Scenario"}
            </strong>{" "}
            · Simulated demonstration workspace isolated from real municipal records.
          </span>
          <span className="font-mono text-[11px] text-[#65756F]">
            Lead window: {demoState?.forecast_lead_hours ?? 3.5}h · Dry spell: {demoState?.dry_days ?? 12}d
          </span>
        </div>
      )}
      <CoastalOperations locations={locations} risks={riskByLoc} forecasts={forecasts} analytics={analytics} onDetails={setSelectedLoc} rainfall={demoState?.active_rainfall_mm_hr ?? 0}/>
      {/* Rainfall Context Banner */}
      <GlassPanel variant="elevated" className="grid md:grid-cols-3 gap-5 items-center">
        <div className="flex items-start gap-3.5">
          <div className="w-11 h-11 rounded-xl bg-sea-glass/10 border border-sea-glass/25 flex items-center justify-center text-sea-glass shrink-0">
            <CloudRain className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <p className="text-xs uppercase tracking-wider text-muted-silver font-medium">
                Observed Rainfall Context
              </p>
              <span className="text-[10px] px-2 py-0.5 rounded-full bg-white/5 border border-white/10 text-muted-silver">
                {rainfallStats.isDemo ? "Demo Scenario" : "Open-Meteo"}
              </span>
            </div>
            <p className="text-xl font-semibold text-soft-ivory tabular-nums mt-1">
              {rainfallStats.latestObs?.precipitation_mm != null ? `${rainfallStats.latestObs.precipitation_mm} mm/hr` : "No observed data"}
            </p>
            <p className="text-xs text-muted-silver mt-0.5">
              Source: {rainfallStats.source} · {analytics?.rain_events_count ?? 0} recorded rain event(s)
            </p>
          </div>
        </div>

        <div className="md:border-l md:border-white/10 md:pl-5">
          <p className="text-xs uppercase tracking-wider text-muted-silver font-medium">
            Upcoming Forecast Peak
          </p>
          <p className="text-xl font-semibold text-champagne tabular-nums mt-1">
            {rainfallStats.peakUpcoming?.precipitation_mm != null ? `${rainfallStats.peakUpcoming.precipitation_mm} mm/hr` : "No forecast data"}
          </p>
          <p className="text-xs text-muted-silver mt-0.5">
            {rainfallStats.peakUpcoming
              ? `Expected around ${formatDateTime(rainfallStats.peakUpcoming.forecast_time)}`
              : "No upcoming storm peak in window"}
          </p>
        </div>

        <div className="md:border-l md:border-white/10 md:pl-5 flex flex-col sm:flex-row md:flex-col lg:flex-row gap-2.5 lg:items-center lg:justify-end">
          <Link prefetch={false} href="/rainclock" className="btn-secondary text-xs px-3.5 py-2 min-h-[38px]">
            Open RainClock
          </Link>
          <Link prefetch={false} href="/unexpected-rainfall" className="btn-secondary text-xs px-3.5 py-2 min-h-[38px]">
            Unexpected Rain Mode
          </Link>
        </div>
      </GlassPanel>

      {/* Priority Intervention Queue (Top Ranked Sites) */}
      <GlassPanel className="space-y-3" data-testid="command-priority-queue">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-semibold text-ink-primary">Priority Station Watchlist</h2>
            <p className="text-xs text-ink-secondary">
              Highest-ranked monitored stations ordered by illustrative unweighted/renormalized score.
            </p>
          </div>
          <Link prefetch={false} href="/rainclock" className="text-xs font-medium text-[#19463F] hover:underline inline-flex items-center gap-1">
            Plan dispatch in RainClock <ArrowUpRight className="w-3.5 h-3.5" />
          </Link>
        </div>
        <div className="grid md:grid-cols-3 gap-3">
          {locations
            .filter((l) => l.is_monitored)
            .sort((a, b) => (riskByLoc.get(b.id)?.total_risk_score ?? -1) - (riskByLoc.get(a.id)?.total_risk_score ?? -1))
            .slice(0, 3)
            .map((loc, idx) => {
              const r = riskByLoc.get(loc.id);
              return (
                <button
                  key={loc.id}
                  type="button"
                  onClick={() => setSelectedLoc(loc)}
                  className="text-left p-3.5 rounded-xl bg-[#FAF9F6] hover:bg-[#F2F1EB] border border-[#D9DFD7] transition-colors flex items-center justify-between gap-3 cursor-pointer"
                >
                  <div className="min-w-0">
                    <span className="font-mono text-[11px] font-semibold text-[#52645E]">
                      #{idx + 1} · {loc.location_id}
                    </span>
                    <p className="text-sm font-semibold text-[#182D29] truncate">{loc.name}</p>
                    <p className="text-xs text-[#52645E] capitalize">{(loc.drainage_type || "drainage channel").replace(/_/g, " ")}</p>
                  </div>
                  <RiskStatusBadge category={r?.risk_category} score={r?.total_risk_score} />
                </button>
              );
            })}
        </div>
      </GlassPanel>

      {/* Interactive Location Overview */}
      <GlassPanel>
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-5">
          <div>
            <h2 className="text-lg font-semibold text-soft-ivory">
              Monitored Catchment Locations
            </h2>
            <p className="text-xs text-muted-silver mt-0.5">
              5 conceptual monitored stations · Click any row for drill-down inspection
            </p>
          </div>

          <div className="flex flex-col sm:flex-row gap-3">
            <search>
              <div className="relative">
                <Search className="w-4 h-4 text-muted-silver absolute left-3 top-1/2 -translate-y-1/2" aria-hidden="true" />
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Filter by ID, name, land use..."
                  aria-label="Search monitoring locations"
                  className="glass-input pl-9 pr-3 py-2 text-xs min-h-[40px] w-full sm:w-56"
                />
              </div>
            </search>
            <GlassDropdown
              value={riskFilter}
              onChange={setRiskFilter}
              options={[
                { value: "all", label: "All Risk Tiers" },
                { value: "critical", label: "Critical" },
                { value: "high", label: "High" },
                { value: "moderate", label: "Moderate" },
                { value: "low", label: "Low" },
              ]}
            />
          </div>
        </div>

        <div className="table-wrapper" tabIndex={0} role="region" aria-label="Monitoring locations status table">
          <table role="table" className="responsive-ledger w-full text-sm text-left border-collapse">
            <thead>
              <tr className="border-b border-white/10 text-xs uppercase tracking-wider text-muted-silver">
                <th className="py-3 pr-4 font-medium">Station</th>
                <th className="py-3 pr-4 font-medium">Code</th>
                <th className="py-3 pr-4 font-medium">Drain Type</th>
                <th className="py-3 pr-4 font-medium">Land Use</th>
                <th className="py-3 pr-4 font-medium">Risk Heuristic</th>
                <th className="py-3 font-medium text-right">Details</th>
              </tr>
            </thead>
            <tbody>
              {filteredLocations.map((loc) => {
                const risk = riskByLoc.get(loc.id);
                return (
                  <tr
                    key={loc.id}
                    className="border-b border-white/5 hover:bg-white/[0.03] transition-colors"
                  >
                    <th data-label="Station" scope="row" className="py-3.5 pr-4 font-medium text-soft-ivory">
                      {loc.name}
                    </th>
                    <td data-label="Code" className="py-3.5 pr-4 font-mono text-xs text-sea-glass">
                      {loc.location_id}
                    </td>
                    <td data-label="Drain Type" className="py-3.5 pr-4 capitalize text-muted-silver">
                      {loc.drainage_type?.replace(/_/g, " ") || "—"}
                    </td>
                    <td data-label="Land Use" className="py-3.5 pr-4 capitalize text-muted-silver">
                      {loc.land_use?.replace(/_/g, " ") || "—"}
                    </td>
                    <td data-label="Risk Heuristic" className="py-3.5 pr-4">
                      <div className="flex items-center gap-2">
                        <RiskStatusBadge
                          category={risk?.risk_category}
                          score={risk?.total_risk_score}
                        />
                        {risk && risk.missing_data_warnings?.length > 0 && (
                          <span
                            title={risk.missing_data_warnings.join(" ")}
                            className="text-risk-moderate"
                          >
                            <AlertTriangle className="w-3.5 h-3.5" aria-label="Missing data warning" />
                          </span>
                        )}
                      </div>
                    </td>
                    <td data-label="Details" className="py-3.5 text-right">
                      <button
                        type="button"
                        onClick={() => setSelectedLoc(loc)}
                        className="text-xs font-medium text-emerald-aqua hover:underline cursor-pointer"
                      >
                        Drill down
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {filteredLocations.length === 0 && (
          <div className="text-center py-10 text-sm text-muted-silver">
            No monitoring locations match your filter criteria.
          </div>
        )}
      </GlassPanel>

      {/* Recent Observations & Data Freshness */}
      <div className="grid lg:grid-cols-12 gap-6 items-start min-w-0">
        <GlassPanel className="lg:col-span-7 space-y-4 min-w-0">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-semibold text-soft-ivory">Recent Field Observations</h2>
            <Link prefetch={false} href="/daily-monitoring" className="text-xs text-emerald-aqua hover:underline inline-flex items-center gap-1">
              All {analytics?.total_observations ?? ""} inspections <ArrowUpRight className="w-3.5 h-3.5" />
            </Link>
          </div>
          {analytics && analytics.recent_observations.length > 0 ? (
            <div className="space-y-2.5">
              {analytics.recent_observations.slice(0, 5).map((obs) => (
                <div
                  key={obs.id}
                  className="flex items-center justify-between gap-3 p-3 rounded-xl bg-obsidian/50 border border-white/5"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-soft-ivory truncate">
                      {obs.location_name}{" "}
                      <span className="font-mono text-xs text-muted-silver">
                        ({obs.location_code})
                      </span>
                    </p>
                    <p className="text-xs text-muted-silver">
                      {timeAgo(obs.date)} · Accumulation:{" "}
                      <span className="capitalize">
                        {obs.plastic_accumulation?.replace(/_/g, " ") || "not logged"}
                      </span>
                    </p>
                  </div>
                  <div className="text-right shrink-0">
                    <span className="text-[11px] uppercase px-2 py-0.5 rounded-full bg-white/5 text-muted-silver">
                      {obs.status}
                    </span>
                    <p className="text-xs font-mono text-emerald-aqua mt-1 tabular-nums">
                      {obs.weight_is_measured ? formatWeight(obs.weight_kg) : "No weight"}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="text-center py-8 text-sm text-muted-silver">
              <Eye className="w-6 h-6 mx-auto mb-2 opacity-50" />
              No observations recorded yet.
            </div>
          )}
        </GlassPanel>

        <GlassPanel className="lg:col-span-5 space-y-4">
          <div className="flex items-center gap-2 text-sea-glass">
            <Activity className="w-4 h-4" />
            <h2 className="text-lg font-semibold text-soft-ivory">Data Freshness & Provenance</h2>
          </div>
          <dl className="space-y-3 text-sm">
            <div className="flex justify-between gap-3 py-2 border-b border-white/5">
              <dt className="text-muted-silver">Latest Field Inspection</dt>
              <dd className="text-soft-ivory font-mono text-xs">
                {formatDateTime(analytics?.data_freshness?.latest_observation_at)}
              </dd>
            </div>
            <div className="flex justify-between gap-3 py-2 border-b border-white/5">
              <dt className="text-muted-silver">Weather Feed</dt>
              <dd className="text-soft-ivory font-mono text-xs">
                {analytics?.data_freshness?.forecast_source} (
                {analytics?.data_freshness?.forecast_is_demo ? "Demo" : "Live"})
              </dd>
            </div>
            <div className="flex justify-between gap-3 py-2 border-b border-white/5">
              <dt className="text-muted-silver">Sites Flagging Missing Data</dt>
              <dd className="text-champagne font-mono text-xs tabular-nums">
                {analytics?.sites_with_missing_data ?? 0} of {analytics?.active_locations ?? 0}
              </dd>
            </div>
          </dl>
          <p className="text-xs text-muted-silver/85 leading-relaxed">
            {analytics?.provenance_note}
          </p>
        </GlassPanel>
      </div>

      {/* Drill-down Modal */}
      <GlassModal
        open={!!selectedLoc}
        onClose={() => setSelectedLoc(null)}
        title={selectedLoc?.name || "Location Detail"}
        subtitle={selectedLoc ? `${selectedLoc.location_id} · Conceptual catchment station` : undefined}
      >
        {selectedLoc && (
          <div className="space-y-4 text-sm">
            <p className="text-muted-silver">{selectedLoc.description}</p>
            <div className="grid grid-cols-2 gap-3">
              <div className="p-3 rounded-xl bg-obsidian/60 border border-white/10">
                <span className="text-xs text-muted-silver block">Drain Dimensions</span>
                <span className="font-mono text-soft-ivory">
                  {selectedLoc.drainage_width_m}m W × {selectedLoc.drainage_depth_m}m D
                </span>
              </div>
              <div className="p-3 rounded-xl bg-obsidian/60 border border-white/10">
                <span className="text-xs text-muted-silver block">Current Heuristic Risk</span>
                <div className="mt-1">
                  <RiskStatusBadge
                    category={selectedRisk?.risk_category}
                    score={selectedRisk?.total_risk_score}
                  />
                </div>
              </div>
            </div>
            {selectedRisk?.missing_data_warnings && selectedRisk.missing_data_warnings.length > 0 && (
              <div className="p-3 rounded-xl bg-risk-moderate/10 border border-risk-moderate/25 text-xs text-risk-moderate space-y-1">
                {selectedRisk.missing_data_warnings.map((w, i) => (
                  <p key={i}>• {w}</p>
                ))}
              </div>
            )}
            <div className="flex justify-end gap-3 pt-2">
              <Link prefetch={false}
                href="/digital-twin"
                className="btn-secondary text-xs px-4 py-2"
                onClick={() => setSelectedLoc(null)}
              >
                Inspect in Digital Twin
              </Link>
              <Link prefetch={false}
                href="/daily-monitoring"
                className="btn-primary text-xs px-4 py-2"
                onClick={() => setSelectedLoc(null)}
              >
                Log Field Inspection
              </Link>
            </div>
          </div>
        )}
      </GlassModal>
    </div>
  );
}
