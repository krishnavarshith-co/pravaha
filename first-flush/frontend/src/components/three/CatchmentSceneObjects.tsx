"use client";

import React, { useEffect, useMemo, useRef } from "react";
import { useFrame, type ThreeEvent } from "@react-three/fiber";
import { Environment, Html, Lightformer, OrbitControls } from "@react-three/drei";
import type { OrbitControls as OrbitControlsImpl } from "three-stdlib";
import * as THREE from "three";
import {
  CATCHMENT_EDGES,
  CATCHMENT_NODES,
  getRiskPaletteColor,
  sampleCatchmentTerrainHeight,
  type CameraPreset,
  type CatchmentEdge,
  type CatchmentNode,
  type ComputedStationRisk,
  type OperatingMode,
  type ViewContextMode,
} from "@/lib/catchment-twin-data";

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
}

// Elevated 3/4 architectural diorama overview framing all 5 stations + junction + bay outfall clearly
const OVERVIEW_CAMERA_TOPOLOGY = new THREE.Vector3(4.35, 4.75, 7.35);
const OVERVIEW_TARGET_TOPOLOGY = new THREE.Vector3(-0.35, 0.2, 0.05);

const OVERVIEW_CAMERA_GEOGRAPHIC = new THREE.Vector3(-3.35, 4.3, 7.65);
const OVERVIEW_TARGET_GEOGRAPHIC = new THREE.Vector3(0.05, 0.16, 0.25);

const FOLLOW_FLOW_CAMERA = new THREE.Vector3(-0.25, 3.05, 5.15);
const FOLLOW_FLOW_TARGET = new THREE.Vector3(0.35, 0.22, 0.1);

const VIEW_OUTFALL_CAMERA = new THREE.Vector3(4.05, 1.85, 3.95);
const VIEW_OUTFALL_TARGET = new THREE.Vector3(2.45, 0.04, 1.98);

const INTRO_START_CAMERA = new THREE.Vector3(6.1, 5.9, 9.4);

function getNodeGroundPosition(node: CatchmentNode): [number, number, number] {
  const [x, , z] = node.position3d;
  const y = sampleCatchmentTerrainHeight(x, z);
  return [x, y, z];
}

function getSuperellipsePoint(theta: number, radialFrac: number): [number, number] {
  const rx = 5.15;
  const rz = 3.95;
  const exp = 3.2;
  const c = Math.cos(theta);
  const s = Math.sin(theta);
  const denom = Math.pow(
    Math.pow(Math.abs(c) / rx, exp) + Math.pow(Math.abs(s) / rz, exp),
    1 / exp
  );
  const maxR = 1 / (denom || 1);
  const r = maxR * radialFrac;
  return [r * c, r * s];
}

function buildDioramaSurfaceAndSkirt(): {
  topGeo: THREE.BufferGeometry;
  skirtGeo: THREE.BufferGeometry;
  rimGeo: THREE.BufferGeometry;
} {
  const rings = 68;
  const segs = 128;

  // 1) Top contoured coastal terrain surface using polar superellipse grid (zero jagged corners)
  const positions: number[] = [];
  const uvs: number[] = [];
  const colors: number[] = [];
  const indices: number[] = [];

  const cShore = new THREE.Color("#182530");
  const cConcrete = new THREE.Color("#22303D");
  const cMid = new THREE.Color("#293846");
  const cRidge = new THREE.Color("#324251");
  const tmp = new THREE.Color();

  for (let r = 0; r <= rings; r++) {
    const frac = r / rings;
    for (let s = 0; s <= segs; s++) {
      const theta = (s / segs) * Math.PI * 2;
      const [x, z] = getSuperellipsePoint(theta, frac);
      const y = sampleCatchmentTerrainHeight(x, z);
      positions.push(x, y, z);
      uvs.push((x + 5.2) / 10.4, (z + 4.0) / 8.0);

      const hNorm = Math.max(0, Math.min(1, (y + 0.25) / 1.1));
      if (hNorm < 0.2) {
        tmp.lerpColors(cShore, cConcrete, hNorm / 0.2);
      } else if (hNorm < 0.56) {
        tmp.lerpColors(cConcrete, cMid, (hNorm - 0.2) / 0.36);
      } else {
        tmp.lerpColors(cMid, cRidge, (hNorm - 0.56) / 0.44);
      }
      colors.push(tmp.r, tmp.g, tmp.b);
    }
  }

  for (let r = 0; r < rings; r++) {
    for (let s = 0; s < segs; s++) {
      const a = r * (segs + 1) + s;
      const b = a + 1;
      const c = (r + 1) * (segs + 1) + s;
      const d = c + 1;
      indices.push(a, c, b);
      indices.push(b, c, d);
    }
  }

  const topGeo = new THREE.BufferGeometry();
  topGeo.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  topGeo.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
  topGeo.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
  topGeo.setIndex(indices);
  topGeo.computeVertexNormals();

  // 2) Continuous vertical architectural cutaway strata skirt around curved edge
  const skirtPositions: number[] = [];
  const skirtIndices: number[] = [];
  const baseFloorY = -0.38;

  for (let s = 0; s <= segs; s++) {
    const theta = (s / segs) * Math.PI * 2;
    const [x, z] = getSuperellipsePoint(theta, 1.0);
    const topY = Math.max(baseFloorY + 0.04, sampleCatchmentTerrainHeight(x, z));
    skirtPositions.push(x, topY, z);
    skirtPositions.push(x, baseFloorY, z);
  }
  for (let s = 0; s < segs; s++) {
    const t0 = s * 2;
    const b0 = t0 + 1;
    const t1 = (s + 1) * 2;
    const b1 = t1 + 1;
    skirtIndices.push(t0, b0, t1);
    skirtIndices.push(t1, b0, b1);
  }
  const skirtGeo = new THREE.BufferGeometry();
  skirtGeo.setAttribute("position", new THREE.Float32BufferAttribute(skirtPositions, 3));
  skirtGeo.setIndex(skirtIndices);
  skirtGeo.computeVertexNormals();

  // 3) Subtle brushed bronze/slate plinth datum ring tracing the diorama base silhouette
  const rimPts: THREE.Vector3[] = [];
  for (let s = 0; s <= segs; s++) {
    const theta = (s / segs) * Math.PI * 2;
    const [x, z] = getSuperellipsePoint(theta, 1.005);
    rimPts.push(new THREE.Vector3(x, baseFloorY + 0.015, z));
  }
  const rimGeo = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(rimPts, true), 160, 0.016, 6, true);

  return { topGeo, skirtGeo, rimGeo };
}

