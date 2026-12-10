"use client";

import { useReducedMotion } from "framer-motion";

import { DataUnavailable } from "@/components/ui/DataUnavailable";
import React, { useEffect, useMemo, useState } from "react";
import { AlertTriangle, CloudRain, RefreshCw } from "lucide-react";
import toast from "react-hot-toast";
import {
  Bar,
  BarChart,
  CartesianGrid,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { api } from "@/lib/api";
import { useDemo } from "@/components/demo/DemoContext";
import type { ForecastPoint, MonitoringLocation, RiskAssessment } from "@/lib/types";
import { formatDateTime, formatTime, getErrorMessage } from "@/lib/utils";
import { GlassPanel, PageSkeleton, RiskStatusBadge } from "@/components/ui/LiquidGlass";

export default function ForecastIntelligencePage() {
  const { demoState, scenarioVersion } = useDemo();
  const reducedMotion = useReducedMotion();
  const [forecast, setForecast] = useState<ForecastPoint[]>([]);
  const [locations, setLocations] = useState<MonitoringLocation[]>([]);
  const [risks, setRisks] = useState<RiskAssessment[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [syncing, setSyncing] = useState(false);

  const load = async () => {
    const [fData, lData, rData] = await Promise.all([
      api.getForecast(48),
      api.getLocations(true),
      api.getLatestRisks(),
    ]);
    setForecast(fData);
    setLocations(lData);
    setRisks(rData);
  };

  useEffect(() => {
    let active = true;
    Promise.all([api.getForecast(48), api.getLocations(true), api.getLatestRisks()])
      .then(([fData, lData, rData]) => {
        if (!active) return;
        setForecast(fData);
        setLocations(lData);
        setRisks(rData);
      })
      .catch((err: unknown) => {
        if (active) { setLoadError(getErrorMessage(err, "Failed to load forecast intelligence")); toast.error(getErrorMessage(err, "Failed to load forecast intelligence")); }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [scenarioVersion]);

  const handleSyncOpenMeteo = async () => {
    setSyncing(true);
    try {
      const res = await api.syncOpenMeteo();
      if (res.synced) {
        toast.success(`Synced ${res.records} hourly records from Open-Meteo`);
        await load();
      } else {
        toast(res.message || "Open-Meteo unavailable; retaining demo scenario.");
      }
    } catch (err: unknown) {
      toast.error(getErrorMessage(err, "Sync failed"));
    } finally {
      setSyncing(false);
    }
  };

  const chartData = useMemo(
    () =>
      forecast.slice(0, 32).map((pt) => ({
        time: formatTime(pt.forecast_time),
        fullTime: formatDateTime(pt.forecast_time),
        observedMm: pt.data_kind === "observed" ? pt.precipitation_mm : null,
        forecastMm: pt.data_kind !== "observed" ? pt.precipitation_mm : null,
        kind: pt.data_kind,
      })),
    [forecast]
  );

  const chartAnnotations = useMemo(() => {
    const firstForecastIdx = chartData.findIndex((d) => d.kind !== "observed");
    const boundaryTime = firstForecastIdx >= 0 ? chartData[firstForecastIdx].time : undefined;
    const peakPoint = chartData.reduce<(typeof chartData)[number] | null>(
      (best, cur) => ((cur.forecastMm ?? -1) > (best?.forecastMm ?? -1) ? cur : best),
      null,
    );
    return { boundaryTime, peakPoint };
  }, [chartData]);

  if (loading) return <PageSkeleton />;
  if (loadError) return <DataUnavailable message={loadError}/>;

  const first = forecast[0];
  const locMap = new Map(locations.map((l) => [l.id, l]));

  return (
    <div className="p-4 md:p-6 lg:p-8 max-w-7xl mx-auto space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <p className="eyebrow mb-3">FORECAST / RISK INTELLIGENCE</p>
          <h1 className="text-2xl md:text-3xl font-semibold tracking-tight text-soft-ivory">
            Forecast & Risk Intelligence
          </h1>
          <p className="text-sm text-muted-silver mt-1">
            Distinguishes observed vs. forecasted rainfall and exposes weighted risk factor breakdowns.
          </p>
        </div>
        <button
          type="button"
          onClick={handleSyncOpenMeteo}
          disabled={syncing}
          className="btn-primary text-sm"
        >
          <RefreshCw className={`w-4 h-4 ${syncing ? "animate-spin" : ""}`} />
          {syncing ? "Syncing Open-Meteo..." : "Sync Live Open-Meteo"}
        </button>
      </div>

      {/* Provenance Banner & Key Forecast Conditions */}
      <GlassPanel variant="elevated" className="space-y-4 text-xs">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <CloudRain className="w-5 h-5 text-emerald-aqua shrink-0" />
            <div>
              <span className="font-semibold text-soft-ivory block">
                Active Feed Source: {first?.source || "Unavailable"}{" "}
                {first ? (first.is_demo_data ? "(Simulated Demo Scenario · Offline Ready)" : "(Retrieved forecast)") : "(No data loaded)"}
              </span>
              <span className="text-muted-silver">
                Data freshness: {formatDateTime(first?.retrieval_timestamp)}
              </span>
            </div>
          </div>
          <span className="px-3 py-1 rounded-full bg-white/5 border border-white/10 text-muted-silver">
            Observed Past Hours vs. Forecast Hours Separated
          </span>
        </div>

        <div className="grid grid-cols-2 md:grid-cols-4 gap-3 pt-3 border-t border-white/10">
          {(() => {
            const observedPts = forecast.filter((f) => f.data_kind === "observed");
            const futurePts = forecast.filter((f) => f.data_kind !== "observed");
            const latestObs = observedPts[observedPts.length - 1];
            const peakFuture = futurePts.reduce<ForecastPoint | null>(
              (best, cur) => ((cur.precipitation_mm ?? 0) > (best?.precipitation_mm ?? -1) ? cur : best),
              null
            );
            return (
              <>
                <div className="p-3 rounded-xl bg-obsidian/55 border border-white/10">
                  <span className="text-[10px] uppercase tracking-wider text-muted-silver block">Observed Rainfall</span>
                  <strong className="text-lg font-mono text-soft-ivory tabular-nums">
                    {(demoState?.active_rainfall_mm_hr ?? latestObs?.precipitation_mm ?? 0)} mm/hr
                  </strong>
                </div>
                <div className="p-3 rounded-xl bg-obsidian/55 border border-white/10">
                  <span className="text-[10px] uppercase tracking-wider text-muted-silver block">Forecast Peak</span>
                  <strong className="text-lg font-mono text-champagne tabular-nums">
                    {(demoState?.forecast_peak_mm_hr ?? peakFuture?.precipitation_mm ?? 0)} mm/hr
                  </strong>
                </div>
                <div className="p-3 rounded-xl bg-obsidian/55 border border-white/10">
                  <span className="text-[10px] uppercase tracking-wider text-muted-silver block">Expected Arrival</span>
                  <strong className="text-lg font-mono text-emerald-aqua tabular-nums">
                    {demoState ? `${demoState.forecast_lead_hours} hrs` : peakFuture ? formatDateTime(peakFuture.forecast_time) : "—"}
                  </strong>
                </div>
                <div className="p-3 rounded-xl bg-obsidian/55 border border-white/10">
                  <span className="text-[10px] uppercase tracking-wider text-muted-silver block">Antecedent Dry Period</span>
                  <strong className="text-lg font-mono text-soft-ivory tabular-nums">
                    {demoState?.dry_days ?? 12} days
                  </strong>
                </div>
              </>
            );
          })()}
        </div>
      </GlassPanel>

      {/* Hourly Rainfall Chart */}
      <GlassPanel className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-semibold text-soft-ivory">Hourly Precipitation Timeline (mm/hr)</h2>
          <div className="flex items-center gap-4 text-xs">
            <span className="inline-flex items-center gap-1.5 text-champagne">
              <span className="w-2.5 h-2.5 rounded bg-champagne" /> Observed
            </span>
            <span className="inline-flex items-center gap-1.5 text-emerald-aqua">
              <span className="w-2.5 h-2.5 rounded bg-emerald-aqua" /> Forecast
            </span>
          </div>
        </div>

        <div className="h-72 w-full">
          {chartData.length === 0 && <p className="text-muted-silver text-sm">No rainfall data available. Sync the source to retrieve a forecast.</p>}
          <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(155,175,177,0.12)" />
                <XAxis dataKey="time" stroke="var(--color-muted-silver)" fontSize={12} />
                <YAxis stroke="var(--color-muted-silver)" fontSize={12} unit="" label={{value:"mm/hr",position:"insideTopLeft",fill:"var(--color-muted-silver)",fontSize:12}} />
                <Tooltip
                  formatter={(value, name) => [`${value ?? 0} mm/hr`, String(name)]}
                  labelFormatter={(_, payload) => {
                    const row = payload?.[0]?.payload as { fullTime?: string; kind?: string } | undefined;
                    if (!row) return "";
                    return `${row.fullTime} (${row.kind === "observed" ? "Observed" : "Forecast"})`;
                  }}
                  contentStyle={{
                    backgroundColor: "#FDFCF9",
                    border: "1px solid #D9DFD7",
                    borderRadius: "10px",
                    color: "#182D29",
                    fontSize: "12px",
                  }}
                />
                {chartAnnotations.boundaryTime && (
                  <ReferenceLine
                    x={chartAnnotations.boundaryTime}
                    stroke="#AE9470"
                    strokeDasharray="4 4"
                    label={{
                      value: "Forecast Start",
                      position: "top",
                      fill: "#7E6542",
                      fontSize: 10,
                    }}
                  />
                )}
                {chartAnnotations.peakPoint && (chartAnnotations.peakPoint.forecastMm ?? 0) > 0 && (
                  <ReferenceLine
                    x={chartAnnotations.peakPoint.time}
                    stroke="#19463F"
                    strokeDasharray="3 3"
                    label={{
                      value: `Peak ${chartAnnotations.peakPoint.forecastMm} mm/hr`,
                      position: "insideTopRight",
                      fill: "#19463F",
                      fontSize: 10,
                    }}
                  />
                )}
                <Bar isAnimationActive={!reducedMotion} animationDuration={600} dataKey="observedMm" name="Observed (mm/hr)" fill="#AE9470" radius={[4, 4, 0, 0]} />
                <Bar isAnimationActive={!reducedMotion} animationDuration={600} dataKey="forecastMm" name="Forecast (mm/hr)" fill="#19463F" radius={[4, 4, 0, 0]} />
              </BarChart>
          </ResponsiveContainer>
        </div>
      </GlassPanel>

      {/* Transparent Weighted Scoring Matrix */}
      <GlassPanel className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-lg font-semibold text-soft-ivory">
              Weighted Risk Scoring Breakdown (30 / 20 / 20 / 15 / 15)
            </h2>
            <p className="text-xs text-muted-silver mt-0.5">
              Illustrative prioritization score (0–100) — NOT a calibrated statistical probability.
            </p>
          </div>
          <span className="text-xs font-mono text-sea-glass">v1.0-illustrative</span>
        </div>

        {risks.some((r) => (r.missing_data_warnings?.length ?? 0) > 0) && (
          <div className="p-3 rounded-xl bg-[#F2F1EB] border border-[#D9DFD7] text-xs text-[#52645E]" data-testid="forecast-renormalization-note">
            <strong className="text-[#182D29]">Effective Weight Renormalization Disclosure:</strong>{" "}
            When a monitoring station is missing an input (e.g., no submitted plastic log), nominal factor weights (30 / 20 / 20 / 15 / 15) proportionally rescale across available factors so total scoring remains normalized 0–100. Both nominal and effective weights are displayed below.
          </div>
        )}

        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
          {[...risks].sort((a,b)=>(b.total_risk_score ?? -1)-(a.total_risk_score ?? -1)).map((r) => {
            const loc = locMap.get(r.location_id);
            return (
              <div
                key={r.id}
                className="p-4 rounded-xl bg-obsidian/55 border border-white/10 space-y-3"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <span className="font-mono text-xs text-sea-glass">{loc?.location_id}</span>
                    <h3 className="font-semibold text-soft-ivory">{loc?.name || r.location_id}</h3>
                  </div>
                  <RiskStatusBadge category={r.risk_category} score={r.total_risk_score} />
                </div>

                {r.factor_contributions && (
                  <div className="space-y-1.5 text-xs pt-2 border-t border-white/10">
                    {Object.entries(r.factor_contributions).map(([k, f]) => {
                      const nominalPct = Math.round((f.weight ?? 0) * 100);
                      const effectivePct = Math.round(((f.adjusted_weight ?? f.weight) ?? 0) * 100);
                      const isRenormalized = f.status !== "missing" && Math.abs(effectivePct - nominalPct) >= 1;
                      return (
                        <div key={k} className="flex items-center justify-between gap-2">
                          <span className="capitalize text-muted-silver whitespace-nowrap">
                            {k === "antecedent_dry_period" ? "Dry period" : k.replace(/_/g, " ")}{" "}
                            <span className="font-mono text-[10px] opacity-75">({nominalPct}%)</span>
                          </span>
                          <span className="font-mono text-soft-ivory tabular-nums flex items-center gap-1.5 shrink-0">
                            {isRenormalized && (
                              <span
                                className="px-1.5 py-0.5 rounded bg-risk-moderate/12 text-risk-moderate text-[10px]"
                                title={`Renormalized from ${nominalPct}% nominal due to incomplete site factors`}
                              >
                                Eff {effectivePct}%
                              </span>
                            )}
                            {f.status === "missing" ? "Missing" : `${f.contribution} pts`}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                )}

                {r.missing_data_warnings?.length > 0 && (
                  <div className="p-2.5 rounded-lg bg-risk-moderate/10 border border-risk-moderate/20 text-[11px] text-risk-moderate flex items-start gap-1.5">
                    <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                    <span>{r.missing_data_warnings[0]}</span>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </GlassPanel>
    </div>
  );
}
