"use client";

import React, { useState } from "react";
import Link from "next/link";
import { motion, useReducedMotion } from "framer-motion";
import {
  Activity,
  ArrowRight,
  BarChart3,
  CheckCircle2,
  ClipboardList,
  CloudRain,
  Eye,
  GitBranch,
} from "lucide-react";
import { SectionArtwork } from "./SectionArtwork";
import { PlatinumTiltCard } from "@/components/ui/LiquidGlass";

interface WorkflowStage {
  id: string;
  step: string;
  label: string;
  title: string;
  description: string;
  artifact: string;
  guardrail: string;
  href: string;
  cta: string;
  icon: React.ComponentType<{ className?: string }>;
}

const STAGES: WorkflowStage[] = [
  {
    id: "observe",
    step: "01",
    label: "Observe",
    title: "Timestamped Street & Nala Logs",
    description:
      "Field inspectors record visual cleanliness grades, dry-spell duration, blockage presence, and photo evidence across coastal stormwater inlets.",
    artifact: "Inspection log + timestamped site evidence",
    guardrail: "Missing fields stay explicit—never silently zero-filled.",
    href: "/daily-monitoring",
    cta: "Open Daily Monitoring",
    icon: Eye,
  },
  {
    id: "analyze",
    step: "02",
    label: "Analyze",
    title: "Weighted First-Flush Risk Scoring",
    description:
      "Combine rainfall arrival forecast, antecedent dry days, plastic accumulation, blockage status, and land-use pressure under a transparent formula.",
    artifact: "0–100 priority index (30/20/20/15/15 weights)",
    guardrail: "Weighted prioritization aid—never presented as a flood simulation.",
    href: "/forecast-intelligence",
    cta: "Inspect Forecast Weights",
    icon: Activity,
  },
  {
    id: "prioritize",
    step: "03",
    label: "Prioritize",
    title: "Catchment Network Visualization",
    description:
      "Evaluate upstream accumulation corridors toward receiving outfalls in the 3D coastal district, geographic context view, or directional graph.",
    artifact: "Connected drainage route priority",
    guardrail: "Conceptual catchment routes clearly separated from field surveys.",
    href: "/digital-twin",
    cta: "Explore Digital Twin",
    icon: GitBranch,
  },
  {
    id: "act",
    step: "04",
    label: "Act",
    title: "RainClock Pre-Storm Dispatch",
    description:
      "Filter tasks that safely fit within the crew arrival window (travel + setup + clearing) and enforce automatic safety lockouts when rain is active.",
    artifact: "Human-approved dispatch & worker field tickets",
    guardrail: "Hard interlock suspends drain entry when rainfall starts.",
    href: "/rainclock",
    cta: "Open RainClock Planner",
    icon: CloudRain,
  },
  {
    id: "verify",
    step: "05",
    label: "Verify",
    title: "Weighed Recovery & Chain of Custody",
    description:
      "Log collected dry/wet plastic mass, bag counts, segregation notes, before/after clearing photos, and recycling partner handoff receipts.",
    artifact: "Auditable recovery passport per event",
    guardrail: "Every verified kilogram cites a recorded weighment and photo pair.",
    href: "/recovery",
    cta: "Inspect Recovery Passports",
    icon: CheckCircle2,
  },
  {
    id: "learn",
    step: "06",
    label: "Learn",
    title: "Catchment Evidence Review",
    description:
      "Compare recorded inspections and measured recovery across stations to inform the next field review. Automated seasonal calibration is not implemented.",
    artifact: "Station inspection & recovery summary",
    guardrail: "Distinguishes measured field mass from scenario projections.",
    href: "/analytics",
    cta: "View Analytics",
    icon: BarChart3,
  },
];

