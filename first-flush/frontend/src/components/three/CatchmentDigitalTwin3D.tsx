"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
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
          canvas.getContext("experimental-webgl"))
    );
  } catch {
    return false;
  }
}

export default function CatchmentDigitalTwin3D() {
  const consoleRef = useRef<HTMLDivElement>(null);
  const detailDialogRef = useRef<HTMLDialogElement>(null);

  const [webglSupported] = useState<boolean>(() => detectWebGLSupport());
  const [reducedMotion, setReducedMotion] = useState<boolean>(() =>
    typeof window !== "undefined"
      ? window.matchMedia("(prefers-reduced-motion: reduce)").matches
      : false
  );
  const [inView, setInView] = useState(true);
  const [userPaused, setUserPaused] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);

  const [operatingMode, setOperatingMode] = useState<OperatingMode>("forecast");
  const [viewContext, setViewContext] = useState<ViewContextMode>("topology");
  const [cameraPreset, setCameraPreset] = useState<CameraPreset>("overview");
  const [rainfallMmHr, setRainfallMmHr] = useState<number>(
    OPERATING_MODES.forecast.defaultRainfallMmHr
  );
  const [dryDays, setDryDays] = useState<number>(OPERATING_MODES.forecast.defaultDryDays);
  const [flowEnabled, setFlowEnabled] = useState(true);
  const [riskLayerEnabled, setRiskLayerEnabled] = useState(true);
  const [controlsCollapsed, setControlsCollapsed] = useState(false);

  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const [resetNonce, setResetNonce] = useState(0);
  const [sceneReady, setSceneReady] = useState(false);
  const [detailNodeId, setDetailNodeId] = useState<string | null>(null);

  // Optional 6-Step Guided Environmental Sequence
  const [storyActive, setStoryActive] = useState(false);
  const [storyIndex, setStoryIndex] = useState(0);

  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const onMqChange = () => setReducedMotion(mq.matches);
    mq.addEventListener("change", onMqChange);

    const onFsChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };
    document.addEventListener("fullscreenchange", onFsChange);

    const el = consoleRef.current;
    let obs: IntersectionObserver | null = null;
    if (el) {
      obs = new IntersectionObserver(
        ([entry]) => setInView(entry.isIntersecting),
        { threshold: 0.05 }
      );
      obs.observe(el);
    }

    return () => {
      mq.removeEventListener("change", onMqChange);
      document.removeEventListener("fullscreenchange", onFsChange);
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
      const clamped = Math.max(0, Math.min(GUIDED_STORY_STEPS.length - 1, index));
      const step = GUIDED_STORY_STEPS[clamped];
      setStoryActive(true);
      setStoryIndex(clamped);
      if (step.mode) {
        handleModeSwitch(step.mode);
      }
      if (step.ensureFlowOn) {
        setFlowEnabled(true);
      }
      setSelectedId(step.focusNodeId);
      setCameraPreset(step.cameraPreset);
    },
    [handleModeSwitch]
  );

  const handleToggleFullscreen = useCallback(async () => {
    const el = consoleRef.current;
    if (!el) return;
    try {
      if (!document.fullscreenElement) {
        await el.requestFullscreen();
      } else {
        await document.exitFullscreen();
      }
    } catch {
      // Ignore gracefully when browser policy blocks fullscreen in embeds
    }
  }, []);

  const nodeRisks = useMemo(() => {
    const map = new Map<string, ComputedStationRisk>();
    CATCHMENT_NODES.forEach((node) => {
      map.set(node.id, calculateCatchmentRisk(node, rainfallMmHr, dryDays, operatingMode));
    });
    return map;
  }, [rainfallMmHr, dryDays, operatingMode]);

  const monitoredNodes = useMemo(
    () => CATCHMENT_NODES.filter((n) => n.isMonitored),
    []
  );
  const supportingNodes = useMemo(
    () => CATCHMENT_NODES.filter((n) => !n.isMonitored),
    []
  );

  const selectedNode: CatchmentNode | null = useMemo(
    () => CATCHMENT_NODES.find((n) => n.id === selectedId) ?? null,
    [selectedId]
  );
  const selectedRisk = selectedNode ? nodeRisks.get(selectedNode.id) : undefined;

  const detailNode: CatchmentNode | null = useMemo(
    () => CATCHMENT_NODES.find((n) => n.id === detailNodeId) ?? selectedNode,
    [detailNodeId, selectedNode]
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
    rainfallMmHr !== modeCfg.defaultRainfallMmHr || dryDays !== modeCfg.defaultDryDays;
  const paused = userPaused || !inView;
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
      className={
        isFullscreen
          ? "w-screen h-screen bg-[#080D13]"
          : "py-14 md:py-20 px-3 sm:px-5 bg-gradient-to-b from-[#070B10] via-[#080D13] to-[#070B10]"
      }
    >
      <div
        ref={consoleRef}
        data-testid="catchment-digital-twin-console"
        className={`relative mx-auto overflow-hidden border border-white/10 bg-[#080D13] shadow-[0_28px_84px_-24px_rgba(0,0,0,0.92)] transition-all duration-300 ${
          isFullscreen
            ? "w-full h-full rounded-none border-0"
            : "w-[94vw] max-w-[1460px] rounded-[22px] flex flex-col lg:block lg:h-[85vh] lg:min-h-[736px] lg:max-h-[920px]"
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
          aria-label="Interactive 3D coastal drainage catchment diorama"
        >
          {webglSupported ? (
            <Canvas
              shadows="soft"
              dpr={[1, 1.75]}
              camera={{ position: [6.1, 5.9, 9.4], fov: 34, near: 0.2, far: 65 }}
              gl={{
                antialias: true,
                alpha: false,
                powerPreference: "high-performance",
                toneMapping: THREE.ACESFilmicToneMapping,
                toneMappingExposure: 1.18,
                preserveDrawingBuffer: true,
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
                reducedMotion={reducedMotion}
                resetNonce={resetNonce}
                onInteractionReady={() => setSceneReady(true)}
              />
            </Canvas>
          ) : (
            <div className="w-full h-full flex flex-col items-center justify-center p-8 text-center bg-[#0D151D]">
              <Waves className="w-10 h-10 text-[#65CFC0] mb-3" aria-hidden="true" />
              <p className="text-base font-medium text-[#F4F5F2]">
                WebGL 3D rendering is unavailable in this browser context.
              </p>
              <p className="text-sm text-[#A4B0B8] max-w-md mt-1">
                Select any station below to inspect illustrative risk factors across the conceptual network.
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
                <span className="inline-flex items-center gap-1.5 text-xs font-medium tracking-wide text-[#65CFC0]">
                  <span className="w-1.5 h-1.5 rounded-full bg-[#65CFC0]" aria-hidden="true" />
                  Catchment Digital Twin
                </span>
                <span className="text-xs px-2.5 py-0.5 rounded-full bg-[#111A23]/90 border border-[#C7AD7D]/30 text-[#C7AD7D]">
                  Conceptual Diorama · Not Surveyed Coordinates
                </span>
              </div>

              <h2
                id="catchment-twin-heading"
                className="font-semibold tracking-tight text-[#F4F5F2]"
                style={{ fontSize: "clamp(1.38rem, 1.9vw, 1.88rem)", lineHeight: 1.15 }}
              >
                See the network. Anticipate the impact.
              </h2>

              <p className="text-xs sm:text-[13px] text-[#A4B0B8] leading-snug">
                Explore how rainfall risk moves through a connected conceptual drainage network.
              </p>
            </div>

            {/* TOP-RIGHT COMPACT TOOLBAR */}
            <div className="flex flex-wrap lg:justify-end items-center gap-2 self-start lg:max-w-[740px]">
              {/* View Context */}
              <div
                role="group"
                aria-label="Digital twin context framing"
                className="inline-flex items-center p-1 rounded-xl bg-[#111A23]/88 border border-white/10 backdrop-blur-xl"
              >
                <button
                  type="button"
                  aria-pressed={viewContext === "geographic"}
                  onClick={() => setViewContext("geographic")}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer min-h-[32px] ${
                    viewContext === "geographic"
                      ? "bg-[#1B2833] text-[#F4F5F2] border border-[#65CFC0]/35"
                      : "text-[#A4B0B8] hover:text-[#F4F5F2] border border-transparent"
                  }`}
                >
                  <Compass className="w-3.5 h-3.5 text-[#C7AD7D]" aria-hidden="true" />
                  <span>Geographic Context</span>
                </button>
                <button
                  type="button"
                  aria-pressed={viewContext === "topology"}
                  onClick={() => setViewContext("topology")}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer min-h-[32px] ${
                    viewContext === "topology"
                      ? "bg-[#1B2833] text-[#F4F5F2] border border-[#65CFC0]/35"
                      : "text-[#A4B0B8] hover:text-[#F4F5F2] border border-transparent"
                  }`}
                >
                  <GitFork className="w-3.5 h-3.5 text-[#65CFC0]" aria-hidden="true" />
                  <span>Network Topology</span>
                </button>
              </div>

              {/* Smooth Camera View Presets */}
              <div
                role="group"
                aria-label="Camera presets"
                className="inline-flex items-center p-1 rounded-xl bg-[#111A23]/88 border border-white/10 backdrop-blur-xl"
              >
                <button
                  type="button"
                  aria-pressed={cameraPreset === "overview"}
                  onClick={() => applyCameraPreset("overview")}
                  className={`px-2.5 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer min-h-[32px] ${
                    cameraPreset === "overview"
                      ? "bg-[#1B2833] text-[#F4F5F2]"
                      : "text-[#A4B0B8] hover:text-[#F4F5F2]"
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
                      ? "bg-[#1B2833] text-[#F4F5F2]"
                      : "text-[#A4B0B8] hover:text-[#F4F5F2]"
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
                      ? "bg-[#1B2833] text-[#C7AD7D]"
                      : "text-[#A4B0B8] hover:text-[#F4F5F2]"
                  }`}
                >
                  View Outfall
                </button>
              </div>

              {/* Camera Reset, Fullscreen, Pause, Guided Tour */}
              <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-[#111A23]/88 border border-white/10 backdrop-blur-xl">
                <button
                  type="button"
                  onClick={handleResetCamera}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs text-[#F4F5F2]/90 hover:text-[#F4F5F2] hover:bg-[#1B2833] transition-colors cursor-pointer min-h-[32px]"
                >
                  <RotateCcw className="w-3.5 h-3.5 text-[#65CFC0]" aria-hidden="true" />
                  <span>Reset Camera</span>
                </button>

                <button
                  type="button"
                  onClick={handleToggleFullscreen}
                  aria-label={isFullscreen ? "Exit Fullscreen" : "Fullscreen"}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs text-[#F4F5F2]/90 hover:text-[#F4F5F2] hover:bg-[#1B2833] transition-colors cursor-pointer min-h-[32px]"
                >
                  {isFullscreen ? (
                    <Minimize2 className="w-3.5 h-3.5 text-[#C7AD7D]" aria-hidden="true" />
                  ) : (
                    <Expand className="w-3.5 h-3.5 text-[#C7AD7D]" aria-hidden="true" />
                  )}
                  <span className="hidden sm:inline">{isFullscreen ? "Exit Fullscreen" : "Fullscreen"}</span>
                </button>

                <button
                  type="button"
                  onClick={() => setUserPaused((p) => !p)}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium text-[#F4F5F2] bg-[#1B2833]/80 hover:bg-[#1B2833] transition-colors cursor-pointer min-h-[32px]"
                >
                  {userPaused ? (
                    <>
                      <Play className="w-3.5 h-3.5 text-[#65CFC0]" aria-hidden="true" />
                      <span>Play Animation</span>
                    </>
                  ) : (
                    <>
                      <Pause className="w-3.5 h-3.5 text-[#65CFC0]" aria-hidden="true" />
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
                      ? "bg-[#C7AD7D]/20 text-[#C7AD7D] border border-[#C7AD7D]/40"
                      : "text-[#C7AD7D] hover:bg-[#1B2833] border border-transparent"
                  }`}
                >
                  <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{storyActive ? "Exit Walkthrough" : "Guided Story"}</span>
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
              <div className="rounded-2xl bg-[#111A23]/84 border border-white/10 backdrop-blur-xl overflow-hidden flex flex-col max-h-full">
                <div className="px-4 py-2.5 border-b border-white/8 flex items-center justify-between gap-2 shrink-0">
                  <div className="flex items-center gap-2">
                    <SlidersHorizontal className="w-3.5 h-3.5 text-[#65CFC0]" aria-hidden="true" />
                    <h3 className="text-xs font-semibold tracking-wide text-[#F4F5F2]">
                      Scenario Controls
                    </h3>
                  </div>
                  <button
                    type="button"
                    aria-expanded={!controlsCollapsed}
                    onClick={() => setControlsCollapsed((c) => !c)}
                    className="inline-flex items-center gap-1 text-xs text-[#A4B0B8] hover:text-[#F4F5F2] px-2 py-1 rounded-md hover:bg-white/6 cursor-pointer min-h-[28px]"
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
                      <div className="rounded-xl bg-[#080D13]/75 border border-white/6 px-3 py-1.5 flex items-center justify-between">
                        <span className="text-[11px] text-[#A4B0B8]">Monitoring</span>
                        <span className="text-sm font-semibold font-mono text-[#F4F5F2] tabular-nums">
                          {monitoredNodes.length}
                        </span>
                      </div>
                      <div className="rounded-xl bg-[#080D13]/75 border border-white/6 px-3 py-1.5 flex items-center justify-between">
                        <span className="text-[11px] text-[#A4B0B8]">Supporting</span>
                        <span className="text-sm font-semibold font-mono text-[#C7AD7D] tabular-nums">
                          {supportingNodes.length}
                        </span>
                      </div>
                    </div>

                    {/* Operating Modes */}
                    <div className="space-y-1.5">
                      <span className="block text-[11px] font-medium text-[#A4B0B8]">
                        Operating Mode
                      </span>
                      <div className="grid grid-cols-1 gap-1.5" role="group" aria-label="Operating modes">
                        {(Object.keys(OPERATING_MODES) as OperatingMode[]).map((modeKey) => {
                          const cfg = OPERATING_MODES[modeKey];
                          const active = operatingMode === modeKey;
                          const dotColor =
                            modeKey === "unexpected"
                              ? "#E46F6B"
                              : modeKey === "forecast"
                                ? "#D59D53"
                                : "#65CFC0";
                          return (
                            <button
                              key={modeKey}
                              type="button"
                              aria-pressed={active}
                              data-testid={`mode-btn-${modeKey}`}
                              onClick={() => handleModeSwitch(modeKey)}
                              className={`text-left px-3 py-2 rounded-xl border transition-colors cursor-pointer min-h-[36px] ${
                                active
                                  ? "bg-[#1B2833] border-[#65CFC0]/40 text-[#F4F5F2]"
                                  : "bg-[#080D13]/45 border-white/6 text-[#A4B0B8] hover:text-[#F4F5F2] hover:border-white/14"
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
                                <span className="text-[11px] text-[#A4B0B8]">{cfg.shortTag}</span>
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    {/* Sliders */}
                    <div className="space-y-2.5 pt-2 border-t border-white/8">
                      <div>
                        <div className="flex items-center justify-between text-xs mb-1">
                          <label htmlFor="twin-rain-slider" className="text-[#A4B0B8]">
                            Scenario Rainfall
                          </label>
                          <span
                            data-testid="twin-rainfall-readout"
                            className="font-mono font-semibold text-[#65CFC0] tabular-nums"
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
                          onChange={(e) => setRainfallMmHr(Number(e.target.value))}
                          className="w-full accent-[#65CFC0] cursor-pointer"
                        />
                      </div>

                      <div>
                        <div className="flex items-center justify-between text-xs mb-1">
                          <label htmlFor="twin-dry-slider" className="text-[#A4B0B8]">
                            Antecedent Dry Days
                          </label>
                          <span
                            data-testid="twin-drydays-readout"
                            className="font-mono font-semibold text-[#C7AD7D] tabular-nums"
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
                          className="w-full accent-[#C7AD7D] cursor-pointer"
                        />
                      </div>
                    </div>

                    {/* Layer Toggles */}
                    <div className="grid grid-cols-2 gap-2 pt-2 border-t border-white/8">
                      <label
                        htmlFor="twin-flow-toggle"
                        className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg bg-[#080D13]/60 border border-white/6 text-xs text-[#F4F5F2] cursor-pointer"
                      >
                        <span className="inline-flex items-center gap-1.5">
                          <Waves className="w-3.5 h-3.5 text-[#65CFC0]" aria-hidden="true" />
                          <span>Flow</span>
                        </span>
                        <input
                          id="twin-flow-toggle"
                          type="checkbox"
                          role="switch"
                          aria-checked={flowEnabled}
                          checked={flowEnabled}
                          onChange={(e) => setFlowEnabled(e.target.checked)}
                          className="w-3.5 h-3.5 accent-[#65CFC0] cursor-pointer"
                        />
                      </label>

                      <label
                        htmlFor="twin-risk-toggle"
                        className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg bg-[#080D13]/60 border border-white/6 text-xs text-[#F4F5F2] cursor-pointer"
                      >
                        <span className="inline-flex items-center gap-1.5">
                          <Layers className="w-3.5 h-3.5 text-[#D59D53]" aria-hidden="true" />
                          <span>Risk</span>
                        </span>
                        <input
                          id="twin-risk-toggle"
                          type="checkbox"
                          role="switch"
                          aria-checked={riskLayerEnabled}
                          checked={riskLayerEnabled}
                          onChange={(e) => setRiskLayerEnabled(e.target.checked)}
                          className="w-3.5 h-3.5 accent-[#D59D53] cursor-pointer"
                        />
                      </label>
                    </div>

                    {/* Simulated Scenario Provenance */}
                    <div
                      data-testid="simulated-scenario-notice"
                      className={`rounded-xl px-3 py-2 text-[11px] leading-snug border ${
                        operatingMode === "unexpected"
                          ? "bg-[#E46F6B]/10 border-[#E46F6B]/30 text-[#F4F5F2]"
                          : "bg-[#080D13]/70 border-white/6 text-[#A4B0B8]"
                      }`}
                    >
                      <p className="font-medium text-[#F4F5F2] flex items-center gap-1.5">
                        {operatingMode === "unexpected" ? (
                          <ShieldAlert className="w-3.5 h-3.5 text-[#E46F6B] shrink-0" aria-hidden="true" />
                        ) : (
                          <Activity className="w-3.5 h-3.5 text-[#65CFC0] shrink-0" aria-hidden="true" />
                        )}
                        <span className="truncate">{scenarioStatusText}</span>
                      </p>
                      <p className="mt-1 text-[11px] opacity-90">{modeCfg.operationalDirective}</p>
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
                  className="pointer-events-auto w-full max-w-lg rounded-2xl bg-[#111A23]/92 border border-[#C7AD7D]/30 backdrop-blur-xl px-4 py-3 shadow-2xl space-y-2"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-medium text-[#C7AD7D]">
                      {currentStory.badge} ({currentStory.stepNumber} / {GUIDED_STORY_STEPS.length})
                    </span>
                    <button
                      type="button"
                      onClick={() => setStoryActive(false)}
                      aria-label="Close guided sequence"
                      className="text-xs text-[#A4B0B8] hover:text-[#F4F5F2] px-1.5 py-0.5 rounded hover:bg-white/8 cursor-pointer"
                    >
                      Close
                    </button>
                  </div>
                  <h4 className="text-sm font-semibold text-[#F4F5F2]">{currentStory.title}</h4>
                  <p className="text-xs text-[#A4B0B8] leading-relaxed">{currentStory.description}</p>
                  <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        disabled={storyIndex === 0}
                        onClick={() => applyGuidedStep(storyIndex - 1)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-white/12 text-xs text-[#F4F5F2] disabled:opacity-40 hover:bg-[#1B2833] cursor-pointer"
                      >
                        <ArrowLeft className="w-3 h-3" aria-hidden="true" /> Back
                      </button>
                      {storyIndex < GUIDED_STORY_STEPS.length - 1 ? (
                        <button
                          type="button"
                          onClick={() => applyGuidedStep(storyIndex + 1)}
                          className="inline-flex items-center gap-1 px-3 py-1 rounded-lg bg-[#65CFC0] text-[#080D13] text-xs font-semibold hover:bg-[#7ADBC9] cursor-pointer"
                        >
                          Next Step <ArrowRight className="w-3 h-3" aria-hidden="true" />
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setStoryActive(false)}
                          className="inline-flex items-center gap-1 px-3 py-1 rounded-lg bg-[#C7AD7D] text-[#080D13] text-xs font-semibold cursor-pointer"
                        >
                          Finish Walkthrough
                        </button>
                      )}
                    </div>
                    {currentStory.ctaHref && currentStory.ctaLabel && (
                      <Link
                        href={currentStory.ctaHref}
                        className="inline-flex items-center gap-1 px-3 py-1 rounded-lg bg-[#1B2833] border border-[#65CFC0]/40 text-xs font-medium text-[#65CFC0] hover:text-[#F4F5F2]"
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
                <div className="rounded-2xl bg-[#111A23]/92 border border-white/12 backdrop-blur-xl shadow-2xl overflow-hidden flex flex-col max-h-full">
                  <div className="px-4 py-3 border-b border-white/10 flex items-start justify-between gap-3 shrink-0">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-mono text-xs font-semibold text-[#65CFC0]">
                          {selectedNode.locationId}
                        </span>
                        <span
                          className="inline-flex items-center text-[11px] font-semibold px-2 py-0.5 rounded-full border capitalize"
                          style={{
                            color: getRiskPaletteColor(
                              selectedRisk.category,
                              selectedNode.isOutfall,
                              selectedNode.nodeType === "junction"
                            ),
                            borderColor: `${getRiskPaletteColor(
                              selectedRisk.category,
                              selectedNode.isOutfall,
                              selectedNode.nodeType === "junction"
                            )}50`,
                            backgroundColor: `${getRiskPaletteColor(
                              selectedRisk.category,
                              selectedNode.isOutfall,
                              selectedNode.nodeType === "junction"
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
                      <h3 className="text-base font-semibold text-[#F4F5F2] mt-1 leading-tight">
                        {selectedNode.name}
                      </h3>
                      <p className="text-xs text-[#A4B0B8] mt-0.5">
                        {selectedNode.subcatchmentTag}
                      </p>
                    </div>

                    <button
                      type="button"
                      onClick={() => handleSelectStation(null)}
                      aria-label="Close station details"
                      className="p-1.5 rounded-lg text-[#A4B0B8] hover:text-[#F4F5F2] hover:bg-[#1B2833] transition-colors cursor-pointer shrink-0 min-h-[32px] min-w-[32px] flex items-center justify-center"
                    >
                      <X className="w-4 h-4" aria-hidden="true" />
                    </button>
                  </div>

                  {/* Scrollable Middle */}
                  <div className="p-3 space-y-2.5 overflow-y-auto flex-1 min-h-0 text-xs">
                    {/* Explicit Recorded vs Forecast vs Simulated Provenance Bar */}
                    <div className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-xl bg-[#080D13]/75 border border-white/8 text-[11px]">
                      <span className="text-[#A4B0B8]">
                        Recorded Obs:{" "}
                        <strong className="text-[#F4F5F2] font-medium">
                          {selectedNode.latestInspectionAgo}
                        </strong>
                      </span>
                      <span className="text-[#C7AD7D] font-medium">
                        {operatingMode === "forecast"
                          ? "Simulated Forecast"
                          : operatingMode === "unexpected"
                            ? "Simulated Squall"
                            : "Simulated Baseline"}
                      </span>
                    </div>

                    {selectedNode.isMonitored ? (
                      <div className="rounded-xl bg-[#1B2833]/55 border border-white/10 px-3 py-2.5 space-y-1.5">
                        <div className="flex items-baseline justify-between gap-2">
                          <span className="text-[#A4B0B8] font-medium">
                            Illustrative Risk Score
                          </span>
                          <span
                            data-testid="inspector-risk-score"
                            className="text-xl font-semibold font-mono tabular-nums text-[#F4F5F2]"
                          >
                            {selectedRisk.totalScore.toFixed(1)}
                            <span className="text-xs text-[#A4B0B8] font-normal"> / 100</span>
                          </span>
                        </div>
                        <div className="h-1.5 rounded-full bg-[#080D13] overflow-hidden">
                          <div
                            className="h-full rounded-full transition-all duration-300"
                            style={{
                              width: `${Math.min(100, Math.max(4, selectedRisk.totalScore))}%`,
                              backgroundColor: getRiskPaletteColor(selectedRisk.category),
                            }}
                          />
                        </div>
                        <p className="text-[11px] text-[#A4B0B8]">
                          Weighted index under {scenarioStatusText}. Not a physical flood probability.
                        </p>
                      </div>
                    ) : (
                      <div className="rounded-xl bg-[#1B2833]/55 border border-[#C7AD7D]/25 p-3 space-y-1">
                        <p className="text-xs font-medium text-[#C7AD7D]">
                          {selectedNode.isOutfall ? "Receiving Water / Outfall Interface" : "Supporting Hydraulic Node"}
                        </p>
                        <p className="text-[#A4B0B8] leading-relaxed">
                          {selectedNode.inspectionSummary}
                        </p>
                        <p className="text-[11px] text-[#C7AD7D]/90 pt-1">
                          Illustrative hydrology visualization — not a measured physical discharge simulation.
                        </p>
                      </div>
                    )}

                    <div className="rounded-xl bg-[#080D13]/65 border border-white/8 px-3 py-2 space-y-1">
                      <div className="flex items-center justify-between text-[11px]">
                        <span className="text-[#A4B0B8]">Latest Inspection</span>
                        <span className="text-[#65CFC0] font-medium">
                          {selectedNode.latestInspectionStatus}
                        </span>
                      </div>
                      <p className="text-[11px] text-[#F4F5F2]/90 leading-relaxed">
                        {selectedNode.inspectionSummary}
                      </p>
                      <p className="text-[11px] text-[#A4B0B8] pt-1 border-t border-white/8">
                        Land Use: <span className="text-[#F4F5F2]">{selectedNode.landUseLabel}</span>
                      </p>
                    </div>

                    {selectedRisk.missingWarnings.length > 0 && (
                      <div className="rounded-xl bg-[#D59D53]/10 border border-[#D59D53]/30 px-3 py-2 text-[11px] text-[#F4F5F2]">
                        <p className="font-medium text-[#D59D53] flex items-center gap-1.5">
                          <AlertTriangle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                          Partial Observation Notice
                        </p>
                        <p className="text-[#A4B0B8] mt-0.5 leading-snug">
                          {selectedRisk.missingWarnings.join("; ")}. Available weights re-normalized proportionally.
                        </p>
                      </div>
                    )}

                    {selectedNode.isMonitored && (
                      <div className="space-y-1.5">
                        <div className="flex items-center justify-between text-[11px] text-[#A4B0B8]">
                          <span className="font-medium text-[#F4F5F2]">Factor Breakdown</span>
                          <span>Points contribution</span>
                        </div>
                        <div className="space-y-1.5">
                          {selectedRisk.factors.map((f) => (
                            <div key={f.key} className="space-y-0.5">
                              <div className="flex items-center justify-between text-[11px]">
                                <span className="text-[#F4F5F2]">{f.label}</span>
                                <span className="font-mono tabular-nums text-[#A4B0B8]">
                                  {f.status === "missing"
                                    ? "Missing"
                                    : `${f.contributionPoints?.toFixed(1)} pts`}
                                </span>
                              </div>
                              <div className="h-1 rounded-full bg-[#080D13] overflow-hidden">
                                <div
                                  className="h-full rounded-full"
                                  style={{
                                    width:
                                      f.status === "missing"
                                        ? "0%"
                                        : `${Math.min(100, (f.normalizedValue ?? 0) * 100)}%`,
                                    backgroundColor: "#65CFC0",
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
                          ? "bg-[#E46F6B]/10 border-[#E46F6B]/30 text-[#F4F5F2]"
                          : "bg-[#080D13]/75 border-white/10 text-[#A4B0B8]"
                      }`}
                    >
                      <span
                        className={`block font-semibold mb-0.5 ${
                          selectedRisk.safetyLockout ? "text-[#E46F6B]" : "text-[#C7AD7D]"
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
                      href="/digital-twin"
                      className="w-full min-h-[38px] px-3.5 py-2 rounded-xl bg-[#65CFC0] hover:bg-[#7ADBC9] text-[#080D13] text-xs font-semibold transition-colors inline-flex items-center justify-center gap-2"
                    >
                      <span>Open Station in Digital Twin</span>
                      <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                    </Link>

                    <button
                      type="button"
                      onClick={() => openDetailsDialog(selectedNode.id)}
                      className="w-full min-h-[34px] px-3.5 py-1.5 rounded-xl border border-white/12 bg-[#111A23] hover:bg-[#1B2833] text-xs font-medium text-[#F4F5F2] transition-colors cursor-pointer inline-flex items-center justify-center gap-2"
                    >
                      <MapPin className="w-3.5 h-3.5 text-[#C7AD7D]" aria-hidden="true" />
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
              className="flex flex-wrap items-center gap-1 p-1 rounded-2xl bg-[#111A23]/88 border border-white/10 backdrop-blur-xl"
            >
              {monitoredNodes.map((node) => {
                const r = nodeRisks.get(node.id);
                const active = selectedId === node.id;
                const dotHex = riskLayerEnabled && r ? getRiskPaletteColor(r.category) : "#65CFC0";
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
                        ? "bg-[#1B2833] text-[#F4F5F2] border border-[#65CFC0]/45"
                        : "text-[#A4B0B8] hover:text-[#F4F5F2] hover:bg-white/6 border border-transparent"
                    }`}
                  >
                    <span
                      className="w-2 h-2 rounded-full shrink-0"
                      style={{ backgroundColor: dotHex }}
                      aria-hidden="true"
                    />
                    <span className="font-mono text-xs">{shortCode}</span>
                    {r && (
                      <span className="font-mono text-xs tabular-nums text-[#F4F5F2]/90">
                        {r.totalScore.toFixed(0)}
                      </span>
                    )}
                  </button>
                );
              })}

              <span className="h-4 w-px bg-white/12 mx-0.5 hidden sm:inline-block" aria-hidden="true" />

              {supportingNodes.map((node) => {
                const active = selectedId === node.id;
                const dotHex = node.isOutfall ? "#C7AD7D" : "#65CFC0";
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
                        ? "bg-[#1B2833] text-[#F4F5F2] border border-[#C7AD7D]/45"
                        : "text-[#A4B0B8] hover:text-[#F4F5F2] hover:bg-white/6 border border-transparent"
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
            <div className="flex flex-wrap items-center gap-x-3.5 gap-y-1.5 px-3.5 py-2 rounded-2xl bg-[#111A23]/88 border border-white/10 backdrop-blur-xl text-xs text-[#A4B0B8]">
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-[#65CFC0]" aria-hidden="true" /> Low
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-[#D59D53]" aria-hidden="true" /> Moderate
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-[#D97838]" aria-hidden="true" /> High
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-[#E46F6B]" aria-hidden="true" /> Critical
              </span>
              <span className="text-white/20 hidden sm:inline">|</span>
              <span className="text-[#F4F5F2] inline-flex items-center gap-1.5 font-medium">
                <Eye className="w-3.5 h-3.5 text-[#65CFC0]" aria-hidden="true" />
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
            if (e.target === detailDialogRef.current) detailDialogRef.current.close();
          }}
          className="rounded-2xl border border-white/15 bg-[#111A23] text-[#F4F5F2] shadow-2xl max-w-xl w-[92vw] p-0"
        >
          {detailNode && detailRisk && (
            <div className="p-6 space-y-5">
              <div className="flex items-start justify-between gap-4 border-b border-white/10 pb-4">
                <div>
                  <span className="font-mono text-xs text-[#65CFC0]">{detailNode.locationId}</span>
                  <h2 id="station-detail-dialog-title" className="text-xl font-semibold text-[#F4F5F2] mt-1">
                    {detailNode.name}
                  </h2>
                  <p className="text-xs text-[#A4B0B8] mt-0.5">
                    {detailNode.subcatchmentTag} · {detailNode.drainageTypeLabel}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => detailDialogRef.current?.close()}
                  aria-label="Close station details dialog"
                  className="p-2 rounded-lg text-[#A4B0B8] hover:text-[#F4F5F2] hover:bg-[#1B2833] cursor-pointer"
                >
                  <X className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                <div className="rounded-xl bg-[#080D13] border border-white/10 p-3">
                  <span className="block text-[11px] text-[#A4B0B8]">Channel Profile</span>
                  <span className="font-mono text-sm font-semibold text-[#F4F5F2] mt-1 block">
                    {detailNode.drainageWidthM.toFixed(1)}m × {detailNode.drainageDepthM.toFixed(1)}m
                  </span>
                </div>
                <div className="rounded-xl bg-[#080D13] border border-white/10 p-3">
                  <span className="block text-[11px] text-[#A4B0B8]">Catchment Area</span>
                  <span className="font-mono text-sm font-semibold text-[#F4F5F2] mt-1 block">
                    {detailNode.catchmentAreaKm2.toFixed(2)} km²
                  </span>
                </div>
                <div className="rounded-xl bg-[#080D13] border border-white/10 p-3">
                  <span className="block text-[11px] text-[#A4B0B8]">Crew Travel</span>
                  <span className="font-mono text-sm font-semibold text-[#F4F5F2] mt-1 block">
                    {detailNode.travelTimeMin > 0 ? `${detailNode.travelTimeMin} min` : "Coastal outlet"}
                  </span>
                </div>
                <div className="rounded-xl bg-[#080D13] border border-white/10 p-3">
                  <span className="block text-[11px] text-[#A4B0B8]">Recorded Plastic</span>
                  <span className="font-mono text-sm font-semibold text-[#C7AD7D] mt-1 block">
                    {detailNode.latestWeightKg !== null ? `${detailNode.latestWeightKg.toFixed(1)} kg` : "Unmeasured"}
                  </span>
                </div>
              </div>

              {detailNode.isMonitored && (
                <div className="space-y-2">
                  <h3 className="text-xs font-semibold text-[#A4B0B8]">
                    Transparent Weighted Scoring Audit ({scenarioStatusText})
                  </h3>
                  <div className="rounded-xl border border-white/10 overflow-hidden">
                    <table className="w-full text-xs text-left">
                      <thead className="bg-[#080D13] text-[#A4B0B8]">
                        <tr>
                          <th scope="col" className="px-3 py-2">Factor</th>
                          <th scope="col" className="px-3 py-2">Input Reading</th>
                          <th scope="col" className="px-3 py-2 text-right">Contribution</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-white/8">
                        {detailRisk.factors.map((f) => (
                          <tr key={f.key}>
                            <td className="px-3 py-2 font-medium text-[#F4F5F2]">{f.label}</td>
                            <td className="px-3 py-2 text-[#A4B0B8]">{f.detail}</td>
                            <td className="px-3 py-2 text-right font-mono tabular-nums text-[#65CFC0]">
                              {f.contributionPoints !== null ? `${f.contributionPoints.toFixed(1)} pts` : "Re-weighted"}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-white/10">
                <span className="text-xs text-[#A4B0B8]">
                  Conceptual network · Simulated illustrative scenario
                </span>
                <div className="flex items-center gap-2">
                  <Link
                    href="/daily-monitoring"
                    onClick={() => detailDialogRef.current?.close()}
                    className="px-3.5 py-2 rounded-xl border border-white/15 text-xs font-medium text-[#F4F5F2] hover:bg-[#1B2833]"
                  >
                    Open Field Logs
                  </Link>
                  <Link
                    href="/digital-twin"
                    onClick={() => detailDialogRef.current?.close()}
                    className="px-4 py-2 rounded-xl bg-[#65CFC0] text-[#080D13] text-xs font-semibold hover:bg-[#7ADBC9]"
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
