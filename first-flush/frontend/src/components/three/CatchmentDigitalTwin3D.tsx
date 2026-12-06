"use client";

import { useUIPreferences } from "@/lib/ui-preferences";
import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import Link from "next/link";
import { Canvas } from "@react-three/fiber";
import * as THREE from "three";
import {
  Activity,
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  ChevronDown,
  ChevronUp,
  Compass,
  Expand,
  Eye,
  GitFork,
  Layers,
  MapPin,
  Minimize2,
  Pause,
  Play,
  RotateCcw,
  ShieldAlert,
  SlidersHorizontal,
  Sparkles,
  Waves,
  X,
} from "lucide-react";
import {
  CATCHMENT_NODES,
  GUIDED_STORY_STEPS,
  OPERATING_MODES,
  calculateCatchmentRisk,
  getRiskPaletteColor,
  type CameraPreset,
  type CatchmentNode,
  type ComputedStationRisk,
  type OperatingMode,
  type ViewContextMode,
} from "@/lib/catchment-twin-data";
import { CatchmentSceneContent } from "./CatchmentSceneObjects";

function detectWebGLSupport(): boolean {
  if (typeof window === "undefined") return true;
  try {
    const canvas = document.createElement("canvas");
    return Boolean(
      window.WebGLRenderingContext &&
        (canvas.getContext("webgl2") ||
          canvas.getContext("webgl") ||
          canvas.getContext("experimental-webgl")),
    );
  } catch {
    return false;
  }
}