export function InteractiveWorkflow() {
  const [activeId, setActiveId] = useState<string>(STAGES[0].id);
  const reducedMotion = useReducedMotion();
  const activeIndex = STAGES.findIndex((s) => s.id === activeId);
  const activeStage = STAGES[activeIndex] ?? STAGES[0];
  const ActiveIcon = activeStage.icon;

  return (
    <section
      id="workflow-architecture"
      className="py-20 md:py-28 px-4 sm:px-6 lg:px-8 border-t border-arctic-silver/12 bg-gradient-to-b from-atlantic-black via-midnight-navy/55 to-atlantic-black"
    >
      <SectionArtwork variant="ribbon" />
      <div className="max-w-[1400px] mx-auto space-y-10">
        <div className="flex flex-col lg:flex-row lg:items-end lg:justify-between gap-6">
          <div className="max-w-2xl space-y-3">
            <p className="eyebrow">Connected Architecture</p>
            <h2
              className="font-display font-semibold tracking-tight text-ink-primary"
              style={{
                fontSize: "clamp(2.15rem, 3.6vw, 3.35rem)",
                lineHeight: 1.08,
              }}
            >
              One Closed Loop —{" "}
              <span className="font-editorial italic font-normal text-ocean-crystal">
                Observe to Verify
              </span>
            </h2>
            <p className="text-ink-secondary text-base leading-relaxed">
              Each module feeds downstream evidence to the next stage. Select any node
              along the operational current to inspect its inputs, guardrails, and output artifact.
            </p>
          </div>
          <Link
            prefetch={false}
            href="/methodology"
            className="btn-secondary text-sm self-start lg:self-auto"
          >
            <span>Inspect Scoring & Safety Spec</span>
            <ArrowRight className="w-4 h-4" aria-hidden="true" />
          </Link>
        </div>

        {/* Interactive Connected Node Ribbon */}
        <div className="relative">
          <div
            className="hidden lg:block absolute left-[6%] right-[6%] top-[34px] h-[2px] bg-arctic-silver/15 pointer-events-none"
            aria-hidden="true"
          >
            <motion.div
              className="h-full bg-gradient-to-r from-glacier-blue via-ocean-crystal to-glacial-platinum origin-left"
              initial={false}
              animate={{
                scaleX: Math.max(0.08, (activeIndex + 1) / STAGES.length),
              }}
              transition={{
                duration: reducedMotion ? 0 : 0.45,
                ease: [0.22, 1, 0.36, 1],
              }}
            />
          </div>

          <div
            role="tablist"
            aria-label="Closed-loop PRAVAHA workflow stages"
            className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 relative z-10"
          >
            {STAGES.map((stage, idx) => {
              const Icon = stage.icon;
              const isSelected = stage.id === activeId;
              const isPassed = idx <= activeIndex;
              return (
                <button
                  key={stage.id}
                  type="button"
                  role="tab"
                  aria-selected={isSelected}
                  onClick={() => setActiveId(stage.id)}
                  className={`group text-left rounded-2xl p-4 border transition-all cursor-pointer relative ${
                    isSelected
                      ? "bg-elevated-surface border-ocean-crystal/55 shadow-[0_14px_34px_-16px_rgba(155,211,213,0.45)]"
                      : isPassed
                        ? "bg-midnight-navy/92 border-arctic-silver/25 hover:border-ocean-crystal/40"
                        : "bg-midnight-navy/68 border-arctic-silver/12 hover:border-arctic-silver/28"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 mb-3">
                    <span
                      className={`w-9 h-9 rounded-xl flex items-center justify-center border transition-colors ${
                        isSelected
                          ? "bg-ocean-crystal/18 border-ocean-crystal text-ocean-crystal"
                          : "bg-atlantic-black/75 border-arctic-silver/15 text-ink-secondary group-hover:text-ink-primary"
                      }`}
                    >
                      <Icon className="w-4 h-4" />
                    </span>
                    <span className="font-mono text-xs text-ink-muted tabular-nums">
                      {stage.step}
                    </span>
                  </div>
                  <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-ocean-crystal mb-0.5">
                    {stage.label}
                  </p>
                  <p className="text-sm font-medium text-ink-primary leading-snug line-clamp-2">
                    {stage.title}
                  </p>
                </button>
              );
            })}
          </div>
        </div>

        {/* Selected Stage Architectural Detail Drawer */}
        <PlatinumTiltCard maxTilt={2} className="p-6 md:p-8">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
            <div className="lg:col-span-7 space-y-3">
              <div className="flex items-center gap-3">
                <span className="inline-flex items-center gap-1.5 text-xs font-mono uppercase tracking-[0.14em] text-ocean-crystal px-3 py-1 rounded-full bg-ocean-crystal/10 border border-ocean-crystal/25">
                  <ActiveIcon className="w-3.5 h-3.5" />
                  Stage {activeStage.step} · {activeStage.label}
                </span>
                <span className="text-xs font-mono text-ink-muted hidden sm:inline">
                  {activeIndex + 1} of {STAGES.length}
                </span>
              </div>
              <h3 className="text-2xl font-display font-semibold text-ink-primary tracking-tight">
                {activeStage.title}
              </h3>
              <p className="text-ink-secondary text-sm md:text-base leading-relaxed">
                {activeStage.description}
              </p>
            </div>

            <div className="lg:col-span-5 space-y-3 bg-atlantic-black/55 border border-arctic-silver/15 rounded-2xl p-5">
              <div>
                <p className="text-[11px] font-mono uppercase tracking-[0.12em] text-ink-muted">
                  Output Artifact
                </p>
                <p className="text-sm font-medium text-ink-primary mt-1 flex items-center gap-2">
                  <ClipboardList className="w-4 h-4 text-ocean-crystal shrink-0" />
                  {activeStage.artifact}
                </p>
              </div>
              <div className="pt-3 border-t border-arctic-silver/12">
                <p className="text-[11px] font-mono uppercase tracking-[0.12em] text-ink-muted">
                  Engineering Safeguard
                </p>
                <p className="text-xs text-ink-secondary mt-1 leading-relaxed">
                  {activeStage.guardrail}
                </p>
              </div>
              <div className="pt-2">
                <Link
                  prefetch={false}
                  href={activeStage.href}
                  className="btn-primary w-full text-xs"
                >
                  <span>{activeStage.cta}</span>
                  <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                </Link>
              </div>
            </div>
          </div>
        </PlatinumTiltCard>
      </div>
    </section>
  );
}
