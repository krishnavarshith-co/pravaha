"use client";
import Image from "next/image";
import React, { Component, useEffect, useRef, useState } from "react";
import { Canvas } from "@react-three/fiber";
import * as THREE from "three";
import {
  Building2,
  Expand,
  Minimize2,
  Droplets,
  Pause,
  Play,
  RotateCcw,
  Waves,
} from "lucide-react";
import { useUIPreferences, useRenderingProfile } from "@/lib/ui-preferences";
import { CoastalDistrict, DistrictCamera } from "./flagship/CoastalDistrict";
import { LowPowerFrameDriver } from "./CatchmentSceneObjects";
import {
  PravahaFlowSculpture,
  SculptureCamera,
} from "./flagship/PravahaFlowSculpture";

class SceneBoundary extends Component<
  { children: React.ReactNode },
  { failed: boolean }
> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    return this.state.failed ? (
      <div className="scene-fallback">
        Interactive 3D is unavailable in this browser. Platform features remain
        accessible.
      </div>
    ) : (
      this.props.children
    );
  }
}

export type HeroViewpoint = "sculpture" | "district" | "outfall";

export default function CoastalCatchmentScene({
  onViewChange,
}: {
  onViewChange?: (view: HeroViewpoint) => void;
}) {
  const { preferences, systemReduced } = useUIPreferences();
  const rendering = useRenderingProfile();
  const ref = useRef<HTMLDivElement>(null);
  const [live, setLive] = useState(false);
  const [fullscreen, setFullscreen] = useState(false);
  const [active, setActive] = useState(true);
  const [paused, setPaused] = useState(false);
  const [reset, setReset] = useState(0);
  const [view, setView] = useState<HeroViewpoint>("sculpture");
  const [supported] = useState(() => {
    if (typeof document === "undefined") return true;
    try {
      return !!document.createElement("canvas").getContext("webgl2");
    } catch {
      return false;
    }
  });

  useEffect(() => {
    let visible = true;
    const sync = () => setActive(visible && !document.hidden);
    const observer = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      sync();
    });
    if (ref.current) observer.observe(ref.current);
    document.addEventListener("visibilitychange", sync);
    return () => {
      observer.disconnect();
      document.removeEventListener("visibilitychange", sync);
    };
  }, []);

  useEffect(() => {
    const sync = () => setFullscreen(document.fullscreenElement === ref.current);
    document.addEventListener("fullscreenchange", sync);
    return () => document.removeEventListener("fullscreenchange", sync);
  }, []);
  const toggleFullscreen = async () => {
    if (document.fullscreenElement) await document.exitFullscreen();
    else if (ref.current?.requestFullscreen) await ref.current.requestFullscreen();
  };

  const selectView = (next: HeroViewpoint) => {
    setView(next);
    setLive(next !== "sculpture");
    onViewChange?.(next);
  };

  const reduced = preferences.reduceMotion || systemReduced;
  const stopped = paused || reduced || !active;

  return (
    <div
      className="hero-scene flagship-hero-scene"
      ref={ref}
      aria-label="Interactive 3D PRAVAHA water-flow sculpture and conceptual coastal environment. Drag to orbit; scroll to zoom."
    >
      {!live && <div className={`sculpture-artwork ${stopped ? "is-paused" : ""}`}><Image src="/assets/reference/flow-sculpture.webp" alt="Optical glass water sculpture with suspended droplets" fill sizes="(max-width: 767px) 100vw, 58vw" priority draggable={false} /><button type="button" className="artwork-live-button" onClick={() => setLive(true)}>Explore in live 3D</button></div>}
      <SceneBoundary>
        {supported && live ? (
          <Canvas
            shadows={rendering.shadows}
            dpr={rendering.dpr}
            frameloop={stopped || rendering.lowPower ? "demand" : "always"}
            camera={{ position: [12.4, 6.2, 15.8], fov: 42, near: 0.25, far: 700 }}
            gl={{
              antialias: true,
              alpha: true,
              powerPreference: "high-performance",
              toneMapping: THREE.ACESFilmicToneMapping,
              toneMappingExposure: 1.08,
            }}
          >
            {view === "sculpture" ? (
              <>
                <LowPowerFrameDriver active={Boolean(rendering.lowPower && !stopped)} />
                <PravahaFlowSculpture paused={stopped} rainfall={20} />
                <SculptureCamera paused={stopped} reset={reset} />
              </>
            ) : (
              <>
                <LowPowerFrameDriver active={Boolean(rendering.lowPower && !stopped)} />
                <CoastalDistrict paused={stopped} rainfall={20} lowPower={rendering.lowPower} />
                <DistrictCamera
                  hero
                  paused={stopped}
                  preset={view === "outfall" ? "outfall" : "overview"}
                  reset={reset}
                />
              </>
            )}
          </Canvas>
        ) : (
          live ? <div className="scene-fallback">Interactive 3D is unavailable in this browser. <button onClick={() => setLive(false)}>Return to sculpture artwork</button></div> : null
        )}
      </SceneBoundary>

      {supported && (
        <div
          className="scene-toolbar flagship-scene-toolbar"
          role="group"
          aria-label="Hero 3D scene viewpoints and controls"
        >
          <button
            type="button"
            aria-label="View flow sculpture"
            aria-pressed={view === "sculpture"}
            onClick={() => selectView("sculpture")}
          >
            <Droplets size={15} aria-hidden="true" />
            <span>Sculpture</span>
          </button>
          <button
            type="button"
            aria-label="View coastal district"
            aria-pressed={view === "district"}
            onClick={() => selectView("district")}
          >
            <Building2 size={15} aria-hidden="true" />
            <span>District</span>
          </button>
          <button
            type="button"
            aria-label="View coastal outfall"
            aria-pressed={view === "outfall"}
            onClick={() => selectView("outfall")}
          >
            <Waves size={15} aria-hidden="true" />
            <span>Outfall</span>
          </button>
          <button
            type="button"
            disabled={reduced}
            aria-label={paused ? "Play coastal scene" : "Pause coastal scene"}
            onClick={() => setPaused((p) => !p)}
          >
            {paused ? <Play size={15} /> : <Pause size={15} />}
          </button>
          <button type="button" aria-label={fullscreen ? "Exit sculpture fullscreen" : "Fullscreen sculpture"} onClick={() => void toggleFullscreen()}>{fullscreen ? <Minimize2 size={15}/> : <Expand size={15}/>}</button>
          <button
            type="button"
            aria-label="Reset coastal camera"
            onClick={() => {
              setReset((n) => n + 1);
            }}
          >
            <RotateCcw size={15} />
          </button>
        </div>
      )}
    </div>
  );
}
