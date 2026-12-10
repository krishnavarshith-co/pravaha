"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import {
  ArrowRight,
  BarChart3,
  Bookmark,
  Box,
  ChevronLeft,
  ChevronRight,
  Compass,
  GitCompare,
  GitFork,
  HelpCircle,
  LocateFixed,
  Map as MapIcon,
  Maximize2,
  Minimize2,
  Minus,
  Play,
  Plus,
  RotateCcw,
  Ruler,
  ShieldAlert,
  SlidersHorizontal,
  X,
} from "lucide-react";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";
import { useDemo } from "@/components/demo/DemoContext";
import { useUIPreferences, type RenderingQuality } from "@/lib/ui-preferences";
import { formatDateTime } from "@/lib/utils";
import type { MonitoringLocation, RiskAssessment } from "@/lib/types";
import {
  DEFAULT_LAYERS,
  formatDistance,
  GUIDE,
  haversineMeters,
  MAP_STYLES,
  riskColor,
  type AtlasLayersConfig,
  type AtlasView,
  type CameraCommand,
  type CameraSnapshot,
  type LayerKey,
  type MapStyleId,
  type SavedAtlasView,
} from "@/components/atlas/atlas-model";
import { useAtlasTelemetry } from "@/components/atlas/useAtlasTelemetry";
import AtlasTopology, { type TopologyCommand } from "@/components/atlas/AtlasTopology";
import AtlasLayersPanel from "@/components/atlas/AtlasLayersPanel";
import AtlasStationInspector from "@/components/atlas/AtlasStationInspector";
import AtlasTimelineBar from "@/components/atlas/AtlasTimelineBar";
import "./atlas.css";

const LoadingView = () => (
  <div className="atlas-empty" role="status">
    <span className="atlas-loading-mark">≋</span>
    <strong>Preparing Coastal Intelligence Atlas V3</strong>
    <span>Streaming vector layers &amp; environmental telemetry…</span>
  </div>
);

const GeographicMap = dynamic(
  () => import("@/components/atlas/AtlasGeographicMap"),
  { ssr: false, loading: LoadingView },
);
const District = dynamic(() => import("@/components/atlas/AtlasDistrict"), {
  ssr: false,
  loading: LoadingView,
});
const AtlasAnalyticsDrawer = dynamic(
  () => import("@/components/atlas/AtlasAnalyticsDrawer"),
  { ssr: false },
);
const AtlasCompareView = dynamic(
  () => import("@/components/atlas/AtlasCompareView"),
  { ssr: false },
);

const DEFAULT_SCENARIO = { rain: 26, dry: 12, mode: "forecast" };
const MODES = [
  { id: "normal", label: "Daily Monitoring" },
  { id: "forecast", label: "Forecast-Based Prevention" },
  { id: "unexpected", label: "Unexpected Rainfall Response" },
];

