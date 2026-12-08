"use client";

import React, { useEffect, useId, useRef, useState } from "react";
import {
  CloudLightning,
  CloudRain,
  Compass,
  Presentation,
  Recycle,
  RotateCcw,
  ShieldAlert,
  ShieldCheck,
  Sun,
} from "lucide-react";
import { useAuth } from "@/lib/auth-context";
import type { DemoRole, DemoScenarioKey } from "@/lib/types";
import { useDemo } from "./DemoContext";

const SCENARIOS: Array<{
  key: DemoScenarioKey;
  label: string;
  description: string;
  icon: typeof Sun;
}> = [
  {
    key: "normal",
    label: "Normal Conditions",
    description: "Demonstrate daily inspections and preventive monitoring.",
    icon: Sun,
  },
  {
    key: "forecast",
    label: "Forecast Rainfall",
    description: "Demonstrate risk prioritization and RainClock planning.",
    icon: CloudRain,
  },
  {
    key: "unexpected",
    label: "Unexpected Rainfall",
    description: "Demonstrate safety lockout and adaptive response.",
    icon: CloudLightning,
  },
  {
    key: "recovery",
    label: "Post-Rain Recovery",
    description: "Demonstrate measured collection, verification and partner handoff.",
    icon: Recycle,
  },
];

const ROLE_OPTIONS: Array<{ value: DemoRole; label: string }> = [
  { value: "admin", label: "Administrator" },
  { value: "field_operator", label: "Field Operator" },
  { value: "analyst", label: "Analyst" },
];

