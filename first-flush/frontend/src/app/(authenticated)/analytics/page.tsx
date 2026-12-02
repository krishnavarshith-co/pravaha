"use client";

import { useReducedMotion } from "framer-motion";

import React, { useEffect, useState } from "react";
import { BarChart3, Info, Scale, ShieldCheck } from "lucide-react";
import toast from "react-hot-toast";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { api } from "@/lib/api";
import type { AnalyticsSummary } from "@/lib/types";
import { formatDateTime, formatWeight } from "@/lib/utils";
import { GlassMetricCard, GlassPanel, PageSkeleton } from "@/components/ui/LiquidGlass";

const RISK_PIE_COLORS: Record<string, string> = {
  low: "#21C9A2",
  moderate: "#F5A623",
  high: "#E8732E",
  critical: "#D94545",
  unassessed: "#9BAFB1",
};

export default function AnalyticsPage() {
  const reducedMotion = useReducedMotion();
  const [data, setData] = useState<AnalyticsSummary | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api
      .getAnalytics()
      .then(setData)
      .catch((err) => toast.error(err.message || "Failed to load analytics"))
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <PageSkeleton />;

  const pieData = Object.entries(data?.risk_distribution || {})
    .filter(([, v]) => Number(v) > 0)
    .map(([name, value]) => ({ name, value: Number(value) }));

  return (
    <div className="p-4 md:p-6 lg:p-8 max-w-7xl mx-auto space-y-6">
      <div>
        <p className="eyebrow mb-3">EVIDENCE / MEASURED OUTCOMES</p>
          <h1 className="text-2xl md:text-3xl font-semibold tracking-tight text-soft-ivory">
          Analytics & Evidence Provenance
        </h1>
        <p className="text-sm text-muted-silver mt-1">
          Observed field measurements and operational throughput—kept strictly separate from simulated planning projections.
        </p>
      </div>

      {/* Summary KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <GlassMetricCard
          title="Field Observations"
          value={data?.total_observations ?? 0}
          subtitle={`${data?.submitted_observations ?? 0} submitted · ${data?.total_cleanups ?? 0} cleanups`}
          provenance="persisted"
          icon={<BarChart3 className="w-5 h-5" />}
        />
        <GlassMetricCard
          title="Measured Collected"
          value={formatWeight(data?.total_weight_kg)}
          subtitle="Explicit field scale entries only"
          provenance="observed"
          icon={<Scale className="w-5 h-5" />}
        />
        <GlassMetricCard
          title="Verified Recovery"
          value={formatWeight(data?.verified_weight_kg)}
          subtitle={`${data?.verified_recoveries ?? 0} verified / ${data?.unverified_recoveries ?? 0} pending`}
          provenance="persisted"
          icon={<ShieldCheck className="w-5 h-5" />}
        />
        <GlassMetricCard
          title="Task Completion Rate"
          value={`${data?.task_completion_rate_pct ?? 0}%`}
          subtitle={`${data?.completed_requests ?? 0} of ${data?.total_requests ?? 0} workflow tasks closed`}
          provenance="persisted"
        />
      </div>

      <div className="grid lg:grid-cols-12 gap-6">
        <GlassPanel className="lg:col-span-7 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-semibold text-soft-ivory">
              Inspections & Measured Kilograms by Station
            </h2>
            <span className="text-xs text-emerald-aqua">Observed Field Data</span>
          </div>
          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data?.inspections_per_location || []}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(155,175,177,0.12)" />
                <XAxis dataKey="code" stroke="#9BAFB1" fontSize={11} />
                <YAxis stroke="#9BAFB1" fontSize={11} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: "#101C22",
                    border: "1px solid rgba(131,217,200,0.25)",
                    borderRadius: "12px",
                    color: "#F6F8F6",
                    fontSize: "12px",
                  }}
                />
                <Bar isAnimationActive={!reducedMotion} animationDuration={600} dataKey="observations" name="Observations" fill="#83D9C8" radius={[4, 4, 0, 0]} />
                <Bar isAnimationActive={!reducedMotion} animationDuration={600} dataKey="measured_weight_kg" name="Measured (kg)" fill="#21C9A2" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </GlassPanel>

        <GlassPanel className="lg:col-span-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-semibold text-soft-ivory">Risk Tier Distribution</h2>
            <span className="text-xs text-champagne">Illustrative Heuristic</span>
          </div>
          <div className="h-60 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  isAnimationActive={!reducedMotion}
                  animationDuration={600}
                  data={pieData}
                  dataKey="value"
                  nameKey="name"
                  innerRadius={52}
                  outerRadius={84}
                  paddingAngle={4}
                >
                  {pieData.map((entry) => (
                    <Cell
                      key={entry.name}
                      fill={RISK_PIE_COLORS[entry.name] || "#9BAFB1"}
                    />
                  ))}
                </Pie>
                <Tooltip
                  contentStyle={{
                    backgroundColor: "#101C22",
                    border: "1px solid rgba(131,217,200,0.25)",
                    borderRadius: "12px",
                    color: "#F6F8F6",
                    fontSize: "12px",
                  }}
                />
              </PieChart>
            </ResponsiveContainer>
          </div>
          <div className="flex flex-wrap justify-center gap-3 text-xs">
            {pieData.map((item) => (
              <span key={item.name} className="inline-flex items-center gap-1.5 capitalize text-muted-silver">
                <span
                  className="w-2.5 h-2.5 rounded-full"
                  style={{ backgroundColor: RISK_PIE_COLORS[item.name] }}
                />
                {item.name}: {item.value}
              </span>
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
          {data?.provenance_note} Latest field observation timestamp:{" "}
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