function createDioramaTextures(): {
  albedoMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
  waterBumpMap: THREE.CanvasTexture;
  aoDiscMap: THREE.CanvasTexture;
} {
  const size = 512;
  const albCanvas = document.createElement("canvas");
  albCanvas.width = size;
  albCanvas.height = size;
  const aCtx = albCanvas.getContext("2d");

  const rghCanvas = document.createElement("canvas");
  rghCanvas.width = size;
  rghCanvas.height = size;
  const rCtx = rghCanvas.getContext("2d");

  const bmpCanvas = document.createElement("canvas");
  bmpCanvas.width = size;
  bmpCanvas.height = size;
  const bCtx = bmpCanvas.getContext("2d");

  if (aCtx && rCtx && bCtx) {
    // Base muted slate concrete tone so vertex colors dictate global light gradients
    aCtx.fillStyle = "#E4EAEE";
    aCtx.fillRect(0, 0, size, size);

    rCtx.fillStyle = "#C8C8C8";
    rCtx.fillRect(0, 0, size, size);

    bCtx.fillStyle = "#808080";
    bCtx.fillRect(0, 0, size, size);

    // Subtle architectural urban pavement parcels & avenue traces (restrained editorial maquette look)
    aCtx.strokeStyle = "rgba(185, 200, 212, 0.35)";
    rCtx.strokeStyle = "rgba(145, 145, 145, 0.55)";
    bCtx.strokeStyle = "rgba(105, 105, 105, 0.5)";
    aCtx.lineWidth = 1.5;
    rCtx.lineWidth = 2;
    bCtx.lineWidth = 1.5;

    for (let i = 32; i < size; i += 64) {
      aCtx.beginPath();
      aCtx.moveTo(i, 0);
      aCtx.lineTo(i, size);
      aCtx.moveTo(0, i);
      aCtx.lineTo(size, i);
      aCtx.stroke();

      bCtx.beginPath();
      bCtx.moveTo(i, 0);
      bCtx.lineTo(i, size);
      bCtx.moveTo(0, i);
      bCtx.lineTo(size, i);
      bCtx.stroke();
    }

    // Subtle parcel block variation (matte concrete pavers vs dry slopes)
    let seed = 4242;
    const rand = () => {
      seed = (seed * 16807) % 2147483647;
      return (seed - 1) / 2147483646;
    };

    for (let y = 8; y < size - 24; y += 32) {
      for (let x = 8; x < size - 24; x += 32) {
        const shade = Math.round(212 + rand() * 32);
        aCtx.fillStyle = `rgba(${shade}, ${shade + 4}, ${shade + 8}, 0.25)`;
        aCtx.fillRect(x, y, 20, 20);

        const rVal = Math.round(170 + rand() * 55);
        rCtx.fillStyle = `rgba(${rVal}, ${rVal}, ${rVal}, 0.35)`;
        rCtx.fillRect(x, y, 22, 22);
      }
    }

    // Fine micro-grain across asphalt/stone terrain
    const imgA = aCtx.getImageData(0, 0, size, size);
    const imgB = bCtx.getImageData(0, 0, size, size);
    for (let p = 0; p < imgA.data.length; p += 4) {
      const n = (rand() - 0.5) * 14;
      imgA.data[p] = Math.max(0, Math.min(255, imgA.data[p] + n));
      imgA.data[p + 1] = Math.max(0, Math.min(255, imgA.data[p + 1] + n));
      imgA.data[p + 2] = Math.max(0, Math.min(255, imgA.data[p + 2] + n));

      const bDelta = (rand() - 0.5) * 26;
      imgB.data[p] = Math.max(0, Math.min(255, imgB.data[p] + bDelta));
      imgB.data[p + 1] = imgB.data[p];
      imgB.data[p + 2] = imgB.data[p];
    }
    aCtx.putImageData(imgA, 0, 0);
    bCtx.putImageData(imgB, 0, 0);
  }

  const albedoMap = new THREE.CanvasTexture(albCanvas);
  albedoMap.colorSpace = THREE.SRGBColorSpace;
  albedoMap.wrapS = THREE.RepeatWrapping;
  albedoMap.wrapT = THREE.RepeatWrapping;
  albedoMap.repeat.set(2.5, 2.5);

  const roughnessMap = new THREE.CanvasTexture(rghCanvas);
  roughnessMap.wrapS = THREE.RepeatWrapping;
  roughnessMap.wrapT = THREE.RepeatWrapping;
  roughnessMap.repeat.set(2.5, 2.5);

  const bumpMap = new THREE.CanvasTexture(bmpCanvas);
  bumpMap.wrapS = THREE.RepeatWrapping;
  bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.repeat.set(2.5, 2.5);

  // Seamless directional water wave ripple bump map for coastal receiving bay
  const wSize = 256;
  const wCanvas = document.createElement("canvas");
  wCanvas.width = wSize;
  wCanvas.height = wSize;
  const wCtx = wCanvas.getContext("2d");
  if (wCtx) {
    const wImg = wCtx.createImageData(wSize, wSize);
    for (let y = 0; y < wSize; y++) {
      for (let x = 0; x < wSize; x++) {
        const i = (y * wSize + x) * 4;
        const u = (x / wSize) * Math.PI * 2;
        const v = (y / wSize) * Math.PI * 2;
        const wave =
          0.5 +
          0.24 * Math.sin(u * 4 + v * 2) +
          0.16 * Math.cos(u * 3 - v * 5) +
          0.1 * Math.sin(v * 8);
        const val = Math.round(wave * 255);
        wImg.data[i] = val;
        wImg.data[i + 1] = val;
        wImg.data[i + 2] = val;
        wImg.data[i + 3] = 255;
      }
    }
    wCtx.putImageData(wImg, 0, 0);
  }
  const waterBumpMap = new THREE.CanvasTexture(wCanvas);
  waterBumpMap.wrapS = THREE.RepeatWrapping;
  waterBumpMap.wrapT = THREE.RepeatWrapping;
  waterBumpMap.repeat.set(4, 4);

  // Soft contact AO shadow disc
  const aoCanvas = document.createElement("canvas");
  aoCanvas.width = 128;
  aoCanvas.height = 128;
  const aoCtx = aoCanvas.getContext("2d");
  if (aoCtx) {
    const grad = aoCtx.createRadialGradient(64, 64, 10, 64, 64, 62);
    grad.addColorStop(0, "rgba(4, 8, 12, 0.72)");
    grad.addColorStop(0.6, "rgba(4, 8, 12, 0.34)");
    grad.addColorStop(1, "rgba(4, 8, 12, 0.0)");
    aoCtx.fillStyle = grad;
    aoCtx.fillRect(0, 0, 128, 128);
  }
  const aoDiscMap = new THREE.CanvasTexture(aoCanvas);

  return { albedoMap, roughnessMap, bumpMap, waterBumpMap, aoDiscMap };
}

function buildElevationContours(): THREE.Vector3[][] {
  const width = 9.8;
  const depth = 7.4;
  const cols = 86;
  const rows = 66;
  const levels = [0.02, 0.12, 0.22, 0.32, 0.42, 0.52, 0.62, 0.72, 0.82];
  const segments: THREE.Vector3[][] = [];

  const grid: number[][] = [];
  for (let r = 0; r <= rows; r++) {
    const z = -depth / 2 + (r / rows) * depth;
    const rowVals: number[] = [];
    for (let c = 0; c <= cols; c++) {
      const x = -width / 2 + (c / cols) * width;
      rowVals.push(sampleCatchmentTerrainHeight(x, z));
    }
    grid.push(rowVals);
  }

  const insideMask = (x: number, z: number) => {
    const norm = Math.pow(Math.abs(x) / 5.05, 3.2) + Math.pow(Math.abs(z) / 3.85, 3.2);
    return norm <= 0.96;
  };

  const interpEdge = (
    x1: number,
    z1: number,
    v1: number,
    x2: number,
    z2: number,
    v2: number,
    iso: number
  ): THREE.Vector3 => {
    const denom = Math.abs(v2 - v1) < 1e-6 ? 1e-6 : v2 - v1;
    const t = Math.max(0, Math.min(1, (iso - v1) / denom));
    return new THREE.Vector3(x1 + t * (x2 - x1), iso + 0.008, z1 + t * (z2 - z1));
  };

  for (const iso of levels) {
    for (let r = 0; r < rows; r++) {
      const z0 = -depth / 2 + (r / rows) * depth;
      const z1 = -depth / 2 + ((r + 1) / rows) * depth;
      for (let c = 0; c < cols; c++) {
        const x0 = -width / 2 + (c / cols) * width;
        const x1 = -width / 2 + ((c + 1) / cols) * width;
        if (!insideMask((x0 + x1) * 0.5, (z0 + z1) * 0.5)) continue;

        const v00 = grid[r][c];
        const v10 = grid[r][c + 1];
        const v11 = grid[r + 1][c + 1];
        const v01 = grid[r + 1][c];

        const crossings: THREE.Vector3[] = [];
        if ((v00 < iso && v10 >= iso) || (v10 < iso && v00 >= iso)) {
          crossings.push(interpEdge(x0, z0, v00, x1, z0, v10, iso));
        }
        if ((v10 < iso && v11 >= iso) || (v11 < iso && v10 >= iso)) {
          crossings.push(interpEdge(x1, z0, v10, x1, z1, v11, iso));
        }
        if ((v11 < iso && v01 >= iso) || (v01 < iso && v11 >= iso)) {
          crossings.push(interpEdge(x1, z1, v11, x0, z1, v01, iso));
        }
        if ((v01 < iso && v00 >= iso) || (v00 < iso && v01 >= iso)) {
          crossings.push(interpEdge(x0, z1, v01, x0, z0, v00, iso));
        }
        if (crossings.length >= 2) {
          segments.push([crossings[0], crossings[1]]);
        }
      }
    }
  }
  return segments;
}