export function DemoWorkspaceBar() {
  const { user } = useAuth();
  const {
    isDemoSession,
    demoState,
    demoBusy,
    switchScenario,
    switchRole,
    resetDemo,
    presentationOpen,
    setPresentationOpen,
    setPresentationHidden,
  } = useDemo();

  const [resetDialogOpen, setResetDialogOpen] = useState(false);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const dialogTitleId = useId();
  const dialogDescId = useId();

  useEffect(() => {
    const el = dialogRef.current;
    if (!el) return;
    if (resetDialogOpen && !el.open) {
      el.showModal();
    } else if (!resetDialogOpen && el.open) {
      el.close();
    }
  }, [resetDialogOpen]);

  if (!isDemoSession) return null;

  const currentScenario = demoState?.scenario_key || "forecast";
  const currentRole = (user?.role || demoState?.active_role || "admin") as DemoRole;

  return (
    <>
      <div
        className="demo-workspace-strip px-4 md:px-6 py-2 flex flex-wrap items-center justify-between gap-2.5 text-xs"
        data-testid="demo-workspace-bar"
      >
        {/* Left: Isolated Session Status & Role Switcher */}
        <div className="flex flex-wrap items-center gap-2 min-w-0">
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#19463F] text-[#FAF9F6] font-mono text-[10px] font-semibold tracking-[0.12em] uppercase">
            <Compass className="w-3 h-3" aria-hidden="true" />
            DEMO SESSION
          </span>

          <span className="hidden 2xl:inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#FAF9F6] border border-[#B8CBC3] text-[#182D29] font-mono text-[10px]">
            Mumbai First Flush · Offline Ready
          </span>

          {demoState?.safety_lockout_active ? (
            <span
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#B64C49]/14 border border-[#B64C49]/40 text-[#9A3735] font-mono text-[10px] font-semibold"
              data-testid="demo-safety-lockout-pill"
            >
              <ShieldAlert className="w-3 h-3" aria-hidden="true" />
              SAFETY LOCKOUT · {demoState.active_rainfall_mm_hr} mm/hr
            </span>
          ) : (
            <span className="hidden md:inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#FAF9F6] border border-[#D8DDD5] text-[#27634F] font-mono text-[10px]">
              <ShieldCheck className="w-3 h-3" aria-hidden="true" />
              Isolated Sandbox
            </span>
          )}

          <div className="flex items-center gap-1.5 pl-1">
            <label htmlFor="demo-role-switcher" className="text-[11px] text-[#65756F] font-medium">
              Role:
            </label>
            <select
              id="demo-role-switcher"
              value={currentRole}
              disabled={demoBusy}
              onChange={(e) => switchRole(e.target.value as DemoRole)}
              className="rounded-lg bg-[#FAF9F6] border border-[#AE9470]/60 px-2 py-1 text-[11px] font-medium text-[#182D29] cursor-pointer focus:outline-none focus:ring-2 focus:ring-[#19463F]"
              data-testid="demo-role-switcher"
            >
              {ROLE_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Center/Right: 4-Mode Scenario Switcher + Presentation + Reset */}
        <div className="flex flex-wrap items-center gap-2">
          <div
            role="group"
            aria-label="Demo Scenario Selector"
            className="flex flex-wrap items-center gap-1 p-0.5 rounded-xl bg-[#FAF9F6]/90 border border-[#D8D2C5]"
            data-testid="demo-scenario-selector"
          >
            {SCENARIOS.map((sc) => {
              const Icon = sc.icon;
              const active = currentScenario === sc.key;
              const lockedOut = Boolean(demoState?.safety_lockout_active) && sc.key !== "unexpected";
              return (
                <button
                  key={sc.key}
                  type="button"
                  disabled={demoBusy || lockedOut}
                  aria-pressed={active}
                  title={
                    lockedOut
                      ? "Locked under 34 mm/hr safety hold — complete Supervisor Clearance or use Reset Demo"
                      : sc.description
                  }
                  onClick={() => switchScenario(sc.key)}
                  data-testid={`scenario-btn-${sc.key}`}
                  className={`demo-scenario-pill inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-medium ${
                    active
                      ? sc.key === "unexpected"
                        ? "bg-[#B64C49] text-[#FAF9F6] shadow-xs cursor-pointer"
                        : "bg-[#19463F] text-[#FAF9F6] shadow-xs cursor-pointer"
                      : lockedOut
                        ? "text-[#909B96] opacity-55 cursor-not-allowed"
                        : "text-[#495D58] hover:text-[#182D29] hover:bg-[#F1EBE1] cursor-pointer"
                  }`}
                >
                  <Icon className="w-3 h-3 shrink-0" aria-hidden="true" />
                  <span>{sc.label}</span>
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={() => {
              setPresentationOpen((prev) => !prev);
              setPresentationHidden(false);
            }}
            aria-pressed={presentationOpen}
            className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-lg border text-[11px] font-semibold cursor-pointer transition-colors ${
              presentationOpen
                ? "bg-[#AE9470] text-[#FAF9F6] border-[#AE9470]"
                : "bg-[#FAF9F6] text-[#19463F] border-[#AE9470]/65 hover:bg-[#F1EBE1]"
            }`}
            data-testid="toggle-presentation-mode-btn"
          >
            <Presentation className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{presentationOpen ? "Presentation On" : "Presentation Mode"}</span>
          </button>

          <button
            type="button"
            disabled={demoBusy}
            onClick={() => setResetDialogOpen(true)}
            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#FAF9F6] hover:bg-[#F1EBE1] border border-[#D5CFC4] text-[11px] font-medium text-[#182D29] cursor-pointer transition-colors"
            data-testid="reset-demo-btn"
          >
            <RotateCcw className={`w-3 h-3 ${demoBusy ? "animate-spin" : ""}`} aria-hidden="true" />
            <span>Reset Demo</span>
          </button>
        </div>
      </div>

      {/* Native <dialog> Reset Confirmation following modern-web-guidance */}
      <dialog
        ref={dialogRef}
        aria-labelledby={dialogTitleId}
        aria-describedby={dialogDescId}
        onClose={() => setResetDialogOpen(false)}
        onClick={(e) => {
          const el = dialogRef.current;
          if (!el) return;
          const rect = el.getBoundingClientRect();
          const outside =
            e.clientX < rect.left ||
            e.clientX > rect.right ||
            e.clientY < rect.top ||
            e.clientY > rect.bottom;
          if (outside) setResetDialogOpen(false);
        }}
        {...({ closedby: "any" } as Record<string, string>)}
        className="m-auto w-full max-w-md rounded-2xl p-0 bg-transparent border-0"
      >
        <div className="p-6 rounded-2xl bg-[#FAF9F6] border border-[#AE9470] shadow-2xl space-y-4 text-[#182D29]">
          <div className="space-y-1.5">
            <span className="font-mono text-[10px] uppercase tracking-[0.18em] text-[#826B48]">
              Isolated Demo Session Control
            </span>
            <h1 id={dialogTitleId} className="font-editorial text-2xl font-normal text-[#182D29]">
              Reset Demonstration Workspace?
            </h1>
            <p id={dialogDescId} className="text-sm text-[#495D58] leading-relaxed">
              This restores only your isolated demonstration database to the initial{" "}
              <strong className="font-medium text-[#182D29]">
                Mumbai Coastal Intelligence — First Flush Scenario
              </strong>{" "}
              (8 sample observations, 21.0 kg collected, 0 kg verified recovery, 3h 30m lead window).
              Real operational records remain completely untouched, and Reset Demo does not represent operational supervisor safety clearance.
            </p>
          </div>

          <div className="flex items-center justify-end gap-2.5 pt-2">
            <button
              type="button"
              autoFocus
              onClick={() => setResetDialogOpen(false)}
              className="btn-secondary px-4 py-2 text-xs min-h-[38px]"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={demoBusy}
              onClick={async () => {
                await resetDemo();
                setResetDialogOpen(false);
              }}
              className="btn-primary px-4 py-2 text-xs min-h-[38px]"
              data-testid="confirm-reset-demo-btn"
            >
              <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
              Confirm Reset Demo
            </button>
          </div>
        </div>
      </dialog>
    </>
  );
}