export default function CatchmentDigitalTwin3D({
  embedded = false,
}: {
  embedded?: boolean;
}) {
  const { preferences, systemReduced } = useUIPreferences();
  const consoleRef = useRef<HTMLDivElement>(null);
  const detailDialogRef = useRef<HTMLDialogElement>(null);

  const [webglSupported] = useState<boolean>(() => detectWebGLSupport());
  const [reducedMotion, setReducedMotion] = useState<boolean>(() =>
    typeof window !== "undefined"
      ? window.matchMedia("(prefers-reduced-motion: reduce)").matches
      : false,
  );
  const [inView, setInView] = useState(embedded);
  const [hasEnteredView, setHasEnteredView] = useState(embedded);
  const [userPaused, setUserPaused] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);

  const [operatingMode, setOperatingMode] = useState<OperatingMode>("forecast");
  const [viewContext, setViewContext] = useState<ViewContextMode>("geographic");
  const [visualLayer, setVisualLayer] = useState<
    "environment" | "infrastructure" | "risk"
  >("environment");
  const [cameraPreset, setCameraPreset] = useState<CameraPreset>("overview");
  const [rainfallMmHr, setRainfallMmHr] = useState<number>(
    OPERATING_MODES.forecast.defaultRainfallMmHr,
  );
  const [dryDays, setDryDays] = useState<number>(
    OPERATING_MODES.forecast.defaultDryDays,
  );
  const [flowEnabled, setFlowEnabled] = useState(true);
  const [riskLayerEnabled, setRiskLayerEnabled] = useState(true);
  const [controlsCollapsed, setControlsCollapsed] = useState(false);

  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const [resetNonce, setResetNonce] = useState(0);
  const [sceneReady, setSceneReady] = useState(false);
  const handleSceneReady = useCallback(() => setSceneReady(true), []);
  const [detailNodeId, setDetailNodeId] = useState<string | null>(null);

  // Optional 6-Step Guided Environmental Sequence
  const [storyActive, setStoryActive] = useState(false);
  const [storyIndex, setStoryIndex] = useState(0);
  const [storyPaused, setStoryPaused] = useState(true);

  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const onMqChange = () => setReducedMotion(mq.matches);
    mq.addEventListener("change", onMqChange);

    const onFsChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };
    document.addEventListener("fullscreenchange", onFsChange);
    const onVisibility = () =>
      setInView(
        !document.hidden &&
          !!consoleRef.current &&
          consoleRef.current.getBoundingClientRect().bottom > 0 &&
          consoleRef.current.getBoundingClientRect().top < window.innerHeight,
      );
    document.addEventListener("visibilitychange", onVisibility);

    const el = consoleRef.current;
    let obs: IntersectionObserver | null = null;
    if (el) {
      obs = new IntersectionObserver(
        ([entry]) => {
          setInView(entry.isIntersecting);
          if (entry.isIntersecting) setHasEnteredView(true);
        },
        { threshold: 0.05, rootMargin: "180px" },
      );
      obs.observe(el);
    }

    return () => {
      mq.removeEventListener("change", onMqChange);
      document.removeEventListener("fullscreenchange", onFsChange);
      document.removeEventListener("visibilitychange", onVisibility);
      obs?.disconnect();
    };
  }, []);

  const handleModeSwitch = useCallback((mode: OperatingMode) => {
    setOperatingMode(mode);
    setRainfallMmHr(OPERATING_MODES[mode].defaultRainfallMmHr);
    setDryDays(OPERATING_MODES[mode].defaultDryDays);
  }, []);

  const handleSelectStation = useCallback((id: string | null) => {
    setSelectedId(id);
    setCameraPreset(id ? "station" : "overview");
  }, []);

  const handleResetCamera = useCallback(() => {
    setStoryActive(false);
    setSelectedId(null);
    setCameraPreset("overview");
    setResetNonce((n) => n + 1);
  }, []);

  const applyCameraPreset = useCallback((preset: CameraPreset) => {
    setStoryActive(false);
    if (preset === "outfall") {
      setSelectedId("outfall-001");
      setCameraPreset("outfall");
    } else if (preset === "flow") {
      setSelectedId("junc-001");
      setCameraPreset("flow");
    } else {
      setSelectedId(null);
      setCameraPreset("overview");
      setResetNonce((n) => n + 1);
    }
  }, []);

  const applyGuidedStep = useCallback(
    (index: number) => {
      const clamped = Math.max(
        0,
        Math.min(GUIDED_STORY_STEPS.length - 1, index),
      );
      const step = GUIDED_STORY_STEPS[clamped];
      setStoryActive(true);
      setStoryIndex(clamped);
      setVisualLayer(
        clamped === 2
          ? "risk"
          : clamped === 3
            ? "infrastructure"
            : "environment",
      );
      if (step.mode) {
        handleModeSwitch(step.mode);
      }
      if (clamped === 0) {
        setRainfallMmHr(0);
        setDryDays(18);
      }
      setFlowEnabled(Boolean(step.ensureFlowOn));
      setSelectedId(step.focusNodeId);
      setCameraPreset(step.cameraPreset);
    },
    [handleModeSwitch],
  );

  useEffect(() => {
    if (
      !storyActive ||
      storyPaused ||
      userPaused ||
      reducedMotion ||
      preferences.reduceMotion ||
      systemReduced
    )
      return;
    const timer = window.setTimeout(() => {
      if (storyIndex < GUIDED_STORY_STEPS.length - 1)
        applyGuidedStep(storyIndex + 1);
      else setStoryPaused(true);
    }, 9000);
    return () => window.clearTimeout(timer);
  }, [
    storyActive,
    storyPaused,
    userPaused,
    reducedMotion,
    preferences.reduceMotion,
    systemReduced,
    storyIndex,
    applyGuidedStep,
  ]);

  const handleToggleFullscreen = useCallback(async () => {
    const el = consoleRef.current;
    if (!el) return;
    if (isFullscreen && !document.fullscreenElement) {
      setIsFullscreen(false);
      return;
    }
    try {
      if (!document.fullscreenElement) {
        await el.requestFullscreen();
      } else {
        await document.exitFullscreen();
      }
    } catch {
      setIsFullscreen((current) => !current); // CSS fullscreen for browsers without the Fullscreen API.
    }
  }, [isFullscreen]);

  const nodeRisks = useMemo(() => {
    const map = new Map<string, ComputedStationRisk>();
    CATCHMENT_NODES.forEach((node) => {
      map.set(
        node.id,
        calculateCatchmentRisk(node, rainfallMmHr, dryDays, operatingMode),
      );
    });
    return map;
  }, [rainfallMmHr, dryDays, operatingMode]);

  const monitoredNodes = useMemo(
    () => CATCHMENT_NODES.filter((n) => n.isMonitored),
    [],
  );
  const supportingNodes = useMemo(
    () => CATCHMENT_NODES.filter((n) => !n.isMonitored),
    [],
  );

  const selectedNode: CatchmentNode | null = useMemo(
    () => CATCHMENT_NODES.find((n) => n.id === selectedId) ?? null,
    [selectedId],
  );
  const selectedRisk = selectedNode
    ? nodeRisks.get(selectedNode.id)
    : undefined;

  const detailNode: CatchmentNode | null = useMemo(
    () => CATCHMENT_NODES.find((n) => n.id === detailNodeId) ?? selectedNode,
    [detailNodeId, selectedNode],
  );
  const detailRisk = detailNode ? nodeRisks.get(detailNode.id) : undefined;

  const openDetailsDialog = useCallback((nodeId: string) => {
    setDetailNodeId(nodeId);
    const dlg = detailDialogRef.current;
    if (dlg && !dlg.open) {
      dlg.showModal();
    }
  }, []);

  const modeCfg = OPERATING_MODES[operatingMode];
  const isCustomScenario =
    rainfallMmHr !== modeCfg.defaultRainfallMmHr ||
    dryDays !== modeCfg.defaultDryDays;
  const paused =
    userPaused || !inView || preferences.reduceMotion || systemReduced;
  const currentStory = storyActive ? GUIDED_STORY_STEPS[storyIndex] : null;

  const scenarioStatusText = isCustomScenario
    ? `Simulated Custom (${rainfallMmHr} mm/hr · ${dryDays}d dry)`
    : modeCfg.scenarioLabel;

  const liveAnnouncement = selectedNode
    ? `${selectedNode.name} (${selectedNode.locationId}) selected. ${
        selectedNode.isMonitored && selectedRisk
          ? `Illustrative risk score ${selectedRisk.totalScore.toFixed(1)} out of 100, category ${selectedRisk.category}.`
          : selectedNode.drainageTypeLabel
      }`
    : `${modeCfg.label} active: ${rainfallMmHr} mm/hr rainfall, ${dryDays} dry days.`;

  return (
    <section
      aria-labelledby="catchment-twin-heading"
      data-fullscreen={isFullscreen}
      className={
        isFullscreen
          ? "fixed inset-0 z-[80] w-screen h-screen bg-obsidian"
          : embedded
            ? "embedded-twin"
            : "py-14 md:py-20 px-3 sm:px-5 bg-gradient-to-b from-[var(--color-obsidian)] via-[var(--color-obsidian)] to-[var(--color-obsidian)]"
      }
    >
      <div
        ref={consoleRef}
        data-testid="catchment-digital-twin-console"
        className={`relative mx-auto overflow-hidden border border-white/10 bg-[var(--color-obsidian)] shadow-[0_28px_84px_-24px_rgba(0,0,0,0.92)] transition-all duration-300 ${
          isFullscreen
            ? "w-full h-full rounded-none border-0"
            : "w-full max-w-[1460px] rounded-[22px] flex flex-col lg:block lg:h-[85vh] lg:min-h-[736px] lg:max-h-[920px]"
        }`}
      >
        {/* Screen reader live announcement */}
        <div className="sr-only" aria-live="polite" aria-atomic="true">
          {liveAnnouncement}
        </div>

        {/* FULL-BLEED 3D SCENE */}
        <div
          data-testid="catchment-3d-canvas-wrap"
          className="relative w-full h-[460px] sm:h-[540px] lg:absolute lg:inset-0 lg:h-full z-0"
          role="region"
          aria-label="Interactive 3D coastal drainage environment"
        >
          {webglSupported && hasEnteredView ? (
            <Canvas
              shadows="soft"
              dpr={[1, 1.5]}
              frameloop={paused || reducedMotion ? "demand" : "always"}
              camera={{
                position: [75, 85, 115],
                fov: 43,
                near: 0.25,
                far: 700,
              }}
              gl={{
                antialias: true,
                alpha: false,
                powerPreference: "high-performance",
                toneMapping: THREE.ACESFilmicToneMapping,
                toneMappingExposure: 1.05,
                preserveDrawingBuffer: false,
              }}
            >
              <CatchmentSceneContent
                nodeRisks={nodeRisks}
                selectedId={selectedId}
                hoveredId={hoveredId}
                onSelectNode={(id) => handleSelectStation(id)}
                onHoverNode={(id) => setHoveredId(id)}
                operatingMode={operatingMode}
                viewContext={viewContext}
                cameraPreset={cameraPreset}
                rainfallMmHr={rainfallMmHr}
                flowEnabled={flowEnabled}
                riskLayerEnabled={riskLayerEnabled}
                paused={paused}
                reducedMotion={
                  reducedMotion || preferences.reduceMotion || systemReduced
                }
                resetNonce={resetNonce}
                onInteractionReady={handleSceneReady}
                visualLayer={visualLayer}
                onManualCameraControl={() => setStoryActive(false)}
              />
            </Canvas>
          ) : (
            <div className="w-full h-full flex flex-col items-center justify-center p-8 text-center bg-[var(--color-deep-ocean)]">
              <Waves
                className="w-10 h-10 text-[var(--color-sea-glass)] mb-3"
                aria-hidden="true"
              />
              <p className="text-base font-medium text-[var(--color-soft-ivory)]">
                {webglSupported
                  ? "The 3D district loads as you approach this section."
                  : "WebGL 3D rendering is unavailable in this browser context."}
              </p>
              <p className="text-sm text-[var(--color-muted-silver)] max-w-md mt-1">
                Select any station below to inspect illustrative risk factors
                across the conceptual network.
              </p>
            </div>
          )}
        </div>

        {/* THREE-BAND COMPOSITIONAL HUD OVERLAY */}
        <div className="relative lg:absolute lg:inset-0 z-10 pointer-events-none flex flex-col lg:justify-between p-4 sm:p-5 lg:p-6 gap-3.5 lg:gap-3">
          {/* BAND 1: CLEAN HEADER + CAMERA / VIEW TOOLBAR */}
          <header className="pointer-events-auto flex flex-col lg:flex-row lg:items-start lg:justify-between gap-3 shrink-0">
            <div className="space-y-1 min-w-0 lg:min-w-[430px] max-w-xl">
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1.5 text-xs font-medium tracking-wide text-[var(--color-sea-glass)]">
                  <span
                    className="w-1.5 h-1.5 rounded-full bg-[var(--color-sea-glass)]"
                    aria-hidden="true"
                  />
                  Catchment Digital Twin
                </span>
                <span className="text-xs px-2.5 py-0.5 rounded-full bg-[var(--color-midnight-teal)]/90 border border-[var(--color-champagne)]/30 text-[var(--color-champagne)]">
                  Conceptual district · Not surveyed infrastructure
                </span>
              </div>

              <h2
                id="catchment-twin-heading"
                className="font-semibold tracking-tight text-[var(--color-soft-ivory)]"
                style={{
                  fontSize: "clamp(1.38rem, 1.9vw, 1.88rem)",
                  lineHeight: 1.15,
                }}
              >
                See the network. Anticipate the impact.
              </h2>

              <p className="text-xs sm:text-[13px] text-[var(--color-muted-silver)] leading-snug">
                Explore how rainfall risk moves through a connected conceptual
                drainage network.
              </p>
            </div>

            {/* TOP-RIGHT COMPACT TOOLBAR */}
            <div className="district-controls flex flex-wrap lg:justify-end items-center gap-2 self-start lg:max-w-[740px]">
              {/* View Context */}
              <div
                role="group"
                aria-label="Digital twin context framing"
                className="inline-flex items-center p-1 rounded-xl bg-[var(--color-midnight-teal)]/88 border border-white/10 backdrop-blur-xl"
              >
                <button
                  type="button"
                  aria-pressed={visualLayer === "environment"}
                  onClick={() => {
                    setViewContext("geographic");
                    setVisualLayer("environment");
                  }}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer min-h-[32px] ${
                    visualLayer === "environment"
                      ? "bg-[var(--color-elevated-slate)] text-[var(--color-soft-ivory)] border border-[var(--color-sea-glass)]/35"
                      : "text-[var(--color-muted-silver)] hover:text-[var(--color-soft-ivory)] border border-transparent"
                  }`}
                >
                  <Compass
                    className="w-3.5 h-3.5 text-[var(--color-champagne)]"
                    aria-hidden="true"
                  />
                  <span>Environmental View</span>
                </button>
                <button
                  type="button"
                  aria-pressed={visualLayer === "infrastructure"}
                  onClick={() => {
                    setViewContext("topology");
                    setVisualLayer("infrastructure");
                  }}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer min-h-[32px] ${
                    visualLayer === "infrastructure"
                      ? "bg-[var(--color-elevated-slate)] text-[var(--color-soft-ivory)] border border-[var(--color-sea-glass)]/35"
                      : "text-[var(--color-muted-silver)] hover:text-[var(--color-soft-ivory)] border border-transparent"
                  }`}
                >
                  <GitFork
                    className="w-3.5 h-3.5 text-[var(--color-sea-glass)]"
                    aria-hidden="true"
                  />
                  <span>Infrastructure View</span>
                </button>
                <button
                  type="button"
                  className="twin-layer-button"
                  aria-pressed={visualLayer === "risk"}
                  onClick={() => setVisualLayer("risk")}
                >
                  <Activity size={14} /> Risk Intelligence
                </button>
              </div>

              {/* Smooth Camera View Presets */}
              <div
                role="group"
                aria-label="Camera presets"
                className="inline-flex items-center p-1 rounded-xl bg-[var(--color-midnight-teal)]/88 border border-white/10 backdrop-blur-xl"
              >
                <button
                  type="button"
                  aria-pressed={cameraPreset === "overview"}
                  onClick={() => applyCameraPreset("overview")}
                  className={`px-2.5 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer min-h-[32px] ${
                    cameraPreset === "overview"
                      ? "bg-[var(--color-elevated-slate)] text-[var(--color-soft-ivory)]"
                      : "text-[var(--color-muted-silver)] hover:text-[var(--color-soft-ivory)]"
                  }`}
                >
                  Overview
                </button>
                <button
                  type="button"
                  aria-pressed={cameraPreset === "flow"}
                  onClick={() => applyCameraPreset("flow")}
                  className={`px-2.5 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer min-h-[32px] ${
                    cameraPreset === "flow"
                      ? "bg-[var(--color-elevated-slate)] text-[var(--color-soft-ivory)]"
                      : "text-[var(--color-muted-silver)] hover:text-[var(--color-soft-ivory)]"
                  }`}
                >
                  Follow Flow
                </button>
                <button
                  type="button"
                  aria-pressed={cameraPreset === "outfall"}
                  onClick={() => applyCameraPreset("outfall")}
                  className={`px-2.5 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer min-h-[32px] ${
                    cameraPreset === "outfall"
                      ? "bg-[var(--color-elevated-slate)] text-[var(--color-champagne)]"
                      : "text-[var(--color-muted-silver)] hover:text-[var(--color-soft-ivory)]"
                  }`}
                >
                  View Outfall
                </button>
              </div>

              {/* Camera Reset, Fullscreen, Pause, Guided Tour */}
              <div className="district-camera-actions inline-flex items-center gap-1 p-1 rounded-xl bg-[var(--color-midnight-teal)]/88 border border-white/10 backdrop-blur-xl">
                <button
                  type="button"
                  onClick={handleResetCamera}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs text-[var(--color-soft-ivory)]/90 hover:text-[var(--color-soft-ivory)] hover:bg-[var(--color-elevated-slate)] transition-colors cursor-pointer min-h-[32px]"
                >
                  <RotateCcw
                    className="w-3.5 h-3.5 text-[var(--color-sea-glass)]"
                    aria-hidden="true"
                  />
                  <span>Reset Camera</span>
                </button>

                <button
                  type="button"
                  onClick={handleToggleFullscreen}
                  aria-label={isFullscreen ? "Exit Fullscreen" : "Fullscreen"}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs text-[var(--color-soft-ivory)]/90 hover:text-[var(--color-soft-ivory)] hover:bg-[var(--color-elevated-slate)] transition-colors cursor-pointer min-h-[32px]"
                >
                  {isFullscreen ? (
                    <Minimize2
                      className="w-3.5 h-3.5 text-[var(--color-champagne)]"
                      aria-hidden="true"
                    />
                  ) : (
                    <Expand
                      className="w-3.5 h-3.5 text-[var(--color-champagne)]"
                      aria-hidden="true"
                    />
                  )}
                  <span className="hidden sm:inline">
                    {isFullscreen ? "Exit Fullscreen" : "Fullscreen"}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => setUserPaused((p) => !p)}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium text-[var(--color-soft-ivory)] bg-[var(--color-elevated-slate)]/80 hover:bg-[var(--color-elevated-slate)] transition-colors cursor-pointer min-h-[32px]"
                >
                  {userPaused ? (
                    <>
                      <Play
                        className="w-3.5 h-3.5 text-[var(--color-sea-glass)]"
                        aria-hidden="true"
                      />
                      <span>Play Animation</span>
                    </>
                  ) : (
                    <>
                      <Pause
                        className="w-3.5 h-3.5 text-[var(--color-sea-glass)]"
                        aria-hidden="true"
                      />
                      <span>Pause Animation</span>
                    </>
                  )}
                </button>

                <button
                  type="button"
                  data-testid="guided-story-toggle"
                  onClick={() => {
                    if (storyActive) {
                      setStoryActive(false);
                    } else {
                      applyGuidedStep(0);
                    }
                  }}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer min-h-[32px] ${
                    storyActive
                      ? "bg-[var(--color-champagne)]/20 text-[var(--color-champagne)] border border-[var(--color-champagne)]/40"
                      : "text-[var(--color-champagne)] hover:bg-[var(--color-elevated-slate)] border border-transparent"
                  }`}
                >
                  <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>
                    {storyActive ? "Exit Walkthrough" : "Guided Story"}
                  </span>
                </button>
              </div>
            </div>
          </header>

          {/* BAND 2: LEFT SCENARIO PANEL + OPEN 3D STAGE (+ OPTIONAL GUIDED BANNER) + RIGHT INSPECTOR */}
          <div className="flex-1 min-h-0 flex flex-col lg:flex-row lg:items-stretch lg:justify-between gap-4">
            {/* LEFT SCENARIO PANEL */}
            <aside
              data-testid="scenario-control-panel"
              aria-label="Scenario controls and operating modes"
              className="pointer-events-auto lg:w-[288px] shrink-0 self-stretch lg:self-start max-h-full flex flex-col"
            >
              <div className="rounded-2xl bg-[var(--color-midnight-teal)]/84 border border-white/10 backdrop-blur-xl overflow-hidden flex flex-col max-h-full">
                <div className="px-4 py-2.5 border-b border-white/8 flex items-center justify-between gap-2 shrink-0">
                  <div className="flex items-center gap-2">
                    <SlidersHorizontal
                      className="w-3.5 h-3.5 text-[var(--color-sea-glass)]"
                      aria-hidden="true"
                    />
                    <h3 className="text-xs font-semibold tracking-wide text-[var(--color-soft-ivory)]">
                      Scenario Controls
                    </h3>
                  </div>
                  <button
                    type="button"
                    aria-expanded={!controlsCollapsed}
                    onClick={() => setControlsCollapsed((c) => !c)}
                    className="inline-flex items-center gap-1 text-xs text-[var(--color-muted-silver)] hover:text-[var(--color-soft-ivory)] px-2 py-1 rounded-md hover:bg-white/6 cursor-pointer min-h-[28px]"
                  >
                    <span>{controlsCollapsed ? "Show" : "Hide"}</span>
                    {controlsCollapsed ? (
                      <ChevronDown className="w-3.5 h-3.5" aria-hidden="true" />
                    ) : (
                      <ChevronUp className="w-3.5 h-3.5" aria-hidden="true" />
                    )}
                  </button>
                </div>

                {!controlsCollapsed && (
                  <div className="p-3.5 space-y-3 overflow-y-auto">
                    <div className="grid grid-cols-2 gap-2">
                      <div className="rounded-xl bg-[var(--color-obsidian)]/75 border border-white/6 px-3 py-1.5 flex items-center justify-between">
                        <span className="text-[11px] text-[var(--color-muted-silver)]">
                          Monitoring
                        </span>
                        <span className="text-sm font-semibold font-mono text-[var(--color-soft-ivory)] tabular-nums">
                          {monitoredNodes.length}
                        </span>
                      </div>
                      <div className="rounded-xl bg-[var(--color-obsidian)]/75 border border-white/6 px-3 py-1.5 flex items-center justify-between">
                        <span className="text-[11px] text-[var(--color-muted-silver)]">
                          Supporting
                        </span>
                        <span className="text-sm font-semibold font-mono text-[var(--color-champagne)] tabular-nums">
                          {supportingNodes.length}
                        </span>
                      </div>
                    </div>

                    {/* Operating Modes */}
                    <div className="space-y-1.5">
                      <span className="block text-[11px] font-medium text-[var(--color-muted-silver)]">
                        Operating Mode
                      </span>
                      <div
                        className="grid grid-cols-1 gap-1.5"
                        role="group"
                        aria-label="Operating modes"
                      >
                        {(Object.keys(OPERATING_MODES) as OperatingMode[]).map(
                          (modeKey) => {
                            const cfg = OPERATING_MODES[modeKey];
                            const active = operatingMode === modeKey;
                            const dotColor =
                              modeKey === "unexpected"
                                ? "var(--color-risk-critical)"
                                : modeKey === "forecast"
                                  ? "var(--color-risk-moderate)"
                                  : "var(--color-sea-glass)";
                            return (
                              <button
                                key={modeKey}
                                type="button"
                                aria-pressed={active}
                                data-testid={`mode-btn-${modeKey}`}
                                onClick={() => handleModeSwitch(modeKey)}
                                className={`text-left px-3 py-2 rounded-xl border transition-colors cursor-pointer min-h-[36px] ${
                                  active
                                    ? "bg-[var(--color-elevated-slate)] border-[var(--color-sea-glass)]/40 text-[var(--color-soft-ivory)]"
                                    : "bg-[var(--color-obsidian)]/45 border-white/6 text-[var(--color-muted-silver)] hover:text-[var(--color-soft-ivory)] hover:border-white/14"
                                }`}
                              >
                                <div className="flex items-center justify-between gap-2">
                                  <span className="inline-flex items-center gap-2 text-xs font-medium">
                                    <span
                                      className="w-2 h-2 rounded-full shrink-0"
                                      style={{ backgroundColor: dotColor }}
                                      aria-hidden="true"
                                    />
                                    {cfg.label}
                                  </span>
                                  <span className="text-[11px] text-[var(--color-muted-silver)]">
                                    {cfg.shortTag}
                                  </span>
                                </div>
                              </button>
                            );
                          },
                        )}
                      </div>
                    </div>

                    {/* Sliders */}
                    <div className="space-y-2.5 pt-2 border-t border-white/8">
                      <div>
                        <div className="flex items-center justify-between text-xs mb-1">
                          <label
                            htmlFor="twin-rain-slider"
                            className="text-[var(--color-muted-silver)]"
                          >
                            Scenario Rainfall
                          </label>
                          <span
                            data-testid="twin-rainfall-readout"
                            className="font-mono font-semibold text-[var(--color-sea-glass)] tabular-nums"
                          >
                            {rainfallMmHr} mm/hr
                          </span>
                        </div>
                        <input
                          id="twin-rain-slider"
                          type="range"
                          min={0}
                          max={50}
                          step={1}
                          value={rainfallMmHr}
                          onChange={(e) =>
                            setRainfallMmHr(Number(e.target.value))
                          }
                          className="w-full accent-[var(--color-sea-glass)] cursor-pointer"
                        />
                      </div>

                      <div>
                        <div className="flex items-center justify-between text-xs mb-1">
                          <label
                            htmlFor="twin-dry-slider"
                            className="text-[var(--color-muted-silver)]"
                          >
                            Antecedent Dry Days
                          </label>
                          <span
                            data-testid="twin-drydays-readout"
                            className="font-mono font-semibold text-[var(--color-champagne)] tabular-nums"
                          >
                            {dryDays} days
                          </span>
                        </div>
                        <input
                          id="twin-dry-slider"
                          type="range"
                          min={0}
                          max={30}
                          step={1}
                          value={dryDays}
                          onChange={(e) => setDryDays(Number(e.target.value))}
                          className="w-full accent-[var(--color-champagne)] cursor-pointer"
                        />
                      </div>
                    </div>

                    {/* Layer Toggles */}
                    <div className="grid grid-cols-2 gap-2 pt-2 border-t border-white/8">
                      <label
                        htmlFor="twin-flow-toggle"
                        className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg bg-[var(--color-obsidian)]/60 border border-white/6 text-xs text-[var(--color-soft-ivory)] cursor-pointer"
                      >
                        <span className="inline-flex items-center gap-1.5">
                          <Waves
                            className="w-3.5 h-3.5 text-[var(--color-sea-glass)]"
                            aria-hidden="true"
                          />
                          <span>Flow</span>
                        </span>
                        <input
                          id="twin-flow-toggle"
                          type="checkbox"
                          role="switch"
                          aria-checked={flowEnabled}
                          checked={flowEnabled}
                          onChange={(e) => setFlowEnabled(e.target.checked)}
                          className="w-3.5 h-3.5 accent-[var(--color-sea-glass)] cursor-pointer"
                        />
                      </label>

                      <label
                        htmlFor="twin-risk-toggle"
                        className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg bg-[var(--color-obsidian)]/60 border border-white/6 text-xs text-[var(--color-soft-ivory)] cursor-pointer"
                      >
                        <span className="inline-flex items-center gap-1.5">
                          <Layers
                            className="w-3.5 h-3.5 text-[var(--color-risk-moderate)]"
                            aria-hidden="true"
                          />
                          <span>Risk</span>
                        </span>
                        <input
                          id="twin-risk-toggle"
                          type="checkbox"
                          role="switch"
                          aria-checked={visualLayer === "risk"}
                          checked={visualLayer === "risk"}
                          onChange={(e) => {
                            setRiskLayerEnabled(e.target.checked);
                            setVisualLayer(
                              e.target.checked ? "risk" : "environment",
                            );
                          }}
                          className="w-3.5 h-3.5 accent-[var(--color-risk-moderate)] cursor-pointer"
                        />
                      </label>
                    </div>

                    {/* Simulated Scenario Provenance */}
                    <div
                      data-testid="simulated-scenario-notice"
                      className={`rounded-xl px-3 py-2 text-[11px] leading-snug border ${
                        operatingMode === "unexpected"
                          ? "bg-[var(--color-risk-critical)]/10 border-[var(--color-risk-critical)]/30 text-[var(--color-soft-ivory)]"
                          : "bg-[var(--color-obsidian)]/70 border-white/6 text-[var(--color-muted-silver)]"
                      }`}
                    >
                      <p className="font-medium text-[var(--color-soft-ivory)] flex items-center gap-1.5">
                        {operatingMode === "unexpected" ? (
                          <ShieldAlert
                            className="w-3.5 h-3.5 text-[var(--color-risk-critical)] shrink-0"
                            aria-hidden="true"
                          />
                        ) : (
                          <Activity
                            className="w-3.5 h-3.5 text-[var(--color-sea-glass)] shrink-0"
                            aria-hidden="true"
                          />
                        )}
                        <span className="truncate">{scenarioStatusText}</span>
                      </p>
                      <p className="mt-1 text-[11px] opacity-90">
                        {modeCfg.operationalDirective}
                      </p>
                    </div>
                  </div>
                )}
              </div>
            </aside>

            {/* OPEN CENTER STAGE + OPTIONAL GUIDED WALKTHROUGH BANNER */}
            <div className="flex-1 min-w-0 flex flex-col justify-end items-center pointer-events-none pb-1">
              {currentStory && (
                <div
                  data-testid="guided-story-card"
                  role="region"
                  aria-label={`Guided sequence step ${currentStory.stepNumber} of ${GUIDED_STORY_STEPS.length}`}
                  className="pointer-events-auto w-full max-w-lg rounded-2xl bg-[var(--color-midnight-teal)]/92 border border-[var(--color-champagne)]/30 backdrop-blur-xl px-4 py-3 shadow-2xl space-y-2"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-medium text-[var(--color-champagne)]">
                      {currentStory.badge} ({currentStory.stepNumber} /{" "}
                      {GUIDED_STORY_STEPS.length})
                    </span>
                    <button
                      type="button"
                      onClick={() => setStoryActive(false)}
                      aria-label="Close guided sequence"
                      className="text-xs text-[var(--color-muted-silver)] hover:text-[var(--color-soft-ivory)] px-1.5 py-0.5 rounded hover:bg-white/8 cursor-pointer"
                    >
                      Close
                    </button>
                  </div>
                  <h4 className="text-sm font-semibold text-[var(--color-soft-ivory)]">
                    {currentStory.title}
                  </h4>
                  <p className="text-xs text-champagne">
                    Illustrative scenario · not measured field conditions
                  </p>
                  <p className="text-xs text-[var(--color-muted-silver)] leading-relaxed">
                    {currentStory.description}
                  </p>
                  <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        className="twin-layer-button"
                        aria-label={
                          storyPaused
                            ? "Play guided story"
                            : "Pause guided story"
                        }
                        onClick={() => setStoryPaused((v) => !v)}
                      >
                        {storyPaused ? <Play size={14} /> : <Pause size={14} />}
                      </button>
                      <button
                        type="button"
                        disabled={storyIndex === 0}
                        onClick={() => applyGuidedStep(storyIndex - 1)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-white/12 text-xs text-[var(--color-soft-ivory)] disabled:opacity-40 hover:bg-[var(--color-elevated-slate)] cursor-pointer"
                      >
                        <ArrowLeft className="w-3 h-3" aria-hidden="true" />{" "}
                        Back
                      </button>
                      {storyIndex < GUIDED_STORY_STEPS.length - 1 ? (
                        <button
                          type="button"
                          onClick={() => applyGuidedStep(storyIndex + 1)}
                          className="inline-flex items-center gap-1 px-3 py-1 rounded-lg bg-[var(--color-sea-glass)] text-[var(--color-obsidian)] text-xs font-semibold hover:bg-[#7ADBC9] cursor-pointer"
                        >
                          Next Step{" "}
                          <ArrowRight className="w-3 h-3" aria-hidden="true" />
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setStoryActive(false)}
                          className="inline-flex items-center gap-1 px-3 py-1 rounded-lg bg-[var(--color-champagne)] text-[var(--color-obsidian)] text-xs font-semibold cursor-pointer"
                        >
                          Finish Walkthrough
                        </button>
                      )}
                    </div>
                    {currentStory.ctaHref && currentStory.ctaLabel && (
                      <Link
                        prefetch={false}
                        href={currentStory.ctaHref}
                        className="inline-flex items-center gap-1 px-3 py-1 rounded-lg bg-[var(--color-elevated-slate)] border border-[var(--color-sea-glass)]/40 text-xs font-medium text-[var(--color-sea-glass)] hover:text-[var(--color-soft-ivory)]"
                      >
                        <span>{currentStory.ctaLabel}</span>
                        <ArrowRight className="w-3 h-3" aria-hidden="true" />
                      </Link>
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* RIGHT STATION INSPECTOR PANEL */}
            {selectedNode && selectedRisk && (
              <aside
                data-testid="station-inspector-panel"
                aria-label={`Inspection details for ${selectedNode.name}`}
                className="pointer-events-auto lg:w-[336px] shrink-0 self-stretch max-h-full flex flex-col animate-[fadeIn_180ms_ease-out]"
              >
                <div className="rounded-2xl bg-[var(--color-midnight-teal)]/92 border border-white/12 backdrop-blur-xl shadow-2xl overflow-hidden flex flex-col max-h-full">
                  <div className="px-4 py-3 border-b border-white/10 flex items-start justify-between gap-3 shrink-0">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-mono text-xs font-semibold text-[var(--color-sea-glass)]">
                          {selectedNode.locationId}
                        </span>
                        <span
                          className="inline-flex items-center text-[11px] font-semibold px-2 py-0.5 rounded-full border capitalize"
                          style={{
                            color: getRiskPaletteColor(
                              selectedRisk.category,
                              selectedNode.isOutfall,
                              selectedNode.nodeType === "junction",
                            ),
                            borderColor: `${getRiskPaletteColor(
                              selectedRisk.category,
                              selectedNode.isOutfall,
                              selectedNode.nodeType === "junction",
                            )}50`,
                            backgroundColor: `${getRiskPaletteColor(
                              selectedRisk.category,
                              selectedNode.isOutfall,
                              selectedNode.nodeType === "junction",
                            )}16`,
                          }}
                        >
                          {selectedNode.isMonitored
                            ? `${selectedRisk.category} risk`
                            : selectedNode.isOutfall
                              ? "Receiving Outfall"
                              : "Confluence Node"}
                        </span>
                      </div>
                      <h3 className="text-base font-semibold text-[var(--color-soft-ivory)] mt-1 leading-tight">
                        {selectedNode.name}
                      </h3>
                      <p className="text-xs text-[var(--color-muted-silver)] mt-0.5">
                        {selectedNode.subcatchmentTag}
                      </p>
                    </div>

                    <button
                      type="button"
                      onClick={() => handleSelectStation(null)}
                      aria-label="Close station details"
                      className="p-1.5 rounded-lg text-[var(--color-muted-silver)] hover:text-[var(--color-soft-ivory)] hover:bg-[var(--color-elevated-slate)] transition-colors cursor-pointer shrink-0 min-h-[32px] min-w-[32px] flex items-center justify-center"
                    >
                      <X className="w-4 h-4" aria-hidden="true" />
                    </button>
                  </div>

                  {/* Scrollable Middle */}
                  <div className="p-3 space-y-2.5 overflow-y-auto flex-1 min-h-0 text-xs">
                    {/* Explicit Recorded vs Forecast vs Simulated Provenance Bar */}
                    <div className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-xl bg-[var(--color-obsidian)]/75 border border-white/8 text-[11px]">
                      <span className="text-[var(--color-muted-silver)]">
                        Recorded Obs:{" "}
                        <strong className="text-[var(--color-soft-ivory)] font-medium">
                          {selectedNode.latestInspectionAgo}
                        </strong>
                      </span>
                      <span className="text-[var(--color-champagne)] font-medium">
                        {operatingMode === "forecast"
                          ? "Simulated Forecast"
                          : operatingMode === "unexpected"
                            ? "Simulated Squall"
                            : "Simulated Baseline"}
                      </span>
                    </div>

                    {selectedNode.isMonitored ? (
                      <div className="rounded-xl bg-[var(--color-elevated-slate)]/55 border border-white/10 px-3 py-2.5 space-y-1.5">
                        <div className="flex items-baseline justify-between gap-2">
                          <span className="text-[var(--color-muted-silver)] font-medium">
                            Illustrative Risk Score
                          </span>
                          <span
                            data-testid="inspector-risk-score"
                            className="text-xl font-semibold font-mono tabular-nums text-[var(--color-soft-ivory)]"
                          >
                            {selectedRisk.totalScore.toFixed(1)}
                            <span className="text-xs text-[var(--color-muted-silver)] font-normal">
                              {" "}
                              / 100
                            </span>
                          </span>
                        </div>
                        <div className="h-1.5 rounded-full bg-[var(--color-obsidian)] overflow-hidden">
                          <div
                            className="h-full rounded-full transition-all duration-300"
                            style={{
                              width: `${Math.min(100, Math.max(4, selectedRisk.totalScore))}%`,
                              backgroundColor: getRiskPaletteColor(
                                selectedRisk.category,
                              ),
                            }}
                          />
                        </div>
                        <p className="text-[11px] text-[var(--color-muted-silver)]">
                          Weighted index under {scenarioStatusText}. Not a
                          physical flood probability.
                        </p>
                      </div>
                    ) : (
                      <div className="rounded-xl bg-[var(--color-elevated-slate)]/55 border border-[var(--color-champagne)]/25 p-3 space-y-1">
                        <p className="text-xs font-medium text-[var(--color-champagne)]">
                          {selectedNode.isOutfall
                            ? "Receiving Water / Outfall Interface"
                            : "Supporting Hydraulic Node"}
                        </p>
                        <p className="text-[var(--color-muted-silver)] leading-relaxed">
                          {selectedNode.inspectionSummary}
                        </p>
                        <p className="text-[11px] text-[var(--color-champagne)]/90 pt-1">
                          Illustrative hydrology visualization — not a measured
                          physical discharge simulation.
                        </p>
                      </div>
                    )}

                    <div className="rounded-xl bg-[var(--color-obsidian)]/65 border border-white/8 px-3 py-2 space-y-1">
                      <div className="flex items-center justify-between text-[11px]">
                        <span className="text-[var(--color-muted-silver)]">
                          Latest Inspection
                        </span>
                        <span className="text-[var(--color-sea-glass)] font-medium">
                          {selectedNode.latestInspectionStatus}
                        </span>
                      </div>
                      <p className="text-[11px] text-[var(--color-soft-ivory)]/90 leading-relaxed">
                        {selectedNode.inspectionSummary}
                      </p>
                      <p className="text-[11px] text-[var(--color-muted-silver)] pt-1 border-t border-white/8">
                        Land Use:{" "}
                        <span className="text-[var(--color-soft-ivory)]">
                          {selectedNode.landUseLabel}
                        </span>
                      </p>
                    </div>

                    {selectedRisk.missingWarnings.length > 0 && (
                      <div className="rounded-xl bg-[var(--color-risk-moderate)]/10 border border-[var(--color-risk-moderate)]/30 px-3 py-2 text-[11px] text-[var(--color-soft-ivory)]">
                        <p className="font-medium text-[var(--color-risk-moderate)] flex items-center gap-1.5">
                          <AlertTriangle
                            className="w-3.5 h-3.5 shrink-0"
                            aria-hidden="true"
                          />
                          Partial Observation Notice
                        </p>
                        <p className="text-[var(--color-muted-silver)] mt-0.5 leading-snug">
                          {selectedRisk.missingWarnings.join("; ")}. Available
                          weights re-normalized proportionally.
                        </p>
                      </div>
                    )}

                    {selectedNode.isMonitored && (
                      <div className="space-y-1.5">
                        <div className="flex items-center justify-between text-[11px] text-[var(--color-muted-silver)]">
                          <span className="font-medium text-[var(--color-soft-ivory)]">
                            Factor Breakdown
                          </span>
                          <span>Points contribution</span>
                        </div>
                        <div className="space-y-1.5">
                          {selectedRisk.factors.map((f) => (
                            <div key={f.key} className="space-y-0.5">
                              <div className="flex items-center justify-between text-[11px]">
                                <span className="text-[var(--color-soft-ivory)]">
                                  {f.label}
                                </span>
                                <span className="font-mono tabular-nums text-[var(--color-muted-silver)]">
                                  {f.status === "missing"
                                    ? "Missing"
                                    : `${f.contributionPoints?.toFixed(1)} pts`}
                                </span>
                              </div>
                              <div className="h-1 rounded-full bg-[var(--color-obsidian)] overflow-hidden">
                                <div
                                  className="h-full rounded-full"
                                  style={{
                                    width:
                                      f.status === "missing"
                                        ? "0%"
                                        : `${Math.min(100, (f.normalizedValue ?? 0) * 100)}%`,
                                    backgroundColor: "var(--color-sea-glass)",
                                  }}
                                />
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    <div
                      className={`rounded-xl border px-3 py-2 text-[11px] leading-snug ${
                        selectedRisk.safetyLockout
                          ? "bg-[var(--color-risk-critical)]/10 border-[var(--color-risk-critical)]/30 text-[var(--color-soft-ivory)]"
                          : "bg-[var(--color-obsidian)]/75 border-white/10 text-[var(--color-muted-silver)]"
                      }`}
                    >
                      <span
                        className={`block font-semibold mb-0.5 ${
                          selectedRisk.safetyLockout
                            ? "text-[var(--color-risk-critical)]"
                            : "text-[var(--color-champagne)]"
                        }`}
                      >
                        Recommended Safe Operational Action
                      </span>
                      {selectedRisk.recommendedAction}
                    </div>
                  </div>

                  {/* Sticky Action Footer */}
                  <div className="p-3 border-t border-white/10 bg-[#0B1219]/95 flex flex-col gap-2 shrink-0">
                    <Link
                      prefetch={false}
                      href={selectedNode.isMonitored ? `/daily-monitoring?station=${encodeURIComponent(selectedNode.locationId)}` : "/digital-twin"}
                      className="w-full min-h-[38px] px-3.5 py-2 rounded-xl bg-[var(--color-sea-glass)] hover:bg-[#7ADBC9] text-[var(--color-obsidian)] text-xs font-semibold transition-colors inline-flex items-center justify-center gap-2"
                    >
                      <span>{selectedNode.isMonitored ? "Open Station Field Logs" : "Open Digital Twin"}</span>
                      <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                    </Link>

                    <button
                      type="button"
                      onClick={() => openDetailsDialog(selectedNode.id)}
                      className="w-full min-h-[34px] px-3.5 py-1.5 rounded-xl border border-white/12 bg-[var(--color-midnight-teal)] hover:bg-[var(--color-elevated-slate)] text-xs font-medium text-[var(--color-soft-ivory)] transition-colors cursor-pointer inline-flex items-center justify-center gap-2"
                    >
                      <MapPin
                        className="w-3.5 h-3.5 text-[var(--color-champagne)]"
                        aria-hidden="true"
                      />
                      <span>View Station Details</span>
                    </button>
                  </div>
                </div>
              </aside>
            )}
          </div>

          {/* BAND 3: MINIMAL, NON-CROWDED BOTTOM DOCK + READABLE LEGEND */}
          <footer className="pointer-events-auto flex flex-col xl:flex-row xl:items-center xl:justify-between gap-2.5 shrink-0">
            <nav
              aria-label="Catchment stations"
              className="flex flex-wrap items-center gap-1 p-1 rounded-2xl bg-[var(--color-midnight-teal)]/88 border border-white/10 backdrop-blur-xl"
            >
              {monitoredNodes.map((node) => {
                const r = nodeRisks.get(node.id);
                const active = selectedId === node.id;
                const dotHex =
                  riskLayerEnabled && r
                    ? getRiskPaletteColor(r.category)
                    : "var(--color-sea-glass)";
                const shortCode = node.locationId.replace("MUM-", "");
                return (
                  <button
                    key={node.id}
                    type="button"
                    data-testid={`station-pill-${node.locationId}`}
                    aria-label={`${node.name} (${node.locationId})`}
                    aria-pressed={active}
                    onClick={() => handleSelectStation(active ? null : node.id)}
                    onMouseEnter={() => setHoveredId(node.id)}
                    onMouseLeave={() => setHoveredId(null)}
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-xs font-medium transition-colors cursor-pointer min-h-[32px] ${
                      active
                        ? "bg-[var(--color-elevated-slate)] text-[var(--color-soft-ivory)] border border-[var(--color-sea-glass)]/45"
                        : "text-[var(--color-muted-silver)] hover:text-[var(--color-soft-ivory)] hover:bg-white/6 border border-transparent"
                    }`}
                  >
                    <span
                      className="w-2 h-2 rounded-full shrink-0"
                      style={{ backgroundColor: dotHex }}
                      aria-hidden="true"
                    />
                    <span className="font-mono text-xs">{shortCode}</span>
                    {r && (
                      <span className="font-mono text-xs tabular-nums text-[var(--color-soft-ivory)]/90">
                        {r.totalScore.toFixed(0)}
                      </span>
                    )}
                  </button>
                );
              })}

              <span
                className="h-4 w-px bg-white/12 mx-0.5 hidden sm:inline-block"
                aria-hidden="true"
              />

              {supportingNodes.map((node) => {
                const active = selectedId === node.id;
                const dotHex = node.isOutfall
                  ? "var(--color-champagne)"
                  : "var(--color-sea-glass)";
                const shortCode = node.locationId.replace("MUM-", "");
                return (
                  <button
                    key={node.id}
                    type="button"
                    data-testid={`station-pill-${node.locationId}`}
                    aria-label={`${node.name} (${node.locationId})`}
                    aria-pressed={active}
                    onClick={() => {
                      if (active) {
                        handleSelectStation(null);
                      } else if (node.isOutfall) {
                        setSelectedId("outfall-001");
                        setCameraPreset("outfall");
                      } else {
                        handleSelectStation(node.id);
                      }
                    }}
                    onMouseEnter={() => setHoveredId(node.id)}
                    onMouseLeave={() => setHoveredId(null)}
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-xs font-mono transition-colors cursor-pointer min-h-[32px] ${
                      active
                        ? "bg-[var(--color-elevated-slate)] text-[var(--color-soft-ivory)] border border-[var(--color-champagne)]/45"
                        : "text-[var(--color-muted-silver)] hover:text-[var(--color-soft-ivory)] hover:bg-white/6 border border-transparent"
                    }`}
                  >
                    <span
                      className="w-1.5 h-1.5 rounded-full shrink-0"
                      style={{ backgroundColor: dotHex }}
                      aria-hidden="true"
                    />
                    <span>{shortCode}</span>
                  </button>
                );
              })}
            </nav>

            {/* Minimal, Readable Risk Legend & Selected Station Summary */}
            <div className="flex flex-wrap items-center gap-x-3.5 gap-y-1.5 px-3.5 py-2 rounded-2xl bg-[var(--color-midnight-teal)]/88 border border-white/10 backdrop-blur-xl text-xs text-[var(--color-muted-silver)]">
              <span className="inline-flex items-center gap-1.5">
                <span
                  className="w-2 h-2 rounded-full bg-[var(--color-sea-glass)]"
                  aria-hidden="true"
                />{" "}
                Low
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span
                  className="w-2 h-2 rounded-full bg-[var(--color-risk-moderate)]"
                  aria-hidden="true"
                />{" "}
                Moderate
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span
                  className="w-2 h-2 rounded-full bg-[var(--color-risk-high)]"
                  aria-hidden="true"
                />{" "}
                High
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span
                  className="w-2 h-2 rounded-full bg-[var(--color-risk-critical)]"
                  aria-hidden="true"
                />{" "}
                Critical
              </span>
              <span className="text-white/20 hidden sm:inline">|</span>
              <span className="text-[var(--color-soft-ivory)] inline-flex items-center gap-1.5 font-medium">
                <Eye
                  className="w-3.5 h-3.5 text-[var(--color-sea-glass)]"
                  aria-hidden="true"
                />
                {selectedNode
                  ? `${selectedNode.shortLabel}${
                      selectedNode.isMonitored && selectedRisk
                        ? ` · ${selectedRisk.totalScore.toFixed(1)}`
                        : ""
                    }`
                  : sceneReady
                    ? "Orbit · Zoom · Select"
                    : "Initializing scene…"}
              </span>
            </div>
          </footer>
        </div>

        {/* ACCESSIBLE NATIVE STATION DETAILS DIALOG */}
        <dialog
          ref={detailDialogRef}
          aria-labelledby="station-detail-dialog-title"
          onClick={(e) => {
            if (e.target === detailDialogRef.current)
              detailDialogRef.current.close();
          }}
          className="rounded-2xl border border-white/15 bg-[var(--color-midnight-teal)] text-[var(--color-soft-ivory)] shadow-2xl max-w-xl w-[92vw] p-0"
        >
          {detailNode && detailRisk && (
            <div className="p-6 space-y-5">
              <div className="flex items-start justify-between gap-4 border-b border-white/10 pb-4">
                <div>
                  <span className="font-mono text-xs text-[var(--color-sea-glass)]">
                    {detailNode.locationId}
                  </span>
                  <h2
                    id="station-detail-dialog-title"
                    className="text-xl font-semibold text-[var(--color-soft-ivory)] mt-1"
                  >
                    {detailNode.name}
                  </h2>
                  <p className="text-xs text-[var(--color-muted-silver)] mt-0.5">
                    {detailNode.subcatchmentTag} ·{" "}
                    {detailNode.drainageTypeLabel}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => detailDialogRef.current?.close()}
                  aria-label="Close station details dialog"
                  className="p-2 rounded-lg text-[var(--color-muted-silver)] hover:text-[var(--color-soft-ivory)] hover:bg-[var(--color-elevated-slate)] cursor-pointer"
                >
                  <X className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                <div className="rounded-xl bg-[var(--color-obsidian)] border border-white/10 p-3">
                  <span className="block text-[11px] text-[var(--color-muted-silver)]">
                    Channel Profile
                  </span>
                  <span className="font-mono text-sm font-semibold text-[var(--color-soft-ivory)] mt-1 block">
                    {detailNode.drainageWidthM.toFixed(1)}m ×{" "}
                    {detailNode.drainageDepthM.toFixed(1)}m
                  </span>
                </div>
                <div className="rounded-xl bg-[var(--color-obsidian)] border border-white/10 p-3">
                  <span className="block text-[11px] text-[var(--color-muted-silver)]">
                    Catchment Area
                  </span>
                  <span className="font-mono text-sm font-semibold text-[var(--color-soft-ivory)] mt-1 block">
                    {detailNode.catchmentAreaKm2.toFixed(2)} km²
                  </span>
                </div>
                <div className="rounded-xl bg-[var(--color-obsidian)] border border-white/10 p-3">
                  <span className="block text-[11px] text-[var(--color-muted-silver)]">
                    Crew Travel
                  </span>
                  <span className="font-mono text-sm font-semibold text-[var(--color-soft-ivory)] mt-1 block">
                    {detailNode.travelTimeMin > 0
                      ? `${detailNode.travelTimeMin} min`
                      : "Coastal outlet"}
                  </span>
                </div>
                <div className="rounded-xl bg-[var(--color-obsidian)] border border-white/10 p-3">
                  <span className="block text-[11px] text-[var(--color-muted-silver)]">
                    Recorded Plastic
                  </span>
                  <span className="font-mono text-sm font-semibold text-[var(--color-champagne)] mt-1 block">
                    {detailNode.latestWeightKg !== null
                      ? `${detailNode.latestWeightKg.toFixed(1)} kg`
                      : "Unmeasured"}
                  </span>
                </div>
              </div>

              {detailNode.isMonitored && (
                <div className="space-y-2">
                  <h3 className="text-xs font-semibold text-[var(--color-muted-silver)]">
                    Transparent Weighted Scoring Audit ({scenarioStatusText})
                  </h3>
                  <div className="rounded-xl border border-white/10 overflow-hidden">
                    <table className="w-full text-xs text-left">
                      <thead className="bg-[var(--color-obsidian)] text-[var(--color-muted-silver)]">
                        <tr>
                          <th scope="col" className="px-3 py-2">
                            Factor
                          </th>
                          <th scope="col" className="px-3 py-2">
                            Input Reading
                          </th>
                          <th scope="col" className="px-3 py-2 text-right">
                            Contribution
                          </th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-white/8">
                        {detailRisk.factors.map((f) => (
                          <tr key={f.key}>
                            <td className="px-3 py-2 font-medium text-[var(--color-soft-ivory)]">
                              {f.label}
                            </td>
                            <td className="px-3 py-2 text-[var(--color-muted-silver)]">
                              {f.detail}
                            </td>
                            <td className="px-3 py-2 text-right font-mono tabular-nums text-[var(--color-sea-glass)]">
                              {f.contributionPoints !== null
                                ? `${f.contributionPoints.toFixed(1)} pts`
                                : "Re-weighted"}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-white/10">
                <span className="text-xs text-[var(--color-muted-silver)]">
                  Conceptual network · Simulated illustrative scenario
                </span>
                <div className="flex items-center gap-2">
                  <Link
                    prefetch={false}
                    href={detailNode.isMonitored ? `/daily-monitoring?station=${encodeURIComponent(detailNode.locationId)}` : "/daily-monitoring"}
                    onClick={() => detailDialogRef.current?.close()}
                    className="px-3.5 py-2 rounded-xl border border-white/15 text-xs font-medium text-[var(--color-soft-ivory)] hover:bg-[var(--color-elevated-slate)]"
                  >
                    Open Field Logs
                  </Link>
                  <Link
                    prefetch={false}
                    href="/digital-twin"
                    onClick={() => detailDialogRef.current?.close()}
                    className="px-4 py-2 rounded-xl bg-[var(--color-sea-glass)] text-[var(--color-obsidian)] text-xs font-semibold hover:bg-[#7ADBC9]"
                  >
                    Open Station in Digital Twin
                  </Link>
                </div>
              </div>
            </div>
          )}
        </dialog>
      </div>
    </section>
  );
}
