"use client";
import React, { Component, useEffect, useRef, useState } from "react";
import { Canvas } from "@react-three/fiber";
import * as THREE from "three";
import { Pause, Play, RotateCcw, Waves, Building2 } from "lucide-react";
import { useUIPreferences } from "@/lib/ui-preferences";
import { CoastalDistrict, DistrictCamera } from "./flagship/CoastalDistrict";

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
export default function CoastalCatchmentScene() {
  const { preferences, systemReduced } = useUIPreferences();
  const ref = useRef<HTMLDivElement>(null);
  const [active, setActive] = useState(true),
    [paused, setPaused] = useState(false),
    [reset, setReset] = useState(0),
    [view, setView] = useState<"overview" | "outfall">("overview");
  const [supported] = useState(() => {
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
  const reduced = preferences.reduceMotion || systemReduced,
    stopped = paused || reduced || !active;
  return (
    <div
      className="hero-scene flagship-hero-scene"
      ref={ref}
      aria-label="Interactive conceptual coastal district. Drag to orbit; scroll to zoom. Not surveyed infrastructure."
    >
      <SceneBoundary>
        {supported ? (
          <Canvas
            shadows="soft"
            dpr={[1, 1.5]}
            frameloop={stopped ? "demand" : "always"}
            camera={{ position: [80, 49, 110], fov: 43, near: 0.25, far: 700 }}
            gl={{
              antialias: true,
              alpha: false,
              powerPreference: "high-performance",
              toneMapping: THREE.ACESFilmicToneMapping,
              toneMappingExposure: 1.05,
            }}
          >
            <CoastalDistrict paused={stopped} rainfall={20} />
            <DistrictCamera hero paused={stopped} preset={view} reset={reset} />
          </Canvas>
        ) : (
          <div className="scene-fallback">
            Interactive 3D is unavailable in this browser. Platform features
            remain accessible.
          </div>
        )}
      </SceneBoundary>
      {supported && (
        <div className="scene-toolbar flagship-scene-toolbar">
          <button
            aria-label="View coastal district"
            aria-pressed={view === "overview"}
            onClick={() => setView("overview")}
          >
            <Building2 size={16} />
            <span>District</span>
          </button>
          <button
            aria-label="View coastal outfall"
            aria-pressed={view === "outfall"}
            onClick={() => setView("outfall")}
          >
            <Waves size={16} />
            <span>Outfall</span>
          </button>
          <button
            disabled={reduced}
            aria-label={paused ? "Play coastal scene" : "Pause coastal scene"}
            onClick={() => setPaused((p) => !p)}
          >
            {paused ? <Play size={16} /> : <Pause size={16} />}
          </button>
          <button
            aria-label="Reset coastal camera"
            onClick={() => {
              setView("overview");
              setReset((n) => n + 1);
            }}
          >
            <RotateCcw size={16} />
          </button>
        </div>
      )}
    </div>
  );
}
