"use client";
import Image from "next/image";
import React, { useEffect, useMemo, useRef, useState } from "react";
import { Canvas } from "@react-three/fiber";
import * as THREE from "three";
import { ArrowDown, Layers, Pause, Play, Sparkles, Droplets, Waves, CircleDot, CloudRain, ShieldCheck, CheckCircle2 } from "lucide-react";
import { useUIPreferences, useRenderingProfile } from "@/lib/ui-preferences";
import {
  CATCHMENT_NODES,
  calculateCatchmentRisk,
  type CameraPreset,
} from "@/lib/catchment-twin-data";
import {
  CoastalDistrict,
  DistrictCamera,
  type DistrictLayer,
} from "@/components/three/flagship/CoastalDistrict";
import {
  PravahaFlowSculpture,
  SculptureCamera,
} from "@/components/three/flagship/PravahaFlowSculpture";

interface NarrativeStage {
  id: string;
  numeral: string;
  title: string;
  subtitle: string;
  body: string;
  scene: "sculpture" | "district";
  layer: DistrictLayer;
  preset: CameraPreset;
  selected: string | null;
  rainfall: number;
  markers: boolean;
  flow: boolean;
}

const NARRATIVE_STAGES: NarrativeStage[] = [
  {
    id: "origin-of-flow",
    numeral: "01",
    title: "The Origin of Flow",
    subtitle: "Hydrological convergence in optical form",
    body: "Every coastal stormwater surge begins upstream. PRAVAHA maps dispersed rainfall and urban surface debris as one continuous, trackable current.",
    scene: "sculpture",
    layer: "environment",
    preset: "overview",
    selected: null,
    rainfall: 14,
    markers: false,
    flow: true,
  },
  {
    id: "environmental-challenge",
    numeral: "02",
    title: "The Environmental Challenge",
    subtitle: "Conceptual coastal urban catchment",
    body: "Impervious coastal streets, commercial corridors, and open channels accelerate runoff toward tidal seawalls—turning routine rain into a debris transport vector.",
    scene: "district",
    layer: "environment",
    preset: "overview",
    selected: null,
    rainfall: 6,
    markers: false,
    flow: false,
  },
  {
    id: "plastic-accumulation",
    numeral: "03",
    title: "Plastic Accumulation",
    subtitle: "Dry-weather buildup at vulnerable inlets",
    body: "During antecedent dry intervals, single-use films and bottles settle inside market nalas and open curb channels such as MUM-DR-004 before rain arrives.",
    scene: "district",
    layer: "environment",
    preset: "station",
    selected: "loc-004",
    rainfall: 0,
    markers: true,
    flow: false,
  },
  {
    id: "rainfall-and-runoff",
    numeral: "04",
    title: "Rainfall and Runoff",
    subtitle: "Conceptual subsurface & trunk connectivity",
    body: "The first flush mobilizes accumulated plastic along tributary collectors and confluence chambers toward pre-outfall screens and coastal bays.",
    scene: "district",
    layer: "infrastructure",
    preset: "flow",
    selected: "junc-001",
    rainfall: 28,
    markers: true,
    flow: true,
  },
  {
    id: "intelligence-and-prevention",
    numeral: "05",
    title: "Intelligence and Prevention",
    subtitle: "Weighted heuristics & RainClock windows",
    body: "Transparent 30/20/20/15/15 scoring ranks location exposure while RainClock calculates which accessible drains field crews can safely clear before storm onset.",
    scene: "district",
    layer: "risk",
    preset: "overview",
    selected: null,
    rainfall: 24,
    markers: true,
    flow: true,
  },
  {
    id: "verified-recovery",
    numeral: "06",
    title: "Verified Recovery",
    subtitle: "Safety holds & accountable handoff",
    body: "When rainfall breaches safety thresholds, active-drain work halts. Post-rain inspections, physical scale weights, and partner receipts prove recovered mass.",
    scene: "district",
    layer: "environment",
    preset: "outfall",
    selected: "outfall-001",
    rainfall: 32,
    markers: true,
    flow: true,
  },
];