function CatchmentTerrain({
  operatingMode,
  viewContext,
  paused,
  reducedMotion,
  albedoMap,
  roughnessMap,
  bumpMap,
  waterBumpMap,
}: {
  operatingMode: OperatingMode;
  viewContext: ViewContextMode;
  paused: boolean;
  reducedMotion: boolean;
  albedoMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
  waterBumpMap: THREE.CanvasTexture;
}) {
  const { topGeo, skirtGeo, rimGeo } = useMemo(() => buildDioramaSurfaceAndSkirt(), []);
  const waterMeshRef = useRef<THREE.Mesh>(null);
  const waterMatRef = useRef<THREE.MeshPhysicalMaterial>(null);
  const rippleOneRef = useRef<THREE.Mesh>(null);
  const rippleTwoRef = useRef<THREE.Mesh>(null);

  useEffect(() => {
    return () => {
      topGeo.dispose();
      skirtGeo.dispose();
      rimGeo.dispose();
    };
  }, [topGeo, skirtGeo, rimGeo]);

  const { fineContoursGeo, datumContoursGeo } = useMemo(() => {
    const segs = buildElevationContours();
    const fine: number[] = [];
    const datum: number[] = [];

    segs.forEach((pair, idx) => {
      const isDatum = pair[0].y < 0.05 || idx % 6 === 0;
      const target = isDatum ? datum : fine;
      target.push(pair[0].x, pair[0].y, pair[0].z, pair[1].x, pair[1].y, pair[1].z);
    });

    const mk = (arr: number[]) => {
      const g = new THREE.BufferGeometry();
      g.setAttribute("position", new THREE.Float32BufferAttribute(arr, 3));
      return g;
    };

    return { fineContoursGeo: mk(fine), datumContoursGeo: mk(datum) };
  }, []);

  useEffect(() => {
    return () => {
      fineContoursGeo.dispose();
      datumContoursGeo.dispose();
    };
  }, [fineContoursGeo, datumContoursGeo]);

  useFrame(({ clock }, delta) => {
    if (paused || reducedMotion) return;
    const t = clock.getElapsedTime();
    const speed = operatingMode === "unexpected" ? 0.055 : operatingMode === "forecast" ? 0.032 : 0.018;
    const bMap = waterMatRef.current?.bumpMap;
    if (bMap) {
      bMap.offset.x = (bMap.offset.x + delta * speed) % 1;
      bMap.offset.y = (bMap.offset.y + delta * speed * 0.7) % 1;
    }

    if (waterMeshRef.current) {
      waterMeshRef.current.position.y = -0.055 + Math.sin(t * 0.9) * 0.004;
    }

    // Subtle expanding discharge ripples radiating into coastal bay from outfall mouth
    const animateRipple = (mesh: THREE.Mesh | null, offset: number) => {
      if (!mesh) return;
      const phase = (t * (operatingMode === "unexpected" ? 0.55 : 0.35) + offset) % 1;
      const sc = 0.4 + phase * 1.9;
      mesh.scale.set(sc, sc, 1);
      const mat = mesh.material as THREE.MeshBasicMaterial;
      mat.opacity = (1 - phase) * (operatingMode === "unexpected" ? 0.42 : 0.28);
    };
    animateRipple(rippleOneRef.current, 0);
    animateRipple(rippleTwoRef.current, 0.5);
  });

  return (
    <group>
      {/* Curved coastal-catchment sculpted architectural terrain */}
      <mesh geometry={topGeo} receiveShadow>
        <meshStandardMaterial
          vertexColors
          map={albedoMap}
          roughnessMap={roughnessMap}
          bumpMap={bumpMap}
          bumpScale={0.018}
          roughness={0.82}
          metalness={0.14}
        />
      </mesh>

      {/* Smooth geological cliff strata cutaway skirt eliminating slab polygon corners */}
      <mesh geometry={skirtGeo} receiveShadow>
        <meshStandardMaterial color="#141E27" roughness={0.86} metalness={0.22} />
      </mesh>

      {/* Brushed champagne architectural datum plinth trim around base */}
      <mesh geometry={rimGeo}>
        <meshStandardMaterial color="#68737D" roughness={0.32} metalness={0.8} />
      </mesh>

      {/* Fine restrained topographic contour lines */}
      <lineSegments geometry={fineContoursGeo}>
        <lineBasicMaterial color="#9BB1C0" transparent opacity={0.13} />
      </lineSegments>
      <lineSegments geometry={datumContoursGeo}>
        <lineBasicMaterial color="#C7AD7D" transparent opacity={0.22} />
      </lineSegments>

      {/* Calm deep receiving bay horizon table under cutaway diorama + active SE coastal harbor */}
      <mesh position={[0, -0.39, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <circleGeometry args={[18, 64]} />
        <meshStandardMaterial color="#080D13" roughness={0.94} metalness={0.08} />
      </mesh>

      {/* Translucent sculpted Coastal Receiving Water nested cleanly inside SE bay cove */}
      <mesh
        ref={waterMeshRef}
        position={[3.45, -0.055, 2.7]}
        rotation={[-Math.PI / 2, 0, 0]}
        receiveShadow
      >
        <circleGeometry args={[2.55, 64]} />
        <meshPhysicalMaterial
          ref={waterMatRef}
          color={operatingMode === "unexpected" ? "#133545" : "#102E3D"}
          bumpMap={waterBumpMap}
          bumpScale={0.016}
          roughness={0.14}
          metalness={0.18}
          clearcoat={0.95}
          clearcoatRoughness={0.12}
          reflectivity={0.9}
          transparent
          opacity={0.92}
        />
      </mesh>

      {/* Subtle concentric discharge ripples emanating outward from Coastal Outfall mouth */}
      <mesh
        ref={rippleOneRef}
        position={[2.58, -0.042, 2.12]}
        rotation={[-Math.PI / 2, 0, 0]}
      >
        <ringGeometry args={[0.18, 0.215, 48]} />
        <meshBasicMaterial color="#87DFD2" transparent opacity={0.28} />
      </mesh>
      <mesh
        ref={rippleTwoRef}
        position={[2.58, -0.042, 2.12]}
        rotation={[-Math.PI / 2, 0, 0]}
      >
        <ringGeometry args={[0.18, 0.215, 48]} />
        <meshBasicMaterial color="#C7AD7D" transparent opacity={0.22} />
      </mesh>

      {/* Coastal Context annotation when Geographic Context view is enabled */}
      {viewContext === "geographic" && (
        <Html position={[3.35, 0.16, 2.85]} center style={{ pointerEvents: "none" }}>
          <div className="px-2.5 py-1 rounded-md bg-[#080D13]/90 border border-[#C7AD7D]/35 backdrop-blur-md text-[11px] font-medium text-[#C7AD7D] whitespace-nowrap shadow-lg">
            Conceptual Coastal Harbor Axis (Not Surveyed GIS)
          </div>
        </Html>
      )}
    </group>
  );
}

interface ConduitBundle {
  edge: CatchmentEdge;
  curve: THREE.CatmullRomCurve3;
  cradleGeo: THREE.TubeGeometry;
  pipeGeo: THREE.TubeGeometry;
  coreGeo: THREE.TubeGeometry;
}

function FlowConduits({
  selectedId,
  hoveredId,
  operatingMode,
  rainfallMmHr,
  flowEnabled,
  riskLayerEnabled,
  nodeRisks,
  paused,
  reducedMotion,
}: {
  selectedId: string | null;
  hoveredId: string | null;
  operatingMode: OperatingMode;
  rainfallMmHr: number;
  flowEnabled: boolean;
  riskLayerEnabled: boolean;
  nodeRisks: Map<string, ComputedStationRisk>;
  paused: boolean;
  reducedMotion: boolean;
}) {
  const particleMeshRef = useRef<THREE.InstancedMesh>(null);
  const particlesPerEdge = 7;
  const totalParticles = CATCHMENT_EDGES.length * particlesPerEdge;

  const nodeMap = useMemo(() => {
    const map = new Map<string, CatchmentNode>();
    CATCHMENT_NODES.forEach((n) => map.set(n.id, n));
    return map;
  }, []);

  const conduits = useMemo<ConduitBundle[]>(() => {
    return CATCHMENT_EDGES.map((edge) => {
      const fromNode = nodeMap.get(edge.fromId);
      const toNode = nodeMap.get(edge.toId);
      const p0 = fromNode ? getNodeGroundPosition(fromNode) : [0, 0.25, 0];
      const p1 = toNode ? getNodeGroundPosition(toNode) : [0, 0.05, 0];

      const pts: THREE.Vector3[] = [];
      const steps = 7;
      for (let s = 0; s <= steps; s++) {
        const u = s / steps;
        const baseX = THREE.MathUtils.lerp(p0[0], p1[0], u);
        const baseZ = THREE.MathUtils.lerp(p0[2], p1[2], u);
        const arc = Math.sin(u * Math.PI);
        const bendX = (edge.tier === "direct" ? -0.18 : 0.16) * arc;
        const bendZ = (edge.tier === "direct" ? 0.25 : -0.12) * arc;
        const px = baseX + bendX;
        const pz = baseZ + bendZ;
        const py = sampleCatchmentTerrainHeight(px, pz) + 0.028;
        pts.push(new THREE.Vector3(px, py, pz));
      }

      const curve = new THREE.CatmullRomCurve3(pts);
      const isTrunk = edge.tier !== "tributary";
      return {
        edge,
        curve,
        cradleGeo: new THREE.TubeGeometry(curve, 56, isTrunk ? 0.042 : 0.034, 8, false),
        pipeGeo: new THREE.TubeGeometry(curve, 56, isTrunk ? 0.028 : 0.022, 12, false),
        coreGeo: new THREE.TubeGeometry(curve, 56, isTrunk ? 0.013 : 0.01, 8, false),
      };
    });
  }, [nodeMap]);

  useEffect(() => {
    return () => {
      conduits.forEach((c) => {
        c.cradleGeo.dispose();
        c.pipeGeo.dispose();
        c.coreGeo.dispose();
      });
    };
  }, [conduits]);

  const particlePhasesRef = useRef<Float32Array>(
    Float32Array.from({ length: totalParticles }, (_, i) => (i % particlesPerEdge) / particlesPerEdge)
  );
  const dummyObjRef = useRef<THREE.Object3D>(new THREE.Object3D());
  const tmpPosRef = useRef<THREE.Vector3>(new THREE.Vector3());
  const tmpTanRef = useRef<THREE.Vector3>(new THREE.Vector3());
  const upVecRef = useRef<THREE.Vector3>(new THREE.Vector3(0, 1, 0));
  const quatRef = useRef<THREE.Quaternion>(new THREE.Quaternion());
  const tmpColorRef = useRef<THREE.Color>(new THREE.Color());

  useFrame((_, delta) => {
    const mesh = particleMeshRef.current;
    if (!mesh) return;
    if (!flowEnabled) {
      mesh.visible = false;
      return;
    }
    mesh.visible = true;

    const rainFactor = 0.45 + (rainfallMmHr / 50) * 1.25;
    const modeMultiplier =
      operatingMode === "unexpected" ? 1.68 : operatingMode === "forecast" ? 1.08 : 0.58;
    const speed = paused || reducedMotion ? 0 : 0.21 * rainFactor * modeMultiplier;

    const phases = particlePhasesRef.current;
    const dummy = dummyObjRef.current;
    const pos = tmpPosRef.current;
    const tan = tmpTanRef.current;
    const up = upVecRef.current;
    const quat = quatRef.current;
    const clr = tmpColorRef.current;

    const focusId = hoveredId || selectedId;

    conduits.forEach((bundle, edgeIdx) => {
      const fromNode = nodeMap.get(bundle.edge.fromId);
      const fromRisk = fromNode ? nodeRisks.get(fromNode.id) : undefined;
      const isConnected =
        focusId !== null && (bundle.edge.fromId === focusId || bundle.edge.toId === focusId);

      const pulseHex = !riskLayerEnabled
        ? "#8BE0D4"
        : isConnected && fromRisk
          ? getRiskPaletteColor(fromRisk.category)
          : bundle.edge.toId === "outfall-001"
            ? "#D6C29B"
            : "#8BE0D4";
      clr.set(pulseHex);

      for (let p = 0; p < particlesPerEdge; p++) {
        const idx = edgeIdx * particlesPerEdge + p;
        if (speed > 0) {
          phases[idx] = (phases[idx] + delta * speed * (bundle.edge.tier === "direct" ? 0.94 : 1.04)) % 1;
        }
        const u = phases[idx];
        bundle.curve.getPointAt(u, pos);
        bundle.curve.getTangentAt(u, tan).normalize();

        dummy.position.set(pos.x, pos.y + 0.022, pos.z);
        quat.setFromUnitVectors(up, tan);
        dummy.quaternion.copy(quat);

        const wScale = isConnected ? 1.32 : focusId ? 0.72 : 1.0;
        const lScale = operatingMode === "unexpected" ? 1.45 : isConnected ? 1.25 : 1.0;
        dummy.scale.set(wScale, wScale * lScale, wScale);
        dummy.updateMatrix();
        mesh.setMatrixAt(idx, dummy.matrix);
        mesh.setColorAt(idx, clr);
      }
    });

    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  });

  const focusId = hoveredId || selectedId;

  return (
    <group>
      {conduits.map((bundle) => {
        const fromNode = nodeMap.get(bundle.edge.fromId);
        const fromRisk = fromNode ? nodeRisks.get(fromNode.id) : undefined;
        const highlighted =
          focusId !== null && (bundle.edge.fromId === focusId || bundle.edge.toId === focusId);
        const dimmed = focusId !== null && !highlighted;

        const coreHex = !riskLayerEnabled
          ? "#65CFC0"
          : highlighted && fromRisk
            ? getRiskPaletteColor(fromRisk.category)
            : bundle.edge.toId === "outfall-001"
              ? "#C7AD7D"
              : "#65CFC0";

        return (
          <group key={bundle.edge.id}>
            {/* Recessed architectural channel concrete cradle */}
            <mesh geometry={bundle.cradleGeo} receiveShadow>
              <meshStandardMaterial color="#17222B" roughness={0.85} metalness={0.18} />
            </mesh>
            {/* Visible satin brushed-steel drainage conduit casing */}
            <mesh geometry={bundle.pipeGeo} castShadow receiveShadow>
              <meshStandardMaterial
                color={highlighted ? "#647C8F" : "#445767"}
                roughness={0.32}
                metalness={0.78}
                transparent
                opacity={dimmed ? 0.42 : 0.96}
              />
            </mesh>
            {/* Clear laminar hydraulic trace along crown of conduit */}
            <mesh geometry={bundle.coreGeo}>
              <meshStandardMaterial
                color={coreHex}
                emissive={coreHex}
                emissiveIntensity={highlighted ? 1.05 : dimmed ? 0.14 : 0.58}
                roughness={0.22}
                transparent
                opacity={dimmed ? 0.32 : 0.9}
              />
            </mesh>
          </group>
        );
      })}

      {/* Restrained directional water-flow tracer pulses moving smoothly toward outfall */}
      <instancedMesh ref={particleMeshRef} args={[undefined, undefined, totalParticles]}>
        <capsuleGeometry args={[0.016, 0.082, 6, 10]} />
        <meshStandardMaterial
          color="#F2F8F6"
          emissive="#7CE0D1"
          emissiveIntensity={0.72}
          roughness={0.18}
          metalness={0.12}
        />
      </instancedMesh>
    </group>
  );
}

function buildChamferedHexPadGeometry(): THREE.ExtrudeGeometry {
  const shape = new THREE.Shape();
  const r = 0.25;
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + Math.PI / 8;
    const x = Math.cos(a) * r;
    const y = Math.sin(a) * r;
    if (i === 0) shape.moveTo(x, y);
    else shape.lineTo(x, y);
  }
  shape.closePath();
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.055,
    bevelEnabled: true,
    bevelThickness: 0.015,
    bevelSize: 0.015,
    bevelSegments: 2,
  });
  geo.rotateX(-Math.PI / 2);
  return geo;
}