export default function DigitalTwinPage() {
  const { user } = useAuth();
  const { demoState, scenarioVersion } = useDemo();
  const { preferences, update: updatePreferences } = useUIPreferences();
  const root = useRef<HTMLDivElement>(null);

  const [reload, setReload] = useState(0);
  const {
    locations,
    risks,
    observations,
    requests,
    recoveries,
    forecast,
    rainclockPlan,
    loading,
    loadError,
    warnings: dataWarnings,
    setRisks,
  } = useAtlasTelemetry({
    reloadKey: `${scenarioVersion}:${reload}`,
    leadHours: demoState?.forecast_lead_hours ?? 3.5,
    safetyLockoutActive: Boolean(demoState?.safety_lockout_active),
  });

  const [selectedId, setSelectedId] = useState<string>();
  const [view, setView] = useState<AtlasView>("map");
  const [visited3d, setVisited3d] = useState(false);
  const [styleId, setStyleId] = useState<MapStyleId>("coastal_atlas");
  const [layers, setLayers] = useState<AtlasLayersConfig>(DEFAULT_LAYERS);

  const [immersive, setImmersive] = useState(true);
  const [fullscreen, setFullscreen] = useState(false);
  const [controls, setControls] = useState(true);
  const [details, setDetails] = useState(false);
  const [analyticsOpen, setAnalyticsOpen] = useState(false);
  const [compareOpen, setCompareOpen] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);

  const [flow, setFlow] = useState(true);
  const [paused, setPaused] = useState(false);
  const [flowSpeed, setFlowSpeed] = useState<0.5 | 1 | 2>(1);
  const [traceUpstream, setTraceUpstream] = useState(false);
  const [search, setSearch] = useState("");

  // Timeline playback state
  const [timelineCollapsed, setTimelineCollapsed] = useState(false);
  const [timelineIndex, setTimelineIndex] = useState(0);
  const [timelinePlaying, setTimelinePlaying] = useState(false);
  const [timelineHorizon, setTimelineHorizon] = useState<12 | 24 | 48>(24);
  const [timelineSpeed, setTimelineSpeed] = useState<1 | 2>(1);

  // Scenario draft & applied state
  const [draft, setDraft] = useState(DEFAULT_SCENARIO);
  const [applied, setApplied] = useState(DEFAULT_SCENARIO);
  const [includeRain, setIncludeRain] = useState(true);
  const [includeDry, setIncludeDry] = useState(true);
  const [appliedInputs, setAppliedInputs] = useState({ rain: true, dry: true });
  const [computing, setComputing] = useState(false);
  const [scenarioMessage, setScenarioMessage] = useState("");
  const [scenarioError, setScenarioError] = useState(false);

  // Camera, saved bookmarks & measurement state
  const [command, setCommand] = useState<CameraCommand>({ action: "fit", nonce: 0 });
  const [topoCommand, setTopoCommand] = useState<TopologyCommand>({ action: "fit", nonce: 0 });
  const commandTopology = useCallback(
    (action: TopologyCommand["action"]) =>
      setTopoCommand((c) => ({ action, nonce: c.nonce + 1 })),
    [],
  );
  const latestCameraRef = useRef<CameraSnapshot>({
    center: [72.842, 19.048],
    zoom: 12.1,
    pitch: 34,
    bearing: -8,
  });
  const [cameraBearing, setCameraBearing] = useState(-8);
  const [savedViews, setSavedViews] = useState<SavedAtlasView[]>([]);
  const savedCounterRef = useRef(0);
  const [measureMode, setMeasureMode] = useState(false);
  const [measurePoints, setMeasurePoints] = useState<[number, number][]>([]);
  const [guide, setGuide] = useState<number | null>(null);
  const [guidePaused, setGuidePaused] = useState(false);
  const riskCacheRef = useRef(new Map<string, Map<string, RiskAssessment>>());

  const commandCamera = useCallback(
    (action: CameraCommand["action"], snapshot?: CameraSnapshot) =>
      setCommand((c) => ({ action, nonce: c.nonce + 1, snapshot })),
    [],
  );

  const effectiveSelectedId = selectedId || locations.find((l) => l.is_monitored)?.id;

  useEffect(() => {
    const raf = requestAnimationFrame(() => {
      if (window.innerWidth < 900) {
        setControls(false);
        setTimelineCollapsed(true);
      }
    });
    const change = () => setFullscreen(document.fullscreenElement === root.current);
    document.addEventListener("fullscreenchange", change);
    return () => {
      cancelAnimationFrame(raf);
      document.removeEventListener("fullscreenchange", change);
    };
  }, []);

  useEffect(() => {
    riskCacheRef.current.clear();
  }, [demoState, scenarioVersion]);

  const demoSyncKey = demoState
    ? `${demoState.scenario_key}|${demoState.active_rainfall_mm_hr}|${demoState.forecast_peak_mm_hr}|${demoState.dry_days}|${scenarioVersion}`
    : "";
  const [prevDemoSyncKey, setPrevDemoSyncKey] = useState(demoSyncKey);
  if (demoState && demoSyncKey !== prevDemoSyncKey) {
    setPrevDemoSyncKey(demoSyncKey);
    const value = {
      rain:
        demoState.scenario_key === "unexpected"
          ? demoState.active_rainfall_mm_hr
          : demoState.forecast_peak_mm_hr,
      dry: demoState.dry_days,
      mode:
        demoState.scenario_key === "recovery" ? "normal" : demoState.scenario_key,
    };
    setDraft(value);
    setApplied(value);
    setIncludeRain(true);
    setIncludeDry(true);
    setAppliedInputs({ rain: true, dry: true });
    setScenarioMessage("");
  }

  const monitored = useMemo(() => locations.filter((l) => l.is_monitored), [locations]);
  const selected = locations.find((l) => l.id === effectiveSelectedId);
  const selectedRisk = effectiveSelectedId ? risks.get(effectiveSelectedId) : undefined;

  const riskRankMap = useMemo(() => {
    const sorted = [...monitored].sort(
      (a, b) => (risks.get(b.id)?.total_risk_score ?? -1) - (risks.get(a.id)?.total_risk_score ?? -1),
    );
    return new Map(sorted.map((loc, idx) => [loc.id, idx + 1]));
  }, [monitored, risks]);

  const dirty =
    JSON.stringify(draft) !== JSON.stringify(applied) ||
    includeRain !== appliedInputs.rain ||
    includeDry !== appliedInputs.dry;

  const select = useCallback(
    (loc: MonitoringLocation) => {
      setSelectedId(loc.id);
      setDetails(true);
      setLayers((prev) => ({
        ...prev,
        network: { ...prev.network, visible: true },
      }));
      commandCamera("selected");
      if (window.innerWidth < 1200) setControls(false);
    },
    [commandCamera],
  );

  const switchView = (next: AtlasView) => {
    setView(next);
    if (next === "3d") setVisited3d(true);
  };

  const handleStyleSelect = (nextStyle: MapStyleId) => {
    setStyleId(nextStyle);
    setLayers((prev) => ({
      ...prev,
      basemap: { ...prev.basemap, visible: nextStyle !== "satellite" },
      satellite: { ...prev.satellite, visible: nextStyle === "satellite" },
      buildings: { ...prev.buildings, visible: nextStyle === "architectural_3d" || nextStyle === "coastal_atlas" },
      terrain: { ...prev.terrain, visible: nextStyle === "architectural_3d" || nextStyle === "coastal_atlas" },
      network: { ...prev.network, visible: nextStyle === "infrastructure" ? true : prev.network.visible },
      risk: { ...prev.risk, visible: nextStyle === "risk" ? true : prev.risk.visible },
    }));
  };

  const stopGuide = useCallback(() => {
    setGuidePaused(true);
  }, []);

  const recalculateForValues = useCallback(
    async (nextRain: number | null, nextDry: number | null, nextApplied: { rain: number; dry: number; mode: string }, nextIncluded: { rain: boolean; dry: boolean }, quiet = false) => {
      if (!monitored.length) return;
      const cacheKey = `${nextRain ?? "null"}:${nextDry ?? "null"}`;
      const cached = riskCacheRef.current.get(cacheKey);
      if (cached) {
        setRisks(cached);
        setApplied(nextApplied);
        setAppliedInputs(nextIncluded);
        return;
      }

      setComputing(true);
      setScenarioError(false);
      if (!quiet) {
        setScenarioMessage("Calculating station risks through the scoring service…");
      }

      const result = await Promise.allSettled(
        monitored.map((l) =>
          api.calculateRisk({
            location_id: l.id,
            rainfall_intensity_mm_hr: nextRain,
            antecedent_dry_days: nextDry,
            scenario_type: "simulated",
          }),
        ),
      );

      const successful = result.flatMap((r) =>
        r.status === "fulfilled" ? [r.value] : [],
      );
      const failures = result.length - successful.length;

      setRisks((previous) => {
        const next = new Map(previous);
        successful.forEach((r) => next.set(r.location_id, r));
        if (!failures && next.size >= monitored.length) {
          riskCacheRef.current.set(cacheKey, next);
        }
        return next;
      });

      if (failures) {
        setScenarioError(true);
        setScenarioMessage(
          `${successful.length} of ${monitored.length} stations recalculated. ${failures} failed; previous results remain visible. Retry to complete this scenario.`,
        );
      } else {
        setApplied(nextApplied);
        setAppliedInputs(nextIncluded);
        if (!quiet) {
          setScenarioMessage(
            `Simulated scenario applied to ${successful.length} monitored stations.`,
          );
        }
      }
      setComputing(false);
    },
    [monitored, setRisks],
  );

  async function recalculate() {
    if (computing) return;
    await recalculateForValues(
      includeRain ? draft.rain : null,
      includeDry ? draft.dry : null,
      { ...draft },
      { rain: includeRain, dry: includeDry },
    );
  }

  // Handle Timeline selection updating scenario + scoring cleanly
  const windowedForecast = useMemo(
    () => forecast.slice(0, Math.max(1, Math.min(forecast.length, timelineHorizon))),
    [forecast, timelineHorizon],
  );

  const handleSelectTimelineIndex = useCallback(
    (idx: number) => {
      setTimelineIndex(idx);
      const pt = windowedForecast[idx];
      if (!pt || pt.precipitation_mm == null) {
        setScenarioMessage("Selected forecast hour has missing precipitation value.");
        return;
      }
      const roundedMm = Math.round(pt.precipitation_mm * 10) / 10;
      setDraft((d) => ({ ...d, rain: roundedMm }));
      setIncludeRain(true);
      void recalculateForValues(
        roundedMm,
        includeDry ? draft.dry : null,
        { rain: roundedMm, dry: draft.dry, mode: draft.mode },
        { rain: true, dry: includeDry },
        true,
      );
    },
    [windowedForecast, includeDry, draft.dry, draft.mode, recalculateForValues],
  );

  useEffect(() => {
    if (!timelinePlaying || !windowedForecast.length) return;
    const ms = timelineSpeed === 2 ? 950 : 1850;
    const timer = window.setInterval(() => {
      setTimelineIndex((prev) => {
        const next = prev + 1 >= windowedForecast.length ? 0 : prev + 1;
        const pt = windowedForecast[next];
        if (pt?.precipitation_mm != null) {
          const roundedMm = Math.round(pt.precipitation_mm * 10) / 10;
          setDraft((d) => ({ ...d, rain: roundedMm }));
          void recalculateForValues(
            roundedMm,
            includeDry ? draft.dry : null,
            { rain: roundedMm, dry: draft.dry, mode: draft.mode },
            { rain: true, dry: includeDry },
            true,
          );
        }
        return next;
      });
    }, ms);
    return () => window.clearInterval(timer);
  }, [timelinePlaying, timelineSpeed, windowedForecast, includeDry, draft.dry, draft.mode, recalculateForValues]);

  function guideStep(step: number) {
    setGuide(step);
    setGuidePaused(false);
    if (step === 0) {
      switchView("map");
      handleStyleSelect("coastal_atlas");
      commandCamera("fit");
      setDetails(false);
    }
    if (step === 1) {
      switchView("topology");
      setLayers((l) => ({ ...l, network: { ...l.network, visible: true } }));
      setDetails(false);
    }
    if (step === 2) {
      switchView("topology");
      setLayers((l) => ({ ...l, risk: { ...l.risk, visible: true } }));
      const first = monitored[0];
      if (first) select(first);
    }
    if (step === 3) {
      setControls(true);
      setDetails(false);
    }
    if (step === 4) {
      switchView("topology");
      setFlow(true);
      setPaused(false);
      setDetails(false);
    }
    if (step === 5) {
      setDetails(false);
    }
  }

  async function toggleFullscreen() {
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else if (root.current?.requestFullscreen) await root.current.requestFullscreen();
      else setImmersive((v) => !v);
    } catch {
      setScenarioError(true);
      setScenarioMessage(
        "Fullscreen is unavailable in this browser; the atlas remains usable in immersive view.",
      );
    }
  }

  const resetDraft = () => {
    setDraft({ ...applied });
    setIncludeRain(appliedInputs.rain);
    setIncludeDry(appliedInputs.dry);
    setScenarioMessage("Draft restored to the last applied scenario.");
  };

  const handleSaveView = () => {
    const label = selected ? `${selected.location_id.replace("MUM-", "")} View` : `View ${savedViews.length + 1}`;
    savedCounterRef.current += 1;
    const snap: SavedAtlasView = {
      id: `view-${savedCounterRef.current}`,
      label,
      camera: { ...latestCameraRef.current },
      styleId,
      selectedId: effectiveSelectedId,
    };
    setSavedViews((prev) => [snap, ...prev].slice(0, 4));
    setScenarioError(false);
    setScenarioMessage(`Saved view "${label}" to session bookmarks.`);
  };

  const totalMeasureMeters = useMemo(() => {
    let total = 0;
    for (let i = 1; i < measurePoints.length; i++) {
      total += haversineMeters(measurePoints[i - 1], measurePoints[i]);
    }
    return total;
  }, [measurePoints]);

  const timestamp = [...risks.values()]
    .map((r) => r.assessment_date)
    .filter(Boolean)
    .sort()
    .at(-1);

  const mapPadding = useMemo(
    () => ({
      top: 48,
      bottom: forecast.length > 0 && !timelineCollapsed ? 148 : 56,
      left: 52,
      right: 52,
    }),
    [forecast.length, timelineCollapsed],
  );

  const hasUpstream = Boolean(
    selected &&
      (selected.upstream_connections.length > 0 ||
        locations.some((l) => l.downstream_connections.includes(selected.id))),
  );
  const hasDownstream = Boolean(selected?.downstream_connections.length);

  return (
    <div
      ref={root}
      className={`twin-workspace atlas-workspace ${immersive ? "is-immersive" : "is-standard"} ${fullscreen ? "atlas-fullscreen" : ""}`}
    >
      <header className="atlas-header">
        <div>
          <p className="atlas-kicker">
            COASTAL INTELLIGENCE ATLAS V4 · MUMBAI CATCHMENT
          </p>
          <h1>Catchment Digital Twin</h1>
          <p className="atlas-subtitle">
            Understand the network. <em>Anticipate the impact.</em>
          </p>
        </div>

        <div className="atlas-header-right">
          <div className="atlas-source">
            <i />
            {view === "map"
              ? MAP_STYLES.find((s) => s.id === styleId)?.label || "Coastal Atlas"
              : view === "3d"
                ? "Conceptual 3D Environment"
                : "Conceptual Network"}
            <span>·</span>
            {user?.is_demo ? "Demo Scenario" : "Stored assessments"}
          </div>
          <nav className="atlas-mode-switch" aria-label="Atlas view">
            {(
              [
                { id: "map", label: "Geographic Context", Icon: MapIcon },
                { id: "3d", label: "3D Environment", Icon: Box },
                { id: "topology", label: "Network Topology", Icon: GitFork },
              ] as const
            ).map(({ id, label, Icon }) => (
              <button
                key={id}
                aria-pressed={view === id}
                onClick={() => switchView(id)}
              >
                <Icon size={16} />
                <span>{label}</span>
              </button>
            ))}
          </nav>
        </div>

        <button
          className="atlas-icon"
          onClick={toggleFullscreen}
          aria-label={fullscreen ? "Exit fullscreen" : "Fullscreen"}
        >
          {fullscreen ? <Minimize2 size={19} /> : <Maximize2 size={19} />}
        </button>
      </header>

      {/* Unified Floating-Style Command Toolbar */}
      <div className="atlas-toolbar" role="toolbar" aria-label="Map tools and camera">
        <div>
          <button
            aria-expanded={controls}
            onClick={() => {
              setControls((v) => !v);
              if (window.innerWidth < 1200) setDetails(false);
            }}
          >
            <SlidersHorizontal size={15} /> Layers &amp; scenario
          </button>
          <button
            aria-expanded={details}
            disabled={!selected}
            onClick={() => {
              setDetails((v) => !v);
              if (window.innerWidth < 1200) setControls(false);
            }}
          >
            Site details
          </button>
        </div>

        <div className="atlas-camera">
          {view === "map" && (
            <>
              <button onClick={() => commandCamera("fit")}>
                <LocateFixed size={14} />
                <span>Fit all</span>
              </button>
              <button onClick={() => commandCamera("coastal")} aria-label="Mumbai Context" title="Focus Mumbai Coastal Context">
                <span>Mumbai</span>
              </button>
              <button onClick={() => commandCamera("reset")} aria-label="Reset camera" title="Reset camera">
                <RotateCcw size={14} />
              </button>
              <button onClick={() => commandCamera("selected")} disabled={!selected}>
                <span>Selected</span>
              </button>
              <button
                onClick={() => {
                  const l = locations.find((x) => x.node_type === "junction");
                  if (l) setSelectedId(l.id);
                  commandCamera("junction");
                }}
              >
                Junction
              </button>
              <button
                onClick={() => {
                  const l = locations.find((x) => x.is_outfall);
                  if (l) setSelectedId(l.id);
                  commandCamera("outfall");
                }}
              >
                Outfall
              </button>
              <button
                onClick={() => commandCamera("north")}
                aria-label="Orientation"
                title="Reset bearing & pitch to north-up"
              >
                <Compass
                  size={14}
                  style={{ transform: `rotate(${-cameraBearing}deg)` }}
                />
              </button>
              <button
                onClick={() => commandCamera("pitch_toggle")}
                title="Toggle perspective pitch tilt"
              >
                <span>2D / 3D Tilt</span>
              </button>
              <button aria-label="Zoom in" onClick={() => commandCamera("in")}>
                <Plus size={15} />
              </button>
              <button aria-label="Zoom out" onClick={() => commandCamera("out")}>
                <Minus size={15} />
              </button>
              <button
                aria-pressed={measureMode}
                onClick={() => {
                  setMeasureMode((v) => !v);
                  if (measureMode) setMeasurePoints([]);
                }}
                title="Measure geographic straight-line distance"
              >
                <Ruler size={14} />
                <span>Measure</span>
              </button>
              <button
                onClick={handleSaveView}
                title="Save current camera view bookmark"
              >
                <Bookmark size={14} />
                <span>Save view</span>
              </button>
            </>
          )}

          {view === "3d" && (
            <>
              <button onClick={() => commandCamera("reset")} aria-label="Reset camera">
                <RotateCcw size={14} />
                <span>Reset</span>
              </button>
              <button onClick={() => commandCamera("selected")} disabled={!selected}>
                <span>Focus selected</span>
              </button>
              <button
                onClick={() => {
                  const l = locations.find((x) => x.node_type === "junction");
                  if (l) setSelectedId(l.id);
                  commandCamera("junction");
                }}
              >
                Junction
              </button>
              <button
                onClick={() => {
                  const l = locations.find((x) => x.is_outfall);
                  if (l) setSelectedId(l.id);
                  commandCamera("outfall");
                }}
              >
                Outfall
              </button>
              <button
                onClick={() => commandCamera("north")}
                title="Reset 3D camera orbit angle"
              >
                <Compass size={14} />
                <span>Reset angle</span>
              </button>
              <button
                aria-pressed={!layers.risk.visible}
                onClick={() =>
                  setLayers((prev) => ({
                    ...prev,
                    risk: { ...prev.risk, visible: !prev.risk.visible },
                  }))
                }
              >
                <span>{layers.risk.visible ? "Risk Intelligence" : "Environmental View"}</span>
              </button>
            </>
          )}

          {view === "topology" && (
            <>
              <button onClick={() => commandTopology("fit")}>
                <LocateFixed size={14} />
                <span>Fit network</span>
              </button>
              <button aria-label="Zoom in topology" onClick={() => commandTopology("in")}>
                <Plus size={15} />
              </button>
              <button aria-label="Zoom out topology" onClick={() => commandTopology("out")}>
                <Minus size={15} />
              </button>
              <button
                aria-pressed={traceUpstream}
                onClick={() => setTraceUpstream((v) => !v)}
              >
                <span>Upstream trace</span>
              </button>
              <button
                aria-pressed={layers.risk.visible}
                onClick={() =>
                  setLayers((prev) => ({
                    ...prev,
                    risk: { ...prev.risk, visible: !prev.risk.visible },
                  }))
                }
              >
                <span>Risk labels</span>
              </button>
            </>
          )}
        </div>

        <div className="atlas-toolbar-right">
          <button
            aria-pressed={compareOpen}
            onClick={() => {
              setCompareOpen((v) => !v);
              setAnalyticsOpen(false);
            }}
          >
            <GitCompare size={14} /> Compare
          </button>
          <button
            aria-pressed={analyticsOpen}
            onClick={() => {
              setAnalyticsOpen((v) => !v);
              setCompareOpen(false);
            }}
          >
            <BarChart3 size={14} /> Analytics
          </button>
          <select
            aria-label="Rendering quality"
            className="atlas-quality-select"
            value={preferences.renderingQuality}
            onChange={(e) =>
              updatePreferences({
                renderingQuality: e.target.value as RenderingQuality,
              })
            }
          >
            <option value="auto">Quality: Auto</option>
            <option value="cinematic">Quality: High</option>
            <option value="balanced">Quality: Balanced</option>
            <option value="performance">Quality: Power</option>
          </select>
          <button onClick={() => guideStep(0)}>
            <Play size={14} /> Guided story
          </button>
          <button
            aria-pressed={helpOpen}
            aria-label="Map help and disclosures"
            onClick={() => setHelpOpen((v) => !v)}
          >
            <HelpCircle size={15} />
          </button>
          <button
            onClick={() => setImmersive((v) => !v)}
            aria-label={immersive ? "Exit immersive view" : "Enter immersive view"}
          >
            {immersive ? <Minimize2 size={15} /> : <Maximize2 size={15} />}
          </button>
        </div>
      </div>

      {/* Saved Bookmarks / Measurement / Safety Overlay Banner Strip */}
      {(savedViews.length > 0 || measureMode || demoState?.safety_lockout_active) && (
        <div className="atlas-subbar">
          {demoState?.safety_lockout_active && (
            <div className="atlas-safety-banner" role="status">
              <ShieldAlert size={14} />
              <strong>
                SAFETY LOCKOUT ACTIVE ({demoState.active_rainfall_mm_hr} mm/hr Unexpected Squall)
              </strong>
              <span>— Active-drain interventions paused until</span>
              <Link href="/unexpected-rainfall">Supervisor Safety Clearance</Link>
            </div>
          )}
          {measureMode && (
            <div className="atlas-measure-pill" role="status">
              <Ruler size={13} />
              <span>
                {measurePoints.length < 2
                  ? "Click map or stations to measure geographic straight-line distance"
                  : `Straight-line distance: ${formatDistance(totalMeasureMeters)} (not road or drain length)`}
              </span>
              {measurePoints.length > 0 && (
                <button type="button" onClick={() => setMeasurePoints([])}>
                  Clear
                </button>
              )}
            </div>
          )}
          {savedViews.length > 0 && (
            <div className="atlas-bookmarks">
              {savedViews.map((sv) => (
                <button
                  key={sv.id}
                  type="button"
                  onClick={() => {
                    handleStyleSelect(sv.styleId);
                    if (sv.selectedId) setSelectedId(sv.selectedId);
                    switchView("map");
                    commandCamera("restore_snapshot", sv.camera);
                  }}
                >
                  <Bookmark size={11} /> {sv.label}
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      <div
        className={`atlas-body ${controls ? "has-console" : ""} ${details ? "has-details" : ""}`}
      >
        {controls && (
          <AtlasLayersPanel
            activeView={view}
            onTopologyFit={() => commandTopology("fit")}
            onClose={() => setControls(false)}
            styleId={styleId}
            onSelectStyle={handleStyleSelect}
            onSwitchViewToMap={() => switchView("map")}
            onSwitchViewTo3D={() => switchView("3d")}
            layers={layers}
            onToggleLayer={(key: LayerKey, visible: boolean) =>
              setLayers((prev) => ({ ...prev, [key]: { ...prev[key], visible } }))
            }
            onLayerOpacity={(key: LayerKey, opacity: number) =>
              setLayers((prev) => ({ ...prev, [key]: { ...prev[key], opacity } }))
            }
            search={search}
            onSearchChange={setSearch}
            locations={locations}
            selected={selected}
            onSelectLocation={select}
            flow={flow}
            onToggleFlow={setFlow}
            paused={paused}
            onTogglePaused={() => setPaused((v) => !v)}
            flowSpeed={flowSpeed}
            onFlowSpeed={setFlowSpeed}
            traceUpstream={traceUpstream}
            onToggleTraceUpstream={setTraceUpstream}
            onTraceDebrisToOutfall={() => {
              switchView("map");
              commandCamera("trace_debris");
            }}
            draft={draft}
            onDraftChange={setDraft}
            includeRain={includeRain}
            onIncludeRainChange={setIncludeRain}
            includeDry={includeDry}
            onIncludeDryChange={setIncludeDry}
            computing={computing}
            dirty={dirty}
            onRecalculate={recalculate}
            onResetDraft={resetDraft}
            onRestoreDefaults={() => {
              setDraft({ ...DEFAULT_SCENARIO });
              setIncludeRain(true);
              setIncludeDry(true);
              setScenarioMessage(
                "Defaults restored to draft. Apply to recalculate risks.",
              );
            }}
            safetyLockoutActive={Boolean(demoState?.safety_lockout_active)}
            rainclockAvailable={Boolean(rainclockPlan?.assignments?.length)}
            recoveryCount={recoveries.length}
            observationsCount={observations.length}
            offlineMode={false}
          />
        )}

        <main className="atlas-viewport" aria-label="Coastal intelligence atlas">
          {loading ? (
            <LoadingView />
          ) : loadError ? (
            <div className="atlas-empty" role="alert">
              <h2>Station data unavailable</h2>
              <p>{loadError}</p>
              <button onClick={() => setReload((v) => v + 1)}>
                Retry station data
              </button>
            </div>
          ) : compareOpen ? (
            <AtlasCompareView
              locations={locations}
              selectedId={effectiveSelectedId}
              onSelectLocation={(loc) => {
                setSelectedId(loc.id);
                setDetails(true);
              }}
              onClose={() => setCompareOpen(false)}
            />
          ) : (
            <>
              <div className="atlas-view-layer" hidden={view !== "map"}>
                <GeographicMap
                  locations={locations}
                  risks={risks}
                  observations={observations}
                  requests={requests}
                  recoveries={recoveries}
                  rainclockPlan={rainclockPlan}
                  safetyLockoutActive={Boolean(demoState?.safety_lockout_active)}
                  rainfallMmHr={appliedInputs.rain ? applied.rain : 0}
                  selectedId={effectiveSelectedId}
                  onSelectLocation={select}
                  styleId={styleId}
                  layers={layers}
                  flow={flow}
                  paused={paused || (guidePaused && guide !== null)}
                  flowSpeed={flowSpeed}
                  traceUpstream={traceUpstream}
                  active={view === "map"}
                  command={command}
                  padding={mapPadding}
                  onManual={stopGuide}
                  onCameraChange={(snap) => {
                    latestCameraRef.current = snap;
                    setCameraBearing(Math.round(snap.bearing));
                  }}
                  measureMode={measureMode}
                  measurePoints={measurePoints}
                  onAddMeasurePoint={(pt) =>
                    setMeasurePoints((prev) => [...prev, pt])
                  }
                  onTraceStatus={(msg) => setScenarioMessage(msg)}
                />
              </div>

              <div className="atlas-view-layer" hidden={view !== "topology"}>
                <AtlasTopology
                  locations={locations}
                  risks={risks}
                  selectedId={effectiveSelectedId}
                  onSelect={select}
                  flow={flow}
                  paused={paused || (guidePaused && guide !== null)}
                  flowSpeed={flowSpeed}
                  traceUpstream={traceUpstream}
                  showRisk={layers.risk.visible}
                  labels={layers.stations.visible}
                  network={layers.network.visible}
                  command={topoCommand}
                />
              </div>

              {visited3d && (
                <div className="atlas-view-layer" hidden={view !== "3d"}>
                  <District
                    risks={risks}
                    selectedId={effectiveSelectedId}
                    onSelect={(id) => {
                      const l = locations.find((x) => x.id === id);
                      if (l) select(l);
                    }}
                    rainfall={appliedInputs.rain ? applied.rain : 0}
                    flow={flow}
                    paused={paused}
                    active={view === "3d"}
                    labels={layers.stations.visible}
                    showRisk={layers.risk.visible}
                    network={layers.network.visible}
                    command={command}
                    onManual={stopGuide}
                  />
                </div>
              )}

              {analyticsOpen && (
                <AtlasAnalyticsDrawer
                  locations={locations}
                  risks={risks}
                  forecast={forecast}
                  observations={observations}
                  requests={requests}
                  recoveries={recoveries}
                  rainclockPlan={rainclockPlan}
                  selectedId={effectiveSelectedId}
                  timelineIndex={timelineIndex}
                  onSelectLocation={select}
                  onClose={() => setAnalyticsOpen(false)}
                />
              )}

              {forecast.length > 0 && (
                <AtlasTimelineBar
                  forecast={forecast}
                  activeIndex={timelineIndex}
                  onSelectIndex={handleSelectTimelineIndex}
                  playing={timelinePlaying}
                  onTogglePlay={() => setTimelinePlaying((v) => !v)}
                  onReset={() => {
                    setTimelinePlaying(false);
                    handleSelectTimelineIndex(0);
                  }}
                  horizonHours={timelineHorizon}
                  onHorizonChange={setTimelineHorizon}
                  speed={timelineSpeed}
                  onSpeedChange={setTimelineSpeed}
                  collapsed={timelineCollapsed}
                  onToggleCollapse={() => setTimelineCollapsed((v) => !v)}
                />
              )}
            </>
          )}

          {helpOpen && (
            <div className="atlas-help-card" role="dialog" aria-label="Coastal Atlas V3 Guide">
              <div className="atlas-panel-title">
                <span className="atlas-kicker">SCIENTIFIC PROVENANCE &amp; CONTROLS</span>
                <button aria-label="Close map help" onClick={() => setHelpOpen(false)}>
                  <X size={15} />
                </button>
              </div>
              <ul>
                <li>Drag to pan · Right-drag or Ctrl+drag to tilt/rotate 3D pitch &amp; bearing.</li>
                <li>OpenFreeMap vector &amp; Mapterhorn Terrarium relief gracefully fall back to schematic Mumbai vectors when offline.</li>
                <li>Station coordinates, localized 350m risk halos, and animated flow are conceptual aids — never surveyed infrastructure or flood radar.</li>
              </ul>
            </div>
          )}

          {guide !== null && (
            <div className="atlas-guide" aria-label="Guided presenter">
              <div>
                <span className="atlas-kicker">
                  GUIDED STORY / {guide + 1} OF 6{" "}
                  {guidePaused ? "· PAUSED" : "· MANUAL"}
                </span>
                <button aria-label="Exit guided story" onClick={() => setGuide(null)}>
                  <X size={16} />
                </button>
              </div>
              <h2>{GUIDE[guide].title}</h2>
              <p>{GUIDE[guide].body}</p>
              <div className="atlas-guide-actions">
                <button
                  disabled={guide === 0}
                  aria-label="Previous stage"
                  onClick={() => guideStep(guide - 1)}
                >
                  <ChevronLeft size={16} />
                </button>
                <button onClick={() => setGuidePaused((v) => !v)}>
                  {guidePaused ? "Resume" : "Pause"}
                </button>
                <button onClick={() => guideStep(0)}>Restart</button>
                {guide < 5 ? (
                  <button
                    disabled={guidePaused}
                    onClick={() => guideStep(guide + 1)}
                  >
                    Next <ChevronRight size={16} />
                  </button>
                ) : (
                  <Link href="/rainclock">
                    Open RainClock <ArrowRight size={16} />
                  </Link>
                )}
              </div>
            </div>
          )}
        </main>

        {details && selected && (
          <AtlasStationInspector
            selected={selected}
            selectedRisk={selectedRisk}
            riskRank={riskRankMap.get(selected.id)}
            monitoredTotal={monitored.length}
            observations={observations}
            requests={requests}
            recoveries={recoveries}
            rainclockPlan={rainclockPlan}
            safetyLockoutActive={Boolean(demoState?.safety_lockout_active)}
            userRole={user?.role}
            loading={loading}
            warnings={dataWarnings}
            onRetry={() => setReload((v) => v + 1)}
            onClose={() => setDetails(false)}
            hasUpstream={hasUpstream}
            hasDownstream={hasDownstream}
            onTraceUpstream={() => {
              const upId =
                selected.upstream_connections[0] ||
                locations.find((l) => l.downstream_connections.includes(selected.id))?.id;
              const next = locations.find((l) => l.id === upId);
              if (next) select(next);
            }}
            onTraceDownstream={() => {
              const next = locations.find(
                (l) => l.id === selected.downstream_connections[0],
              );
              if (next) select(next);
            }}
          />
        )}
      </div>

      {(scenarioMessage || dataWarnings.length > 0) && (
        <div
          className={`atlas-notice ${scenarioError ? "is-error" : ""}`}
          role="status"
        >
          {scenarioMessage || dataWarnings.join(" · ")}
          {dataWarnings.length > 0 && (
            <button onClick={() => setReload((v) => v + 1)}>Retry data</button>
          )}
        </div>
      )}

      <footer className="atlas-status">
        <div>
          <strong>{monitored.length}</strong> monitored <span>·</span>
          <strong>{locations.length - monitored.length}</strong> supporting{" "}
          <span className="atlas-status-divider" />
          <span>{MODES.find((m) => m.id === applied.mode)?.label}</span>
          <span>·</span>
          <strong>
            {appliedInputs.rain ? `${applied.rain} mm/hr` : "Rainfall missing"}
          </strong>
          <span className="atlas-source-label">SIMULATED INPUTS</span>
        </div>
        <div className="atlas-risk-legend">
          {["low", "moderate", "high", "critical"].map((r) => (
            <span key={r}>
              <i style={{ background: riskColor(r) }} />
              {r}
            </span>
          ))}
        </div>
        <span className="atlas-assessment-time">
          {timestamp
            ? `Assessed ${formatDateTime(timestamp)}`
            : "No assessment timestamp"}
        </span>
      </footer>
    </div>
  );
}
