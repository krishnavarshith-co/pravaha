"use client";

import React, { useEffect, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import {
  BookOpen,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Eye,
  EyeOff,
  Maximize2,
  Minimize2,
  MonitorPlay,
  Presentation,
  Users,
  X,
} from "lucide-react";
import { useDemo } from "./DemoContext";

export interface PresentationStage {
  number: string;
  title: string;
  route: string;
  explanation: string;
  suggestedAction: string;
  keyInnovation: string;
  expectedOutcome: string;
}

export const PRESENTATION_STAGES: PresentationStage[] = [
  {
    number: "01",
    title: "Command Center",
    route: "/dashboard",
    explanation:
      "Unifies observed drainage intelligence, upcoming rainfall peak (26 mm/hr), and active workflow KPIs inside one coastal cockpit.",
    suggestedAction:
      "Click between MUM-DR-004 (Worli Market Nala) and MUM-DR-003 (Dharavi Link Collector) in the 3D overview inspector.",
    keyInnovation:
      "Strict provenance separation: persisted measurements never blur with illustrative planning projections.",
    expectedOutcome:
      "Judges immediately see 5 monitored stations, 8 sample observations (21 kg measured), and 0 kg unverified recovery.",
  },
  {
    number: "02",
    title: "Daily Monitoring",
    route: "/daily-monitoring",
    explanation:
      "Equips municipal field crews with mobile-ready condition logging, scale-measured weights, and before/after sample photography.",
    suggestedAction:
      "Open Inspect Photos on Worli Market Nala (14.6 kg) to scrub the interactive before/after cleanup comparison slider.",
    keyInnovation:
      "Manual operator verification remains active alongside transparent disclosure when cloud vision credentials are offline.",
    expectedOutcome:
      "Demonstrates verifiable ground-truth drainage blockage and weight logs feeding downstream risk calculations.",
  },
  {
    number: "03",
    title: "Forecast Intelligence",
    route: "/forecast-intelligence",
    explanation:
      "Pairs observed 0.8 mm/hr conditions with hourly 26 mm/hr storm ramp predictions arriving after a 12-day dry spell.",
    suggestedAction:
      "Switch Demo Scenarios in the top bar (e.g., Normal vs Forecast Rainfall) to watch forecast peaks and risk tiers adapt.",
    keyInnovation:
      "Explicit 5-factor weighted prioritization heuristic (30/20/20/15/15) that flags missing data instead of fabricating zeros.",
    expectedOutcome:
      "Shows Worli Market Nala ranked highest priority while Dharavi flags incomplete field input honesty warnings.",
  },
  {
    number: "04",
    title: "Catchment Digital Twin",
    route: "/digital-twin",
    explanation:
      "Combines coastal GIS, catchment tributary topology (MUM-JUNC-A → MUM-OUT-01), and real-time 3D weather response.",
    suggestedAction:
      "Increase Scenario Rainfall intensity or toggle the 3D Scene / Topology tabs to observe station color & water response.",
    keyInnovation:
      "Topology-aware catchment twin connecting upstream drains cleanly through interceptor junctions to the coastal outfall.",
    expectedOutcome:
      "Rainfall slider shifts risk indicators, updates hydrological animations, and refreshes station mitigation briefs live.",
  },
  {
    number: "05",
    title: "RainClock Intervention Planner",
    route: "/rainclock",
    explanation:
      "Computes feasible pre-rain drain cleaning schedules given travel time (20m), inspection (25m), cleaning (55m), crews, and buffer (15m).",
    suggestedAction:
      "Reduce Forecast Rain Arrival from 3.5 hrs to 1.5 hrs (or switch teams from 2 to 1) and compare the 3 strategy cards.",
    keyInnovation:
      "Solves for execution feasibility before storm onset rather than naive risk-only queues that strand workers in rain.",
    expectedOutcome:
      "Tightening the arrival window shrinks feasible dispatches cleanly while preserving mandatory supervisor sign-off.",
  },
  {
    number: "06",
    title: "Unexpected Rainfall Response",
    route: "/unexpected-rainfall",
    explanation:
      "Handles unforecast downpours by immediately activating an active-drain safety lockout and pivoting teams to post-rain inspections.",
    suggestedAction:
      "Click Simulate Unexpected Rainfall (34 mm/hr), inspect the safety lockout alert, then verify Supervisor Clearance.",
    keyInnovation:
      "Human-in-the-loop safety governance: ending a timer never re-authorizes drain entry without verified runoff clearance.",
    expectedOutcome:
      "RainClock active-drain dispatch locks cleanly while post-rainfall inspection tasks generate in the workflow queue.",
  },
  {
    number: "07",
    title: "Evidence-Verified Recovery",
    route: "/recovery",
    explanation:
      "Tracks captured plastic from drain sweep to recycling handoff using photo gates, scale weights, receipts, and QR traceability.",
    suggestedAction:
      "Open REC-DEMO-001 (Worli 14.6 kg), attach a sample evidence photo, click Analyst Verification, and record partner receipt.",
    keyInnovation:
      "Evidence-Gated Recovery Reporting: collected kilograms stay Pending until photographic proof and verified scale weight are approved.",
    expectedOutcome:
      "Verified recovery rises from 0 kg to 14.6 kg live in the ledger and propagates automatically into Analytics.",
  },
  {
    number: "08",
    title: "Analytics and Impact",
    route: "/analytics",
    explanation:
      "Aggregates persisted demo session outcomes across rainfall, risk tiers, before/after photos, RainClock feasibility, and audit logs.",
    suggestedAction:
      "Compare Sample Collected Weight vs Sample Verified Recovery and inspect the live Audit Trail generated during the demo.",
    keyInnovation:
      "Every chart derives directly from server session state with zero random placeholders or fake carbon claims.",
    expectedOutcome:
      "Complete end-to-end accountability ready for IIT Bombay Techfest InnovateX jury cross-examination.",
  },
];

export function PresentationGuide() {
  const pathname = usePathname();
  const router = useRouter();
  const {
    isDemoSession,
    presentationOpen,
    setPresentationOpen,
    presentationHidden,
    setPresentationHidden,
    presentationStageIndex,
    setPresentationStageIndex,
    audienceView,
    setAudienceView,
  } = useDemo();

  const [isFullscreen, setIsFullscreen] = useState(false);
  const [notesOpen, setNotesOpen] = useState(false);

  useEffect(() => {
    const syncFs = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener("fullscreenchange", syncFs);
    return () => document.removeEventListener("fullscreenchange", syncFs);
  }, []);

  // Automatically collapse guidance drawer when entering the Digital Twin
  const [prevPathname, setPrevPathname] = useState(pathname);
  if (pathname !== prevPathname) {
    setPrevPathname(pathname);
    if (pathname.startsWith("/digital-twin")) {
      setNotesOpen(false);
    }
  }

  // Keep stage index synchronized when user navigates via sidebar during presentation
  useEffect(() => {
    if (!presentationOpen) return;
    const matchIdx = PRESENTATION_STAGES.findIndex(
      (s) => pathname === s.route || pathname.startsWith(`${s.route}/`)
    );
    if (matchIdx >= 0 && matchIdx !== presentationStageIndex) {
      setPresentationStageIndex(matchIdx);
    }
  }, [pathname, presentationOpen, presentationStageIndex, setPresentationStageIndex]);

  if (!isDemoSession || !presentationOpen) return null;

  const stage = PRESENTATION_STAGES[presentationStageIndex] || PRESENTATION_STAGES[0];

  const goToStage = (idx: number) => {
    const clamped = Math.max(0, Math.min(PRESENTATION_STAGES.length - 1, idx));
    setPresentationStageIndex(clamped);
    const target = PRESENTATION_STAGES[clamped];
    if (target && pathname !== target.route) {
      router.push(target.route);
    }
  };

  const toggleFullscreen = async () => {
    try {
      if (document.fullscreenElement) {
        await document.exitFullscreen();
      } else {
        await document.documentElement.requestFullscreen?.();
      }
    } catch {
      // Non-fatal in headless/restricted contexts
    }
  };

  if (presentationHidden) {
    return (
      <div
        className="relative z-[500] mx-4 md:mx-6 mt-2 flex items-center justify-between gap-3 px-3.5 py-2 rounded-xl presentation-guide-rail text-xs"
        data-testid="presentation-guide-collapsed"
      >
        <div className="flex items-center gap-2.5 min-w-0">
          <Presentation className="w-3.5 h-3.5 text-[#19463F] shrink-0" aria-hidden="true" />
          <span className="font-mono text-[11px] font-semibold text-[#19463F]">
            STAGE {stage.number} / 08
          </span>
          <span className="font-editorial text-base text-[#182D29] truncate">{stage.title}</span>
        </div>
        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            disabled={presentationStageIndex === 0}
            onClick={() => goToStage(presentationStageIndex - 1)}
            aria-label="Previous stage"
            className="p-1.5 rounded-lg border border-[#D5CFC4] bg-[#FAF9F6] text-[#182D29] disabled:opacity-40 cursor-pointer"
          >
            <ChevronLeft className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            disabled={presentationStageIndex === PRESENTATION_STAGES.length - 1}
            onClick={() => goToStage(presentationStageIndex + 1)}
            aria-label="Next stage"
            className="p-1.5 rounded-lg border border-[#D5CFC4] bg-[#FAF9F6] text-[#182D29] disabled:opacity-40 cursor-pointer"
          >
            <ChevronRight className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => setPresentationHidden(false)}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#19463F] text-[#FAF9F6] text-[11px] font-medium cursor-pointer"
            data-testid="show-presentation-guide-btn"
          >
            <Eye className="w-3 h-3" aria-hidden="true" />
            Show Guide
          </button>
        </div>
      </div>
    );
  }

  return (
    <section
      aria-label="Guided Presentation Mode"
      className="relative z-[500] presentation-toolbar-v4 px-4 md:px-6"
      data-testid="presentation-guide-panel"
    >
      {/* Compact 56–68px Presenter Toolbar */}
      <div className="min-h-[56px] py-1.5 flex flex-wrap lg:flex-nowrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <span className="inline-flex items-center px-2 py-1 rounded-md bg-[#19463F] text-[#FAF9F6] font-mono text-[11px] font-semibold tracking-[0.04em] whitespace-nowrap shrink-0">
            {stage.number} / 08
          </span>
          <h2 className="text-sm font-semibold text-[#182D29] truncate max-w-[180px] 2xl:max-w-[235px]">
            {stage.number} — {stage.title}
          </h2>
          {audienceView && (
            <span className="hidden sm:inline-flex items-center px-2 py-0.5 rounded-full bg-[#B5D3D2]/35 border border-[#B5D3D2] font-mono text-[10px] font-semibold text-[#19463F] shrink-0">
              Audience
            </span>
          )}
        </div>

        {/* Compact inline stage pills 01..08 */}
        <div
          role="tablist"
          aria-label="Presentation stages"
          className="hidden xl:flex items-center gap-1"
        >
          {PRESENTATION_STAGES.map((st, idx) => {
            const active = idx === presentationStageIndex;
            return (
              <button
                key={st.number}
                type="button"
                role="tab"
                aria-selected={active}
                aria-label={`${st.number} ${st.title}`}
                title={`${st.number} — ${st.title}`}
                onClick={() => goToStage(idx)}
                className={`h-7 min-w-[28px] px-2 rounded-md font-mono text-[11px] font-medium border cursor-pointer transition-colors ${
                  active
                    ? "bg-[#19463F] text-[#FAF9F6] border-[#19463F]"
                    : "bg-[#FDFCF9] text-[#52645E] border-[#D9DFD7] hover:border-[#AE9470] hover:text-[#182D29]"
                }`}
                data-testid={`presentation-stage-tab-${st.number}`}
              >
                {st.number}
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap lg:flex-nowrap items-center gap-1 shrink-0">
          <button
            type="button"
            disabled={presentationStageIndex === 0}
            onClick={() => goToStage(presentationStageIndex - 1)}
            className="inline-flex items-center gap-1 px-2 py-1 rounded-lg border border-[#D9DFD7] bg-[#FDFCF9] hover:bg-[#F2F1EB] text-xs font-medium text-[#182D29] disabled:opacity-40 cursor-pointer"
            data-testid="presentation-prev-btn"
          >
            <ChevronLeft className="w-3.5 h-3.5" aria-hidden="true" />
            <span className="hidden sm:inline">Previous</span>
          </button>
          <button
            type="button"
            disabled={presentationStageIndex === PRESENTATION_STAGES.length - 1}
            onClick={() => goToStage(presentationStageIndex + 1)}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#19463F] hover:bg-[#133832] text-xs font-medium text-[#FAF9F6] disabled:opacity-40 cursor-pointer"
            data-testid="presentation-next-btn"
          >
            <span>Next</span>
            <ChevronRight className="w-3.5 h-3.5" aria-hidden="true" />
          </button>

          {/* Presenter View vs Audience View Switch */}
          <button
            type="button"
            onClick={() => {
              setAudienceView((v) => !v);
              setNotesOpen(false);
            }}
            aria-pressed={audienceView}
            className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg border text-xs font-medium cursor-pointer transition-colors ${
              audienceView
                ? "bg-[#19463F]/10 border-[#19463F] text-[#19463F]"
                : "bg-[#FDFCF9] border-[#D9DFD7] text-[#52645E] hover:text-[#182D29]"
            }`}
            data-testid="presentation-view-mode-btn"
            title={audienceView ? "Switch to Presenter View" : "Switch to Audience View (clean stage bar)"}
          >
            {audienceView ? (
              <Users className="w-3.5 h-3.5" aria-hidden="true" />
            ) : (
              <MonitorPlay className="w-3.5 h-3.5" aria-hidden="true" />
            )}
            <span className="hidden md:inline">{audienceView ? "Audience" : "Presenter"}</span>
          </button>

          {!audienceView && (
            <button
              type="button"
              onClick={() => setNotesOpen((o) => !o)}
              aria-expanded={notesOpen}
              className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg border text-xs font-medium cursor-pointer transition-colors ${
                notesOpen
                  ? "bg-[#F2F1EB] border-[#AE9470] text-[#182D29]"
                  : "bg-[#FDFCF9] border-[#D9DFD7] text-[#52645E] hover:text-[#182D29]"
              }`}
              data-testid="presentation-notes-btn"
            >
              <BookOpen className="w-3.5 h-3.5" aria-hidden="true" />
              <span className="hidden lg:inline">Notes</span>
              {notesOpen ? (
                <ChevronUp className="w-3 h-3" aria-hidden="true" />
              ) : (
                <ChevronDown className="w-3 h-3" aria-hidden="true" />
              )}
            </button>
          )}

          <button
            type="button"
            onClick={toggleFullscreen}
            aria-label={isFullscreen ? "Exit fullscreen presentation" : "Enter fullscreen presentation"}
            className="inline-flex items-center gap-1 px-2 py-1 rounded-lg border border-[#D9DFD7] bg-[#FDFCF9] hover:bg-[#F2F1EB] text-xs font-medium text-[#182D29] cursor-pointer"
            data-testid="presentation-fullscreen-btn"
          >
            {isFullscreen ? (
              <Minimize2 className="w-3.5 h-3.5" aria-hidden="true" />
            ) : (
              <Maximize2 className="w-3.5 h-3.5" aria-hidden="true" />
            )}
            <span className="hidden 2xl:inline">{isFullscreen ? "Exit" : "Fullscreen"}</span>
          </button>

          <button
            type="button"
            onClick={() => setPresentationHidden(true)}
            aria-label="Hide Guide"
            title="Hide Presentation Guide"
            className="inline-flex items-center gap-1 px-2 py-1 rounded-lg border border-[#D9DFD7] bg-[#FDFCF9] hover:bg-[#F2F1EB] text-xs font-medium text-[#52645E] cursor-pointer"
            data-testid="hide-presentation-guide-btn"
          >
            <EyeOff className="w-3.5 h-3.5" aria-hidden="true" />
            <span className="hidden 2xl:inline">Hide Guide</span>
          </button>
          <button
            type="button"
            onClick={() => setPresentationOpen(false)}
            aria-label="Close Presentation Mode"
            className="p-1.5 rounded-lg text-[#52645E] hover:text-[#182D29] hover:bg-[#F2F1EB] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Responsive Stage Selector Strip on < xl screens */}
      <div
        role="tablist"
        aria-label="Presentation stages compact"
        className="flex xl:hidden items-center gap-1 overflow-x-auto pb-2"
      >
        {PRESENTATION_STAGES.map((st, idx) => {
          const active = idx === presentationStageIndex;
          return (
            <button
              key={`mobile-${st.number}`}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => goToStage(idx)}
              className={`shrink-0 px-2 py-1 rounded-md font-mono text-[11px] border cursor-pointer ${
                active
                  ? "bg-[#19463F] text-[#FAF9F6] border-[#19463F]"
                  : "bg-[#FDFCF9] text-[#52645E] border-[#D9DFD7]"
              }`}
            >
              {st.number} {st.title}
            </button>
          );
        })}
      </div>

      {/* Expandable Presenter Notes Popover Drawer (hidden in Audience View & auto-collapsed on Digital Twin) */}
      {!audienceView && notesOpen && (
        <div
          className="presentation-notes-drawer -mx-4 md:-mx-6 px-4 md:px-6 py-3.5 grid sm:grid-cols-2 xl:grid-cols-4 gap-3 text-xs"
          data-testid="presentation-notes-drawer"
        >
          <div className="p-3 rounded-xl bg-[#FAF9F6] border border-[#D9DFD7]">
            <p className="font-mono text-[11px] font-semibold text-[#7E6542] mb-1">
              Presenter Narrative
            </p>
            <p className="text-[#182D29] leading-relaxed">{stage.explanation}</p>
          </div>
          <div className="p-3 rounded-xl bg-[#FAF9F6] border border-[#D9DFD7]">
            <p className="font-mono text-[11px] font-semibold text-[#19463F] mb-1">
              Suggested Live Action
            </p>
            <p className="text-[#52645E] leading-relaxed">{stage.suggestedAction}</p>
          </div>
          <div className="p-3 rounded-xl bg-[#FAF9F6] border border-[#D9DFD7]">
            <p className="font-mono text-[11px] font-semibold text-[#7E6542] mb-1">
              Key Innovation
            </p>
            <p className="text-[#52645E] leading-relaxed">{stage.keyInnovation}</p>
          </div>
          <div className="p-3 rounded-xl bg-[#FAF9F6] border border-[#D9DFD7]">
            <p className="font-mono text-[11px] font-semibold text-[#19463F] mb-1">
              Expected Outcome
            </p>
            <p className="text-[#52645E] leading-relaxed">{stage.expectedOutcome}</p>
          </div>
        </div>
      )}
    </section>
  );
}