function buildBoxDeckGeometry(): THREE.ExtrudeGeometry {
  const shape = new THREE.Shape();
  const w = 0.22;
  const d = 0.17;
  const c = 0.042;
  shape.moveTo(-w + c, -d);
  shape.lineTo(w - c, -d);
  shape.lineTo(w, -d + c);
  shape.lineTo(w, d - c);
  shape.lineTo(w - c, d);
  shape.lineTo(-w + c, d);
  shape.lineTo(-w, d - c);
  shape.lineTo(-w, -d + c);
  shape.closePath();
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.065,
    bevelEnabled: true,
    bevelThickness: 0.014,
    bevelSize: 0.014,
    bevelSegments: 2,
  });
  geo.rotateX(-Math.PI / 2);
  return geo;
}

function StationAssembly3D({
  node,
  risk,
  selected,
  hovered,
  anySelected,
  riskLayerEnabled,
  operatingMode,
  paused,
  reducedMotion,
  introDelayIndex,
  aoDiscMap,
  hexPadGeo,
  boxDeckGeo,
  onSelect,
  onHover,
}: {
  node: CatchmentNode;
  risk?: ComputedStationRisk;
  selected: boolean;
  hovered: boolean;
  anySelected: boolean;
  riskLayerEnabled: boolean;
  operatingMode: OperatingMode;
  paused: boolean;
  reducedMotion: boolean;
  introDelayIndex: number;
  aoDiscMap: THREE.CanvasTexture;
  hexPadGeo: THREE.ExtrudeGeometry;
  boxDeckGeo: THREE.ExtrudeGeometry;
  onSelect: (id: string) => void;
  onHover: (id: string | null) => void;
}) {
  const groupRef = useRef<THREE.Group>(null);
  const statusRingMatRef = useRef<THREE.MeshStandardMaterial>(null);
  const groundPos = useMemo(() => getNodeGroundPosition(node), [node]);
  const mountTimeRef = useRef<number | null>(null);

  const colorHex = !node.isMonitored
    ? node.isOutfall
      ? "#C7AD7D"
      : "#65CFC0"
    : riskLayerEnabled && risk
      ? getRiskPaletteColor(risk.category)
      : "#65CFC0";

  const isPartialData = node.isMonitored && Boolean(risk && risk.missingWarnings.length > 0);
  const dimmed = anySelected && !selected && !hovered;
  const deviceScale = node.isMonitored ? 1.32 : 1.18;

  useFrame(({ clock }, delta) => {
    const g = groupRef.current;
    if (!g) return;

    const elapsed = clock.getElapsedTime();
    if (mountTimeRef.current === null) mountTimeRef.current = elapsed;

    const sinceMount = elapsed - mountTimeRef.current;
    const enterProgress = reducedMotion
      ? 1
      : Math.max(0.05, Math.min(1, (sinceMount - introDelayIndex * 0.08) / 0.5));
    const targetScale = enterProgress * deviceScale * (hovered ? 1.06 : selected ? 1.04 : 1);
    const easeScale = THREE.MathUtils.lerp(g.scale.y, targetScale, Math.min(1, delta * 9));
    g.scale.set(easeScale, easeScale, easeScale);

    const targetY = groundPos[1] + (hovered ? 0.05 : selected ? 0.03 : 0);
    g.position.y = THREE.MathUtils.lerp(g.position.y, targetY, Math.min(1, delta * 9));

    if (statusRingMatRef.current) {
      const baseGlow = selected ? 1.45 : hovered ? 1.25 : dimmed ? 0.35 : 0.88;
      const pulse =
        paused || reducedMotion
          ? 0
          : Math.sin(elapsed * 2.0 + introDelayIndex) *
            (operatingMode === "unexpected" ? 0.16 : 0.08);
      statusRingMatRef.current.emissiveIntensity = baseGlow + pulse;
    }
  });

  const handleClick = (e: ThreeEvent<MouseEvent>) => {
    e.stopPropagation();
    onSelect(node.id);
  };

  const handlePointerOver = (e: ThreeEvent<PointerEvent>) => {
    e.stopPropagation();
    document.body.style.cursor = "pointer";
    onHover(node.id);
  };

  const handlePointerOut = () => {
    document.body.style.cursor = "auto";
    onHover(null);
  };

  const shortStationCode = node.locationId.replace("MUM-", "");

  return (
    <group
      ref={groupRef}
      position={[groundPos[0], groundPos[1], groundPos[2]]}
      onClick={handleClick}
      onPointerOver={handlePointerOver}
      onPointerOut={handlePointerOut}
    >
      {/* Baked soft radial ambient occlusion disc */}
      <mesh position={[0, 0.008, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[0.96, 0.96]} />
        <meshBasicMaterial map={aoDiscMap} transparent depthWrite={false} />
      </mesh>

      {/* Understated precision ring accent showing station status & selection */}
      <mesh position={[0, 0.015, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[0.275, selected ? 0.312 : 0.294, 48]} />
        <meshStandardMaterial
          color={colorHex}
          emissive={colorHex}
          emissiveIntensity={selected ? 1.15 : hovered ? 0.85 : dimmed ? 0.18 : 0.48}
          transparent
          opacity={selected || hovered ? 0.92 : dimmed ? 0.28 : 0.65}
          side={THREE.DoubleSide}
        />
      </mesh>

      {/* --- PRECISION INDUSTRIAL INSTRUMENT ASSEMBLIES --- */}
      {node.drainageType === "open_nala" && (
        <group>
          <mesh geometry={boxDeckGeo} position={[0, 0.012, 0]} castShadow receiveShadow>
            <meshStandardMaterial color="#25313E" roughness={0.55} metalness={0.38} />
          </mesh>
          <mesh position={[-0.145, 0.11, 0]} castShadow>
            <boxGeometry args={[0.055, 0.11, 0.26]} />
            <meshStandardMaterial color="#9BA8B4" roughness={0.22} metalness={0.86} />
          </mesh>
          <mesh position={[0.145, 0.11, 0]} castShadow>
            <boxGeometry args={[0.055, 0.11, 0.26]} />
            <meshStandardMaterial color="#9BA8B4" roughness={0.22} metalness={0.86} />
          </mesh>
          <mesh position={[0, 0.08, 0]} receiveShadow>
            <boxGeometry args={[0.2, 0.025, 0.27]} />
            <meshStandardMaterial color="#131B24" roughness={0.42} metalness={0.25} />
          </mesh>
          <mesh position={[0, 0.175, 0]} castShadow>
            <boxGeometry args={[0.37, 0.032, 0.085]} />
            <meshStandardMaterial color="#ABB7C2" roughness={0.2} metalness={0.88} />
          </mesh>
          <mesh position={[0, 0.194, 0]}>
            <boxGeometry args={[0.125, 0.008, 0.052]} />
            <meshPhysicalMaterial color="#10202C" roughness={0.07} clearcoat={1} reflectivity={0.95} />
          </mesh>
          <mesh position={[0, 0.196, 0.034]}>
            <boxGeometry args={[0.16, 0.011, 0.012]} />
            <meshStandardMaterial ref={statusRingMatRef} color={colorHex} emissive={colorHex} toneMapped={false} />
          </mesh>
        </group>
      )}

      {node.drainageType === "open_channel" && (
        <group>
          <mesh geometry={hexPadGeo} position={[0, 0.012, 0]} castShadow receiveShadow>
            <meshStandardMaterial color="#25313E" roughness={0.55} metalness={0.4} />
          </mesh>
          <mesh position={[0, 0.095, 0]} castShadow receiveShadow>
            <cylinderGeometry args={[0.165, 0.185, 0.072, 8]} />
            <meshStandardMaterial color="#9BA8B4" roughness={0.22} metalness={0.86} />
          </mesh>
          <mesh position={[0, 0.142, 0]}>
            <cylinderGeometry args={[0.15, 0.15, 0.025, 24]} />
            <meshStandardMaterial color="#16202A" roughness={0.68} metalness={0.22} />
          </mesh>
          <mesh position={[0, 0.158, 0]} rotation={[Math.PI / 2, 0, 0]}>
            <torusGeometry args={[0.146, 0.0095, 10, 36]} />
            <meshStandardMaterial ref={statusRingMatRef} color={colorHex} emissive={colorHex} toneMapped={false} />
          </mesh>
          <mesh position={[0, 0.165, 0]} castShadow>
            <cylinderGeometry args={[0.138, 0.142, 0.018, 24]} />
            <meshPhysicalMaterial color="#12212C" roughness={0.08} metalness={0.15} clearcoat={1} />
          </mesh>
          <mesh position={[0.08, 0.218, -0.04]} castShadow>
            <cylinderGeometry args={[0.0065, 0.0085, 0.095, 8]} />
            <meshStandardMaterial color="#C7AD7D" roughness={0.25} metalness={0.86} />
          </mesh>
          {node.id === "loc-005" && (
            <group position={[0, 0.085, 0.21]} rotation={[0.48, 0, 0]}>
              <mesh>
                <boxGeometry args={[0.26, 0.02, 0.022]} />
                <meshStandardMaterial color="#9AA7B2" roughness={0.26} metalness={0.86} />
              </mesh>
              {[-0.09, -0.045, 0, 0.045, 0.09].map((bx) => (
                <mesh key={bx} position={[bx, 0, 0]} castShadow>
                  <boxGeometry args={[0.012, 0.15, 0.012]} />
                  <meshStandardMaterial color="#C7AD7D" roughness={0.26} metalness={0.85} />
                </mesh>
              ))}
            </group>
          )}
        </group>
      )}

      {node.drainageType === "covered_channel" && (
        <group>
          <mesh geometry={hexPadGeo} position={[0, 0.012, 0]} castShadow receiveShadow>
            <meshStandardMaterial color="#25313E" roughness={0.55} metalness={0.42} />
          </mesh>
          <mesh position={[0, 0.082, 0]} castShadow receiveShadow>
            <cylinderGeometry args={[0.18, 0.2, 0.042, 32]} />
            <meshStandardMaterial color="#9BA8B4" roughness={0.22} metalness={0.86} />
          </mesh>
          <mesh position={[0, 0.106, 0]} rotation={[Math.PI / 2, 0, 0]}>
            <torusGeometry args={[0.136, 0.0095, 10, 32]} />
            <meshStandardMaterial ref={statusRingMatRef} color={colorHex} emissive={colorHex} toneMapped={false} />
          </mesh>
          <mesh position={[0, 0.104, 0]}>
            <sphereGeometry args={[0.126, 24, 14, 0, Math.PI * 2, 0, Math.PI * 0.42]} />
            <meshPhysicalMaterial color="#12212C" roughness={0.07} metalness={0.14} clearcoat={1} reflectivity={0.94} />
          </mesh>
        </group>
      )}

      {node.drainageType === "box_culvert" && (
        <group>
          <mesh geometry={boxDeckGeo} position={[0, 0.012, 0]} castShadow receiveShadow>
            <meshStandardMaterial color="#25313E" roughness={0.55} metalness={0.42} />
          </mesh>
          <mesh position={[0, 0.095, 0]} castShadow>
            <boxGeometry args={[0.31, 0.046, 0.22]} />
            <meshStandardMaterial color="#9BA8B4" roughness={0.24} metalness={0.86} />
          </mesh>
          <mesh position={[-0.04, 0.122, 0]}>
            <boxGeometry args={[0.16, 0.012, 0.14]} />
            <meshStandardMaterial color="#141E28" roughness={0.45} metalness={0.28} />
          </mesh>
          <mesh position={[0.095, 0.122, 0]}>
            <boxGeometry args={[0.044, 0.013, 0.14]} />
            <meshStandardMaterial ref={statusRingMatRef} color={colorHex} emissive={colorHex} toneMapped={false} />
          </mesh>
          {isPartialData && (
            <mesh position={[0.12, 0.146, -0.07]} castShadow>
              <cylinderGeometry args={[0.017, 0.017, 0.036, 12]} />
              <meshStandardMaterial color="#D59D53" roughness={0.24} metalness={0.84} />
            </mesh>
          )}
        </group>
      )}

      {node.drainageType === "junction" && (
        <group>
          <mesh geometry={hexPadGeo} position={[0, 0.01, 0]} castShadow receiveShadow>
            <meshStandardMaterial color="#222E3A" roughness={0.5} metalness={0.48} />
          </mesh>
          <mesh position={[0, 0.076, 0]} castShadow>
            <cylinderGeometry args={[0.145, 0.165, 0.034, 8]} />
            <meshStandardMaterial color="#8797A4" roughness={0.26} metalness={0.84} />
          </mesh>
          <mesh position={[0, 0.095, 0]} rotation={[Math.PI / 2, 0, 0]}>
            <torusGeometry args={[0.105, 0.0085, 10, 24]} />
            <meshStandardMaterial ref={statusRingMatRef} color="#65CFC0" emissive="#65CFC0" toneMapped={false} />
          </mesh>
        </group>
      )}

      {node.drainageType === "outfall" && (
        <group rotation={[0, -Math.PI / 4, 0]}>
          {/* Prominent concrete wingwalls + seawall abutment framing Bay Outfall */}
          <mesh position={[-0.08, 0.07, 0]} castShadow receiveShadow>
            <boxGeometry args={[0.42, 0.14, 0.44]} />
            <meshStandardMaterial color="#364452" roughness={0.62} metalness={0.26} />
          </mesh>
          {/* Twin angled concrete cheek retaining walls */}
          <mesh position={[0.16, 0.085, -0.17]} rotation={[0, -0.25, 0]} castShadow>
            <boxGeometry args={[0.24, 0.14, 0.055]} />
            <meshStandardMaterial color="#485866" roughness={0.55} metalness={0.3} />
          </mesh>
          <mesh position={[0.16, 0.085, 0.17]} rotation={[0, 0.25, 0]} castShadow>
            <boxGeometry args={[0.24, 0.14, 0.055]} />
            <meshStandardMaterial color="#485866" roughness={0.55} metalness={0.3} />
          </mesh>
          {/* Titanium coastal outfall barrel + recessed discharge shadow core */}
          <mesh position={[0.08, 0.085, 0]} rotation={[0, 0, Math.PI / 2]} castShadow>
            <cylinderGeometry args={[0.14, 0.155, 0.26, 24]} />
            <meshStandardMaterial color="#9BA8B4" roughness={0.24} metalness={0.86} />
          </mesh>
          <mesh position={[0.205, 0.085, 0]} rotation={[0, 0, Math.PI / 2]}>
            <cylinderGeometry args={[0.105, 0.105, 0.04, 20]} />
            <meshStandardMaterial color="#09121A" roughness={0.9} metalness={0.05} />
          </mesh>
          {/* Brushed champagne diffuser ring */}
          <mesh position={[0.215, 0.085, 0]} rotation={[0, Math.PI / 2, 0]}>
            <torusGeometry args={[0.135, 0.013, 12, 32]} />
            <meshStandardMaterial ref={statusRingMatRef} color="#C7AD7D" emissive="#C7AD7D" toneMapped={false} />
          </mesh>
        </group>
      )}

      {/* Subtle hairline museum stem + compact readable station/outfall pin label */}
      {(node.isMonitored || node.isOutfall) && (
        <group>
          <mesh position={[0, node.isOutfall ? 0.27 : 0.3, 0]}>
            <cylinderGeometry args={[0.004, 0.004, 0.16, 6]} />
            <meshBasicMaterial color={colorHex} transparent opacity={dimmed ? 0.25 : 0.6} />
          </mesh>
          <Html
            position={[0, node.isOutfall ? 0.38 : 0.42, 0]}
            center
            style={{ pointerEvents: "none", opacity: dimmed ? 0.45 : 1 }}
          >
            {node.isOutfall ? (
              <div className="px-2.5 py-1 rounded-md bg-[#080D13]/88 border border-[#C7AD7D]/45 backdrop-blur-md shadow-lg text-center">
                <span className="block text-[11px] font-semibold text-[#F4F5F2] whitespace-nowrap leading-tight">
                  Receiving Water / Outfall
                </span>
                <span className="block text-[9px] text-[#C7AD7D] whitespace-nowrap leading-tight mt-0.5">
                  MUM-OUT-01 · Illustrative
                </span>
              </div>
            ) : hovered && !selected ? (
              <div className="px-2.5 py-1.5 rounded-lg bg-[#080D13]/94 border border-white/18 backdrop-blur-md shadow-xl min-w-[144px]">
                <div className="flex items-center justify-between gap-2.5">
                  <span className="font-mono text-[11px] font-medium text-[#65CFC0]">{node.locationId}</span>
                  {risk && (
                    <span className="font-mono text-[11px] font-semibold tabular-nums" style={{ color: colorHex }}>
                      {risk.totalScore.toFixed(1)} · {risk.category.toUpperCase()}
                    </span>
                  )}
                </div>
                <p className="text-xs font-medium text-[#F4F5F2] whitespace-nowrap mt-0.5">{node.name}</p>
              </div>
            ) : (
              <div
                className={`px-2 py-0.5 rounded-md border backdrop-blur-md shadow-sm flex items-center gap-1.5 whitespace-nowrap ${
                  selected
                    ? "bg-[#111A23]/95 border-[#65CFC0]/55"
                    : "bg-[#080D13]/82 border-white/12"
                }`}
              >
                <span
                  className="w-1.5 h-1.5 rounded-full shrink-0"
                  style={{ backgroundColor: colorHex }}
                />
                <span className="font-mono text-[10px] font-medium text-[#F4F5F2]">{shortStationCode}</span>
                <span className="text-[10px] text-[#A4B0B8]">{node.shortLabel.split(" ")[0]}</span>
                {risk && (
                  <span className="font-mono text-[10px] font-semibold tabular-nums" style={{ color: colorHex }}>
                    {risk.totalScore.toFixed(0)}
                  </span>
                )}
              </div>
            )}
          </Html>
        </group>
      )}
    </group>
  );
}

function CameraRig({
  selectedId,
  viewContext,
  cameraPreset,
  paused,
  reducedMotion,
  resetNonce,
  onManualCameraControl,
  onInteractionReady,
}: {
  selectedId: string | null;
  viewContext: ViewContextMode;
  cameraPreset: CameraPreset;
  paused: boolean;
  reducedMotion: boolean;
  resetNonce: number;
  onManualCameraControl?: () => void;
  onInteractionReady?: () => void;
}) {
  const controlsRef = useRef<OrbitControlsImpl>(null);
  const introDoneRef = useRef(false);
  const userInteractingRef = useRef(false);
  const transitioningRef = useRef(true);
  const transitionGoalCamRef = useRef(OVERVIEW_CAMERA_TOPOLOGY.clone());
  const transitionGoalTargetRef = useRef(OVERVIEW_TARGET_TOPOLOGY.clone());
  const readyNotifiedRef = useRef(false);

  const selectedNode = useMemo(
    () => CATCHMENT_NODES.find((n) => n.id === selectedId) ?? null,
    [selectedId]
  );

  useEffect(() => {
    const controls = controlsRef.current;
    if (controls) {
      if (reducedMotion) {
        const cam = viewContext === "geographic" ? OVERVIEW_CAMERA_GEOGRAPHIC : OVERVIEW_CAMERA_TOPOLOGY;
        const tgt = viewContext === "geographic" ? OVERVIEW_TARGET_GEOGRAPHIC : OVERVIEW_TARGET_TOPOLOGY;
        controls.object.position.copy(cam);
        controls.target.copy(tgt);
        controls.update();
        introDoneRef.current = true;
        transitioningRef.current = false;
      } else {
        controls.object.position.copy(INTRO_START_CAMERA);
        controls.target.copy(OVERVIEW_TARGET_TOPOLOGY);
        controls.update();
      }
    }
    if (!readyNotifiedRef.current && onInteractionReady) {
      readyNotifiedRef.current = true;
      onInteractionReady();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (cameraPreset === "flow") {
      transitionGoalCamRef.current.copy(FOLLOW_FLOW_CAMERA);
      transitionGoalTargetRef.current.copy(FOLLOW_FLOW_TARGET);
    } else if (cameraPreset === "outfall") {
      transitionGoalCamRef.current.copy(VIEW_OUTFALL_CAMERA);
      transitionGoalTargetRef.current.copy(VIEW_OUTFALL_TARGET);
    } else if (selectedNode && cameraPreset === "station") {
      const [gx, gy, gz] = getNodeGroundPosition(selectedNode);
      transitionGoalTargetRef.current.set(gx, gy + 0.14, gz);
      const offset =
        viewContext === "geographic"
          ? new THREE.Vector3(-1.75, 1.7, 2.45)
          : new THREE.Vector3(1.85, 1.75, 2.45);
      transitionGoalCamRef.current.set(gx + offset.x, gy + offset.y, gz + offset.z);
    } else {
      transitionGoalCamRef.current.copy(
        viewContext === "geographic" ? OVERVIEW_CAMERA_GEOGRAPHIC : OVERVIEW_CAMERA_TOPOLOGY
      );
      transitionGoalTargetRef.current.copy(
        viewContext === "geographic" ? OVERVIEW_TARGET_GEOGRAPHIC : OVERVIEW_TARGET_TOPOLOGY
      );
    }
    transitioningRef.current = true;

    const controls = controlsRef.current;
    if (reducedMotion && controls) {
      controls.object.position.copy(transitionGoalCamRef.current);
      controls.target.copy(transitionGoalTargetRef.current);
      controls.update();
      transitioningRef.current = false;
    }
  }, [selectedNode, viewContext, cameraPreset, resetNonce, reducedMotion]);

  useFrame(({ camera, clock }, delta) => {
    const controls = controlsRef.current;
    if (!controls) return;

    if (transitioningRef.current && !userInteractingRef.current) {
      const alpha = Math.min(1, delta * (introDoneRef.current ? 4.4 : 2.6));
      camera.position.lerp(transitionGoalCamRef.current, alpha);
      controls.target.lerp(transitionGoalTargetRef.current, alpha);
      controls.update();

      if (
        camera.position.distanceTo(transitionGoalCamRef.current) < 0.035 &&
        controls.target.distanceTo(transitionGoalTargetRef.current) < 0.03
      ) {
        introDoneRef.current = true;
        transitioningRef.current = false;
      }
      return;
    }

    // Gentle restrained idle motion ONLY on overview when animation is enabled
    if (
      !paused &&
      !reducedMotion &&
      !userInteractingRef.current &&
      cameraPreset === "overview" &&
      !selectedNode
    ) {
      const t = clock.getElapsedTime();
      const baseCam =
        viewContext === "geographic" ? OVERVIEW_CAMERA_GEOGRAPHIC : OVERVIEW_CAMERA_TOPOLOGY;
      const driftX = Math.sin(t * 0.1) * 0.24;
      const driftZ = Math.cos(t * 0.08) * 0.14;
      camera.position.x = THREE.MathUtils.lerp(camera.position.x, baseCam.x + driftX, delta * 0.35);
      camera.position.z = THREE.MathUtils.lerp(camera.position.z, baseCam.z + driftZ, delta * 0.35);
      controls.update();
    }
  });

  return (
    <OrbitControls
      ref={controlsRef}
      enableDamping
      dampingFactor={0.06}
      minDistance={2.2}
      maxDistance={12.5}
      minPolarAngle={0.32}
      maxPolarAngle={1.24}
      enablePan
      panSpeed={0.65}
      rotateSpeed={0.68}
      zoomSpeed={0.88}
      onStart={() => {
        userInteractingRef.current = true;
        transitioningRef.current = false;
        onManualCameraControl?.();
      }}
      onEnd={() => {
        userInteractingRef.current = false;
      }}
    />
  );
}

export function CatchmentSceneContent(props: SceneCanvasProps) {
  const {
    nodeRisks,
    selectedId,
    hoveredId,
    onSelectNode,
    onHoverNode,
    operatingMode,
    viewContext,
    cameraPreset,
    rainfallMmHr,
    flowEnabled,
    riskLayerEnabled,
    paused,
    reducedMotion,
    resetNonce,
    onManualCameraControl,
    onInteractionReady,
  } = props;

  const { albedoMap, roughnessMap, bumpMap, waterBumpMap, aoDiscMap } = useMemo(
    () => createDioramaTextures(),
    []
  );
  const hexPadGeo = useMemo(() => buildChamferedHexPadGeometry(), []);
  const boxDeckGeo = useMemo(() => buildBoxDeckGeometry(), []);

  useEffect(() => {
    return () => {
      albedoMap.dispose();
      roughnessMap.dispose();
      bumpMap.dispose();
      waterBumpMap.dispose();
      aoDiscMap.dispose();
      hexPadGeo.dispose();
      boxDeckGeo.dispose();
    };
  }, [albedoMap, roughnessMap, bumpMap, waterBumpMap, aoDiscMap, hexPadGeo, boxDeckGeo]);

  const keyColor =
    operatingMode === "unexpected"
      ? "#C7D8E4"
      : operatingMode === "forecast"
        ? "#EDEFEB"
        : "#F7F3EA";

  const keyIntensity = operatingMode === "unexpected" ? 1.6 : 1.9;

  return (
    <>
      <color attach="background" args={["#080D13"]} />
      <fog attach="fog" args={["#080D13", 13.5, 27]} />

      <Environment resolution={256} frames={1}>
        <Lightformer
          form="rect"
          intensity={2.2}
          color="#EDF3F5"
          position={[0, 8, -2]}
          rotation={[Math.PI / 2, 0, 0]}
          scale={[12, 6, 1]}
        />
        <Lightformer
          form="rect"
          intensity={1.5}
          color="#DFCAA1"
          position={[7, 5, 5]}
          rotation={[0, -Math.PI / 4, 0]}
          scale={[7, 3.5, 1]}
        />
        <Lightformer
          form="circle"
          intensity={1.25}
          color="#96D0D8"
          position={[-7, 5.5, 3]}
          scale={5}
        />
        <Lightformer
          form="rect"
          intensity={0.65}
          color="#2A3947"
          position={[0, -4, 0]}
          rotation={[-Math.PI / 2, 0, 0]}
          scale={[14, 14, 1]}
        />
      </Environment>

      {/* Architectural environment sky/bounce balance */}
      <hemisphereLight args={["#A8C4D6", "#16202B", 0.78]} />

      {/* Warm neutral architectural key light */}
      <directionalLight
        position={[5.2, 8.8, 5.8]}
        intensity={keyIntensity}
        color={keyColor}
        castShadow
        shadow-mapSize={[1024, 1024]}
        shadow-camera-near={1}
        shadow-camera-far={24}
        shadow-camera-left={-7}
        shadow-camera-right={7}
        shadow-camera-top={7}
        shadow-camera-bottom={-7}
        shadow-bias={-0.0004}
      />

      {/* Cool slate rim fill highlighting titanium hardware bevels */}
      <directionalLight position={[-6.0, 4.4, -5.0]} intensity={0.72} color="#9ACFD7" />

      {/* Localized warm architectural fill over Bay Outfall & coastal wingwalls */}
      <pointLight position={[2.6, 1.85, 2.25]} intensity={1.35} color="#DFC592" distance={7.5} />

      <group>
        <CatchmentTerrain
          operatingMode={operatingMode}
          viewContext={viewContext}
          paused={paused}
          reducedMotion={reducedMotion}
          albedoMap={albedoMap}
          roughnessMap={roughnessMap}
          bumpMap={bumpMap}
          waterBumpMap={waterBumpMap}
        />

        <FlowConduits
          selectedId={selectedId}
          hoveredId={hoveredId}
          operatingMode={operatingMode}
          rainfallMmHr={rainfallMmHr}
          flowEnabled={flowEnabled}
          riskLayerEnabled={riskLayerEnabled}
          nodeRisks={nodeRisks}
          paused={paused}
          reducedMotion={reducedMotion}
        />

        {CATCHMENT_NODES.map((node, idx) => (
          <StationAssembly3D
            key={node.id}
            node={node}
            risk={nodeRisks.get(node.id)}
            selected={selectedId === node.id}
            hovered={hoveredId === node.id}
            anySelected={selectedId !== null}
            riskLayerEnabled={riskLayerEnabled}
            operatingMode={operatingMode}
            paused={paused}
            reducedMotion={reducedMotion}
            introDelayIndex={idx}
            aoDiscMap={aoDiscMap}
            hexPadGeo={hexPadGeo}
            boxDeckGeo={boxDeckGeo}
            onSelect={(id) => onSelectNode(id)}
            onHover={(id) => onHoverNode(id)}
          />
        ))}
      </group>

      <CameraRig
        selectedId={selectedId}
        viewContext={viewContext}
        cameraPreset={cameraPreset}
        paused={paused}
        reducedMotion={reducedMotion}
        resetNonce={resetNonce}
        onManualCameraControl={onManualCameraControl}
        onInteractionReady={onInteractionReady}
      />
    </>
  );
}
