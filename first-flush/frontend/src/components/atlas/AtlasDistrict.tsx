"use client";
import React, { Suspense, useEffect, useMemo, useState } from "react";
import { Canvas } from "@react-three/fiber";
import * as THREE from "three";
import {
  CoastalDistrict,
  DistrictCamera,
} from "@/components/three/flagship/CoastalDistrict";
import { LowPowerFrameDriver } from "@/components/three/CatchmentSceneObjects";
import { useRenderingProfile, useUIPreferences } from "@/lib/ui-preferences";
import { getWebGLCapability } from "@/lib/webgl-capability";
import type {
  ComputedStationRisk,
  CameraPreset,
  RiskCategory,
} from "@/lib/catchment-twin-data";
import type { RiskAssessment } from "@/lib/types";
import type { CameraCommand } from "./atlas-model";

class SceneBoundary extends React.Component<
  { children: React.ReactNode },
  { failed: boolean }
> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    return this.state.failed ? (
      <div className="atlas-empty" role="status">
        WebGL 3D rendering is unavailable in this browser context. Geographic
        Context and Network Topology remain available.
      </div>
    ) : (
      this.props.children
    );
  }
}
export default function AtlasDistrict({
  risks,
  selectedId,
  onSelect,
  rainfall,
  flow,
  paused,
  active,
  showRisk,
  network,
  command,
  onManual,
  labels,
}: {
  risks: Map<string, RiskAssessment>;
  selectedId?: string;
  onSelect: (id: string) => void;
  rainfall: number;
  flow: boolean;
  paused: boolean;
  active: boolean;
  showRisk: boolean;
  network: boolean;
  labels: boolean;
  command: CameraCommand;
  onManual: () => void;
}) {
  const rendering = useRenderingProfile();
  const { preferences, systemReduced } = useUIPreferences();
  const [webglSupported] = useState<boolean>(() => getWebGLCapability().supported);
  const [visible, setVisible] = useState(true);
  useEffect(() => {
    const fn = () => setVisible(!document.hidden);
    document.addEventListener("visibilitychange", fn);
    return () => document.removeEventListener("visibilitychange", fn);
  }, []);
  const stopped =
    paused || !active || !visible || systemReduced || preferences.reduceMotion;
  const riskMap = useMemo(
    () =>
      new Map(
        [...risks]
          .filter(([, r]) => r.total_risk_score != null)
          .map(([id, r]) => [
            id,
            {
              totalScore: r.total_risk_score!,
              category: r.risk_category as RiskCategory,
              factors: [],
              missingWarnings: r.missing_data_warnings,
              primaryDrivers: [],
              recommendedAction: "",
              safetyLockout: false,
            } satisfies ComputedStationRisk,
          ]),
      ),
    [risks],
  );
  const preset: CameraPreset =
    command.action === "outfall" || command.action === "trace_debris"
      ? "outfall"
      : command.action === "selected" || command.action === "junction"
        ? "station"
        : "overview";
  const focus = command.action === "junction" ? "junc-001" : selectedId;
  if (!webglSupported) {
    return (
      <div className="atlas-empty" role="status">
        WebGL 3D rendering is unavailable in this browser context. Geographic
        Context and Network Topology remain available.
      </div>
    );
  }
  return (
    <SceneBoundary>
      <div
        className="atlas-district"
        aria-label="Live conceptual coastal district"
      >
        <Canvas
          shadows={rendering.shadows}
          dpr={rendering.dpr}
          frameloop={stopped || rendering.lowPower ? "demand" : "always"}
          camera={{ position: [75, 85, 115], fov: 43, near: 0.25, far: 700 }}
          gl={{
            antialias: true,
            alpha: false,
            toneMapping: THREE.ACESFilmicToneMapping,
            toneMappingExposure: 1.05,
          }}
        >
          <Suspense fallback={null}>
            <ambientLight intensity={0.55} color="#FDFCF9" />
            <LowPowerFrameDriver
              active={Boolean(rendering.lowPower && !stopped)}
            />
            <CoastalDistrict
              paused={stopped}
              rainfall={rainfall}
              layer={showRisk ? "risk" : "environment"}
              selected={selectedId}
              risks={riskMap}
              onSelect={(id) => id && onSelect(id)}
              markers
              labels={labels}
              flowEnabled={flow && network}
              lowPower={rendering.lowPower}
            />
            <DistrictCamera
              transitionSeconds={0.9}
              paused={stopped}
              preset={preset}
              selected={focus}
              reset={command.nonce}
              onManual={onManual}
            />
          </Suspense>
        </Canvas>
        <p className="atlas-view-note">
          Live 3D · conceptual district geometry, not a reconstruction of Mumbai
          · illustrative runoff
        </p>
      </div>
    </SceneBoundary>
  );
}