export function ScrollNarrative() {
  const { preferences, systemReduced } = useUIPreferences();
  const rendering = useRenderingProfile();
  const sectionRef = useRef<HTMLElement>(null);
  const stepRefs = useRef<Array<HTMLElement | null>>([]);
  const [liveSculpture, setLiveSculpture] = useState(false);
  const [activeStage, setActiveStage] = useState(0);
  const [inView, setInView] = useState(false);
  const [paused, setPaused] = useState(false);
  const [webglOk] = useState(() => {
    if (typeof document === "undefined") return true;
    try {
      return !!document.createElement("canvas").getContext("webgl2");
    } catch {
      return false;
    }
  });

  const reduced = preferences.reduceMotion || systemReduced;
  const stage = NARRATIVE_STAGES[activeStage];

  const nodeRisks = useMemo(() => {
    const map = new Map<string, ReturnType<typeof calculateCatchmentRisk>>();
    const mode = stage.rainfall >= 30 ? "unexpected" : stage.rainfall >= 18 ? "forecast" : "normal";
    CATCHMENT_NODES.forEach((n) => {
      map.set(n.id, calculateCatchmentRisk(n, stage.rainfall, 12, mode));
    });
    return map;
  }, [stage.rainfall]);

  useEffect(() => {
    const el = sectionRef.current;
    if (!el) return;
    const visObs = new IntersectionObserver(
      ([entry]) => setInView(entry.isIntersecting),
      { rootMargin: "240px 0px" },
    );
    visObs.observe(el);

    return () => {
      visObs.disconnect();
    };
  }, []);

  const stopped = paused || reduced || !inView;

  return (
    <section
      id="narrative"
      ref={sectionRef}
      aria-labelledby="narrative-heading"
      className="flagship-section border-t border-white/8"
    >
      <div className="flex flex-wrap items-end justify-between gap-6 mb-10">
        <div className="max-w-2xl space-y-3">
          <p className="eyebrow inline-flex items-center gap-2">
            <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
            Interactive Environmental Sequence
          </p>
          <h2
            id="narrative-heading"
            className="font-medium text-ink-primary"
            style={{ fontSize: "clamp(2rem, 3.4vw, 3.25rem)" }}
          >
            Six stages from rainfall origin<br />
            <span className="font-editorial italic font-normal text-ocean-crystal">
              to verified coast.
            </span>
          </h2>
          <p className="text-sm text-ink-secondary leading-relaxed">
            Explore the complete coastal story — from rainfall and terrain flow to plastic accumulation and verified recovery — through PRAVAHA’s interactive environmental sequence.
          </p>
        </div>

        <a
          href="#challenge"
          className="btn-secondary text-xs min-h-[40px] px-4 py-2"
        >
          <span>Skip narrative</span>
          <ArrowDown className="w-3.5 h-3.5" aria-hidden="true" />
        </a>
      </div>

      {/* Interactive stage selector pills */}
      <div
        className="flex flex-wrap gap-2 mb-8"
        role="tablist"
        aria-label="Environmental sequence stages"
      >
        {NARRATIVE_STAGES.map((s, idx) => {
          const isCurrent = activeStage === idx;
          return (
            <button
              key={s.id}
              type="button"
              role="tab"
              aria-selected={isCurrent}
              onClick={() => {setActiveStage(idx); setLiveSculpture(false); stepRefs.current[idx]?.scrollIntoView({block:"nearest",behavior: reduced ? "instant" : "smooth"});}}
              className={`px-3.5 py-2 rounded-xl text-xs font-mono border transition-colors ${
                isCurrent
                  ? "bg-titanium-blue text-glacial-platinum border-ocean-crystal/50"
                  : "bg-midnight-navy/70 text-ink-secondary border-white/10 hover:text-ink-primary"
              }`}
            >
              <span className="text-ocean-crystal mr-1.5">{s.numeral}</span>
              {s.title}
            </button>
          );
        })}
      </div>

      <div className="grid lg:grid-cols-12 gap-8 items-start">
        {/* Left narrative progression */}
        <div className="narrative-stage-list lg:col-span-5 space-y-4">
          {NARRATIVE_STAGES.map((s, idx) => {
            const isCurrent = activeStage === idx;
            return (
              <article
                key={s.id}
                ref={(el) => {
                  stepRefs.current[idx] = el;
                }}
                role="button"
                tabIndex={0}
                aria-pressed={isCurrent}
                onKeyDown={(e) => {if(e.key === "Enter" || e.key === " "){e.preventDefault();setActiveStage(idx);setLiveSculpture(false);}}}
                data-stage-index={idx}
                onClick={() => {setActiveStage(idx); setLiveSculpture(false); stepRefs.current[idx]?.scrollIntoView({block:"nearest",behavior: reduced ? "instant" : "smooth"});}}
                className={`p-5 rounded-2xl border transition-all cursor-pointer ${
                  isCurrent
                    ? "glass-panel-elevated border-ocean-crystal/40"
                    : "bg-midnight-navy/55 border-white/8 opacity-75 hover:opacity-100"
                }`}
              >
                <span className="narrative-stage-icon">{React.createElement([Droplets,Waves,CircleDot,CloudRain,ShieldCheck,CheckCircle2][idx],{size:30,"aria-hidden":true})}</span>
                <div className="flex items-center justify-between gap-2 mb-2">
                  <span className="font-mono text-xs tracking-wider text-ocean-crystal">
                    STAGE {s.numeral}
                  </span>
                  <span className="text-[11px] font-mono text-ink-muted">
                    {s.scene === "sculpture"
                      ? "Flow Sculpture"
                      : `${s.layer} · ${s.rainfall} mm/hr`}
                  </span>
                </div>
                <h3 className="text-lg font-semibold text-ink-primary">{s.title}</h3>
                <p className="narrative-stage-body text-sm text-ink-secondary">{s.subtitle}. {s.body}</p>
              </article>
            );
          })}
        </div>

        {/* Right sticky live 3D visual stage */}
        <div className="lg:col-span-7 lg:sticky lg:top-24">
          <div className="liquid-glass overflow-hidden rounded-2xl border border-white/12">
            <div className="px-4 py-3 border-b border-white/10 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2 text-xs">
                <Layers className="w-4 h-4 text-ocean-crystal" aria-hidden="true" />
                <span className="font-mono text-glacial-platinum">
                  Stage {stage.numeral}: {stage.title}
                </span>
              </div>
              <div className="flex items-center gap-2">
                <span className="text-[11px] font-mono text-ink-muted hidden sm:inline">
                  Conceptual 3D visualization
                </span>
                <button
                  type="button"
                  disabled={reduced}
                  onClick={() => setPaused((p) => !p)}
                  aria-label={paused ? "Resume stage motion" : "Pause stage motion"}
                  className="px-2.5 py-1.5 rounded-lg bg-atlantic-black/70 border border-white/10 text-xs text-ink-secondary hover:text-ink-primary inline-flex items-center gap-1.5"
                >
                  {paused ? <Play className="w-3.5 h-3.5" /> : <Pause className="w-3.5 h-3.5" />}
                  <span>{paused ? "Play" : "Pause"}</span>
                </button>
              </div>
            </div>

            <div className="relative h-[360px] sm:h-[440px] lg:h-[520px] bg-atlantic-black">
              {stage.scene === "sculpture" && !liveSculpture ? <div className="narrative-sculpture-art"><Image src="/assets/reference/flow-sculpture.webp" alt="Optical Flow Sculpture" fill sizes="(max-width: 1023px) 100vw, 52vw" /><button className="artwork-live-button" onClick={() => setLiveSculpture(true)}>Explore in live 3D</button></div> : webglOk && inView ? (
                <Canvas
                  shadows={rendering.shadows}
                  dpr={rendering.dpr}
                  frameloop={stopped ? "demand" : "always"}
                  camera={{ position: [12.4, 6.2, 15.8], fov: 42, near: 0.25, far: 700 }}
                  gl={{
                    antialias: true,
                    alpha: true,
                    powerPreference: "high-performance",
                    toneMapping: THREE.ACESFilmicToneMapping,
                    toneMappingExposure: 1.06,
                  }}
                >
                  {stage.scene === "sculpture" ? (
                    <>
                      <PravahaFlowSculpture paused={stopped} rainfall={stage.rainfall} />
                      <SculptureCamera paused={stopped} reset={activeStage} />
                    </>
                  ) : (
                    <>
                      <CoastalDistrict
                        paused={stopped}
                        rainfall={stage.rainfall}
                        layer={stage.layer}
                        selected={stage.selected}
                        risks={nodeRisks}
                        markers={stage.markers}
                        flowEnabled={stage.flow}
                      />
                      <DistrictCamera
                        paused={stopped}
                        preset={stage.preset}
                        selected={stage.selected}
                        reset={activeStage}
                      />
                    </>
                  )}
                </Canvas>
              ) : (
                <div className="w-full h-full flex flex-col items-center justify-center p-8 text-center">
                  <Sparkles className="w-8 h-8 text-ocean-crystal mb-3" aria-hidden="true" />
                  <p className="text-sm font-medium text-ink-primary">
                    {webglOk
                      ? "Scroll to initialize interactive 3D narrative stage."
                      : "WebGL 3D is unavailable in this browser; all narrative stages remain readable on the left."}
                  </p>
                </div>
              )}

              <div className="pointer-events-none absolute bottom-3 left-3 right-3 flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono text-ink-secondary">
                <span className="px-2.5 py-1 rounded-lg bg-atlantic-black/80 border border-white/10 backdrop-blur-md">
                  {stage.scene === "sculpture"
                    ? (liveSculpture ? "Optical Flow Sculpture · Drag to orbit" : "Optical Flow Sculpture")
                    : `Conceptual District · ${stage.layer} view`}
                </span>
                <span className="px-2.5 py-1 rounded-lg bg-atlantic-black/80 border border-white/10 backdrop-blur-md text-ocean-crystal">
                  Not a physical hydraulic simulation
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
