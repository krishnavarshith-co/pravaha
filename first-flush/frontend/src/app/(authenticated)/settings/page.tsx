"use client";

import React, { useEffect, useState } from "react";
import { CheckCircle2, Database, Settings as SettingsIcon, Sparkles } from "lucide-react";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";
import type { HealthStatus, VisionStatus } from "@/lib/types";
import { GlassPanel } from "@/components/ui/LiquidGlass";

export default function SettingsPage() {
  const { user } = useAuth();
  const [health, setHealth] = useState<HealthStatus | null>(null);
  const [vision, setVision] = useState<VisionStatus | null>(null);

  useEffect(() => {
    api.health().then(setHealth).catch(() => {});
    api.getVisionStatus().then(setVision).catch(() => {});
  }, []);

  return (
    <div className="p-4 md:p-6 lg:p-8 max-w-4xl mx-auto space-y-6">
      <div>
        <p className="eyebrow mb-3">WORKSPACE / ACCOUNT & PREFERENCES</p>
          <h1 className="text-2xl md:text-3xl font-semibold tracking-tight text-soft-ivory">
          Platform Settings & System Diagnostics
        </h1>
        <p className="text-sm text-muted-silver mt-1">
          Inspect live backend connectivity, AI vision availability, and model versioning.
        </p>
      </div>

      <GlassPanel variant="elevated" className="space-y-4">
        <div className="flex items-center gap-2 text-emerald-aqua">
          <Database className="w-4 h-4" />
          <h2 className="font-semibold text-soft-ivory">Backend & Data Provenance</h2>
        </div>
        <dl className="grid sm:grid-cols-2 gap-4 text-sm">
          <div className="p-3.5 rounded-xl bg-obsidian/55 border border-white/10">
            <dt className="text-xs text-muted-silver">API Health Status</dt>
            <dd className="mt-1 font-mono text-emerald-aqua flex items-center gap-1.5">
              <CheckCircle2 className="w-4 h-4" />
              {health?.status || "checking"} (v{health?.version || "1.0.0"})
            </dd>
          </div>
          <div className="p-3.5 rounded-xl bg-obsidian/55 border border-white/10">
            <dt className="text-xs text-muted-silver">Active Environment</dt>
            <dd className="mt-1 font-mono text-soft-ivory">{health?.environment || "development"}</dd>
          </div>
          <div className="p-3.5 rounded-xl bg-obsidian/55 border border-white/10">
            <dt className="text-xs text-muted-silver">Risk Scoring Version</dt>
            <dd className="mt-1 font-mono text-soft-ivory">v1.0-illustrative (30/20/20/15/15)</dd>
          </div>
          <div className="p-3.5 rounded-xl bg-obsidian/55 border border-white/10">
            <dt className="text-xs text-muted-silver">Signed-In Role</dt>
            <dd className="mt-1 capitalize text-soft-ivory">{user?.role?.replace(/_/g, " ")}</dd>
          </div>
        </dl>
      </GlassPanel>

      <GlassPanel className="space-y-3">
        <div className="flex items-center gap-2 text-sea-glass">
          <Sparkles className="w-4 h-4" />
          <h2 className="font-semibold text-soft-ivory">AI Vision Model Configuration</h2>
        </div>
        <p className="text-sm text-muted-silver">
          Status:{" "}
          <strong className="text-soft-ivory">
            {vision?.available ? `Configured (${vision.provider} / ${vision.model})` : "Not Configured"}
          </strong>
        </p>
        {vision?.reason && (
          <p className="text-xs text-champagne leading-relaxed">{vision.reason}</p>
        )}
      </GlassPanel>

      <GlassPanel className="space-y-2">
        <div className="flex items-center gap-2 text-muted-silver">
          <SettingsIcon className="w-4 h-4" />
          <h2 className="font-semibold text-soft-ivory">Competition Build Info</h2>
        </div>
        <p className="text-xs text-muted-silver leading-relaxed">
          Predicting the First Flush — Team Nxt Step Innovators (Krishna Varshith K, Sadhvi Sakinala, Veda) —
          IIT Bombay Techfest InnovateX 2026 Grand Finals.
        </p>
      </GlassPanel>
    </div>
  );
}
