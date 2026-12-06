"use client";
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
}
export function CatchmentSceneContent(props: SceneCanvasProps) {
  return (
    <>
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
