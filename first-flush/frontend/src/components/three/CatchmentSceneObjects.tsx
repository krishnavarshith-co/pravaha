"use client";
import { useEffect } from "react";
import { useThree } from "@react-three/fiber";
import type {
  CameraPreset,
  ComputedStationRisk,
  OperatingMode,
  ViewContextMode,
} from "@/lib/catchment-twin-data";
import {
  CoastalDistrict,
  DistrictCamera,
  type DistrictLayer,
} from "./flagship/CoastalDistrict";
export interface SceneCanvasProps {
  nodeRisks: Map<string, ComputedStationRisk>;
  selectedId: string | null;
  hoveredId: string | null;
  onSelectNode: (id: string | null) => void;
  onHoverNode: (id: string | null) => void;
  operatingMode: OperatingMode;
  viewContext: ViewContextMode;
  cameraPreset: CameraPreset;
  rainfallMmHr: number;
  flowEnabled: boolean;
  riskLayerEnabled: boolean;
  paused: boolean;
  reducedMotion: boolean;
  resetNonce: number;
  onManualCameraControl?: () => void;
  onInteractionReady?: () => void;
  visualLayer?: DistrictLayer;
  lowPower?: boolean;
}

/** Paces software WebGL frames at ~9 Hz so Chromium main thread stays responsive for input/DOM events. */
export function LowPowerFrameDriver({ active }: { active: boolean }) {
  const invalidate = useThree((s) => s.invalidate);
  useEffect(() => {
    if (!active) return;
    invalidate();
    const timer = window.setInterval(() => invalidate(), 110);
    return () => window.clearInterval(timer);
  }, [active, invalidate]);
  return null;
}

export function CatchmentSceneContent(props: SceneCanvasProps) {
  return (
    <>
      <LowPowerFrameDriver
        active={Boolean(props.lowPower && !props.paused && !props.reducedMotion)}
      />
      <CoastalDistrict
        paused={props.paused || props.reducedMotion}
        rainfall={props.rainfallMmHr}
        layer={
          props.visualLayer || (props.riskLayerEnabled ? "risk" : "environment")
        }
        selected={props.selectedId}
        risks={props.nodeRisks}
        markers
        flowEnabled={props.flowEnabled}
        onSelect={props.onSelectNode}
        onHover={props.onHoverNode}
        lowPower={props.lowPower}
      />
      <DistrictCamera
        paused={props.paused || props.reducedMotion}
        preset={props.cameraPreset}
        selected={props.selectedId}
        reset={props.resetNonce}
        onManual={props.onManualCameraControl}
        onReady={props.onInteractionReady}
      />
    </>
  );
}
