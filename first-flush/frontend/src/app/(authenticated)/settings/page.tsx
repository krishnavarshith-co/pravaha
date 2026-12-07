"use client";
import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  CheckCircle2,
  AlertCircle,
  Database,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  RefreshCw,
} from "lucide-react";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";
import { useUIPreferences, type RenderingQuality } from "@/lib/ui-preferences";
import type { HealthStatus, VisionStatus } from "@/lib/types";
import { GlassPanel } from "@/components/ui/LiquidGlass";
import { PravahaBrand } from "@/components/brand/PravahaBrand";

export default function SettingsPage() {
  const { user } = useAuth();
  const { preferences, systemReduced, update } = useUIPreferences();
  const [health, setHealth] = useState<HealthStatus | null>(null),
    [vision, setVision] = useState<VisionStatus | null>(null),
    [pending, setPending] = useState(true),
    [checked, setChecked] = useState(""),
    [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let active = true;
    Promise.allSettled([api.health(), api.getVisionStatus()]).then(([h, v]) => {
      if (!active) return;
      setHealth(h.status === "fulfilled" ? h.value : null);
      setVision(v.status === "fulfilled" ? v.value : null);
      setPending(false);
      setChecked(new Date().toLocaleTimeString("en-IN"));
    });
    return () => {
      active = false;
    };
  }, [attempt]);
  return (
    <div className="p-8 space-y-7">
      <header className="flex flex-wrap justify-between gap-5">
        <div>
          <p className="eyebrow mb-3">Workspace / Configuration</p>
          <h1>Settings & system diagnostics</h1>
          <p className="text-muted-silver mt-3">
            Your workspace, preferences, and verified integration state.
          </p>
        </div>
        <button
          className="btn-secondary self-start"
          disabled={pending}
          onClick={() => {
            setPending(true);
            setAttempt((n) => n + 1);
          }}
        >
          <RefreshCw size={16} className={pending ? "animate-spin" : ""} />
          {pending ? "Checking…" : "Refresh diagnostics"}
        </button>
      </header>
      <div className="settings-grid">
        <GlassPanel>
          <div className="flex gap-3 items-center mb-5">
            <ShieldCheck size={20} className="text-sea-glass" />
            <h2>Account & permissions</h2>
          </div>
          <dl className="space-y-5">
            <div>
              <dt className="text-xs text-muted-silver">Signed in as</dt>
              <dd className="text-xl mt-1">{user?.full_name}</dd>
            </div>
            <div>
              <dt className="text-xs text-muted-silver">Email</dt>
              <dd className="break-all">{user?.email}</dd>
            </div>
            <div>
              <dt className="text-xs text-muted-silver">Assigned role</dt>
              <dd className="capitalize">{user?.role.replace(/_/g, " ")}</dd>
            </div>
          </dl>
          <p className="text-sm text-muted-silver mt-5">
            Approval and verification permissions are enforced by the server.
          </p>
          <Link prefetch={false} href="/profile" className="btn-secondary mt-5">
            View account
          </Link>
        </GlassPanel>
        <GlassPanel>
          <div className="flex gap-3 items-center">
            <SlidersHorizontal size={20} className="text-champagne" />
            <h2>Appearance & accessibility</h2>
          </div>
          <label className="settings-row">
            <span>
              Reduce motion
              <p>
                {systemReduced
                  ? "Your system currently requests reduced motion."
                  : "Pause decorative motion and shorten transitions."}
              </p>
            </span>
            <input
              type="checkbox"
              checked={preferences.reduceMotion}
              onChange={(e) => update({ reduceMotion: e.target.checked })}
            />
          </label>
          <label className="settings-row">
            <span>
              Comfortable reading
              <p>Larger interface text and more room in data tables.</p>
            </span>
            <input
              type="checkbox"
              checked={preferences.comfortable}
              onChange={(e) => update({ comfortable: e.target.checked })}
            />
          </label>
          <label className="settings-row">
            <span>3D rendering quality<p>Auto adapts pixel density. Performance disables scene shadows.</p></span>
            <select aria-label="3D rendering quality" className="glass-input px-3 py-2" value={preferences.renderingQuality} onChange={e=>update({renderingQuality:e.target.value as RenderingQuality})}>
              <option value="auto">Auto</option><option value="cinematic">Cinematic</option><option value="balanced">Balanced</option><option value="performance">Performance</option>
            </select>
          </label>
          <div className="settings-row">
            <span>
              Color appearance<p>Oceanic Atelier · Ocean Crystal · Porcelain contrast</p>
            </span>
            <span className="text-xs text-ink-secondary">Oceanic Atelier</span>
          </div>
          <p className="text-xs text-muted-silver mt-5">
            Preferences are saved on this device. Use ⌘K / Ctrl+K to navigate.
          </p>
        </GlassPanel>
        <GlassPanel>
          <div className="flex gap-3 items-center mb-5">
            <Database size={20} className="text-sea-glass" />
            <h2>Backend & data sources</h2>
          </div>
          <div role="status" className="flex gap-2 items-center text-lg">
            {!pending &&
              (health?.status === "healthy" ? (
                <CheckCircle2 className="text-risk-low" size={20} />
              ) : (
                <AlertCircle className="text-risk-moderate" size={20} />
              ))}
            {pending
              ? "Checking backend…"
              : health?.status || "Connection unavailable"}
          </div>
          <dl className="passport-facts">
            <div>
              <dt>Environment</dt>
              <dd>{health?.environment || "Unconfirmed"}</dd>
            </div>
            <div>
              <dt>API version</dt>
              <dd>{health?.version || "Unconfirmed"}</dd>
            </div>
            <div>
              <dt>Last checked</dt>
              <dd>{checked || "Pending"}</dd>
            </div>
            <div>
              <dt>Weather source</dt>
              <dd>
                <Link
                  prefetch={false}
                  href="/forecast-intelligence"
                  className="text-sea-glass underline"
                >
                  Inspect forecast provenance
                </Link>
              </dd>
            </div>
          </dl>
        </GlassPanel>
        <GlassPanel>
          <div className="flex gap-3 items-center mb-5">
            <Sparkles size={20} className="text-champagne" />
            <h2>AI & scoring methodology</h2>
          </div>
          <p className="font-medium">
            {pending
              ? "Checking AI integration…"
              : vision
                ? vision.available
                  ? `Configured · ${vision.provider} / ${vision.model}`
                  : "AI screening not configured"
                : "AI status unavailable"}
          </p>
          <p className="text-sm text-muted-silver mt-3">
            {vision?.reason ||
              "Manual inspection remains available regardless of AI integration status."}
          </p>
          <div className="mt-6 pt-5 border-t border-white/10">
            <p className="text-sm">Risk model · v1.0-illustrative</p>
            <p className="text-xs text-muted-silver mt-2">
              Rainfall 30% · Dry period 20% · Historical plastic 20% · Drainage
              15% · Land use 15%. A weighted heuristic, not a calibrated
              probability.
            </p>
          </div>
        </GlassPanel>
      </div>
      <GlassPanel className="flex flex-wrap justify-between items-center gap-6">
        <PravahaBrand />
        <div className="text-sm text-muted-silver">
          <p>PRAVAHA · Predicting the First Flush</p>
          <p className="text-xs mt-1">
            IIT Bombay Techfest InnovateX 2026 — Grand Finals
          </p>
        </div>
        <Link
          prefetch={false}
          href="/image-credits"
          className="text-sm text-sea-glass"
        >
          Photography credits
        </Link>
      </GlassPanel>
    </div>
  );
}
