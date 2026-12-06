"use client";
/* Three owns mutable GPU buffers and camera state, updated only in effects/frame callbacks. */
/* eslint-disable react-hooks/immutability */
import React, { Suspense, useEffect, useMemo, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import {
  Environment,
  OrbitControls,
  useGLTF,
  useTexture,
  AdaptiveDpr,
} from "@react-three/drei";
import type { OrbitControls as OrbitControlsImpl } from "three-stdlib";
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import {
  CATCHMENT_EDGES,
  CATCHMENT_NODES,
  getRiskPaletteColor,
  type CameraPreset,
  type ComputedStationRisk,
} from "@/lib/catchment-twin-data";
import { SceneLabel } from "../SceneLabel";
import {
  BLOCKS,
  buildDistrict,
  landHeight,
  shoreline,
  type MaterialKey,
} from "./DistrictGeometry";

export type DistrictLayer = "environment" | "infrastructure" | "risk";
export const nodePosition = (id: string): THREE.Vector3 => {
  const n = CATCHMENT_NODES.find((n) => n.id === id)!;
  const x = n.position3d[0] * 10,
    z = n.position3d[2] * 10;
  return new THREE.Vector3(x, n.isOutfall ? 0.5 : landHeight(x, z) + 0.18, z);
};

function StreetLights() {
  const { scene } = useGLTF("/assets/flagship/street-lamp/street_lamp_01.gltf");
  const instances = useMemo(
    () => [-40, -15, 10, 40].map((x) => ({ x, object: scene.clone(true) })),
    [scene],
  );
  return (
    <group>
      {instances.map(({ x, object }) => (
        <primitive
          key={x}
          object={object}
          position={[x, 1.8, shoreline(x) - 1.3]}
          rotation={[0, Math.PI / 2, 0]}
          dispose={null}
        />
      ))}
    </group>
  );
}

function ApartmentFacades({ layer }: { layer: DistrictLayer }) {
  const { gl } = useThree();
  useEffect(() => {
    gl.domElement.dataset.facadeReady = "true";
  }, [gl]);
  const { scene } = useGLTF(
    "/assets/flagship/apartment-facade/apartment-facade-v2.gltf",
  );
  const resources = useMemo(() => {
    scene.updateMatrixWorld(true);
    const buckets = new Map<THREE.Material, THREE.BufferGeometry[]>();
    scene.traverse((child) => {
      if (child instanceof THREE.Mesh && !Array.isArray(child.material)) {
        const geometry = child.geometry.clone().applyMatrix4(child.matrixWorld);
        const list = buckets.get(child.material) || [];
        list.push(geometry);
        buckets.set(child.material, list);
      }
    });
    const prototype = new THREE.Group();
    const materials: THREE.Material[] = [],
      geometries: THREE.BufferGeometry[] = [];
    buckets.forEach((parts, source) => {
      const common = Object.keys(parts[0].attributes).filter((key) =>
        parts.every((g) => g.hasAttribute(key)),
      );
      parts.forEach((g) =>
        Object.keys(g.attributes).forEach((key) => {
          if (!common.includes(key)) g.deleteAttribute(key);
        }),
      );
      const material = source.clone();
      material.userData.baseTransparency = {
        transparent: material.transparent,
        opacity: material.opacity,
        depthWrite: material.depthWrite,
      };
      materials.push(material);
      const geometry = mergeGeometries(parts, false);
      if (geometry) {
        parts.forEach((g) => g.dispose());
        geometries.push(geometry);
        const mesh = new THREE.Mesh(geometry, material);
        mesh.castShadow = mesh.receiveShadow = true;
        prototype.add(mesh);
      } else
        parts.forEach((g) => {
          geometries.push(g);
          prototype.add(new THREE.Mesh(g, material));
        });
    });
    return {
      materials,
      geometries,
      instances: BLOCKS.filter((b) => b.type === 2).map((b) => ({
        b,
        object: prototype.clone(true),
      })),
    };
  }, [scene]);
  useEffect(() => {
    resources.materials.forEach((material) => {
      const base = material.userData.baseTransparency;
      material.transparent = layer === "infrastructure" || base.transparent;
      material.opacity =
        layer === "infrastructure"
          ? Math.min(0.23, base.opacity)
          : base.opacity;
      material.depthWrite =
        layer === "infrastructure" ? false : base.depthWrite;
      material.needsUpdate = true;
    });
  }, [resources, layer]);
  useEffect(
    () => () => {
      resources.materials.forEach((m) => m.dispose());
      resources.geometries.forEach((g) => g.dispose());
    },
    [resources],
  );
  const instances = resources.instances;
  return (
    <group>
      {instances.map(({ b, object }) => (
        <primitive
          key={b.x}
          object={object}
          position={[b.x, landHeight(b.x, b.z), b.z + b.d / 2 + 0.45]}
          scale={[b.w / 12, b.h / 15.16, 1]}
          dispose={null}
        />
      ))}
    </group>
  );
}

function DistrictArchitecture({ layer }: { layer: DistrictLayer }) {
  const base = useTexture([
    "/assets/flagship/concrete-color.jpg",
    "/assets/flagship/concrete-normal.jpg",
    "/assets/flagship/concrete-roughness.jpg",
    "/assets/flagship/asphalt_floor-color.jpg",
    "/assets/flagship/asphalt_floor-normal.jpg",
    "/assets/flagship/asphalt_floor-roughness.jpg",
  ]);
  const resources = useMemo(() => {
    const textures = base.map((t, i) => {
      const c = t.clone();
      c.wrapS = c.wrapT = THREE.RepeatWrapping;
      c.repeat.set(i < 3 ? 2 : 12, i < 3 ? 2 : 5);
      c.colorSpace = i % 3 === 0 ? THREE.SRGBColorSpace : THREE.NoColorSpace;
      return c;
    });
    const materials: Record<MaterialKey, THREE.MeshStandardMaterial> = {
      concrete: new THREE.MeshStandardMaterial({
        color: "#e3e4dc",
        map: textures[0],
        normalMap: textures[1],
        normalScale: new THREE.Vector2(0.25, 0.25),
        roughnessMap: textures[2],
        roughness: 0.93,
      }),
      stone: new THREE.MeshStandardMaterial({
        color: "#e7e3d5",
        map: textures[0],
        normalMap: textures[1],
        normalScale: new THREE.Vector2(0.22, 0.22),
        roughness: 0.88,
      }),
      warm: new THREE.MeshStandardMaterial({
        color: "#f0e7d4",
        map: textures[0],
        roughness: 0.88,
      }),
      glass: new THREE.MeshPhysicalMaterial({
        color: "#46656e",
        metalness: 0.12,
        roughness: 0.13,
        clearcoat: 1,
        ior: 1.5,
        envMapIntensity: 1.3,
      }),
      metal: new THREE.MeshStandardMaterial({
        color: "#8b9897",
        metalness: 0.85,
        roughness: 0.38,
      }),
      darkMetal: new THREE.MeshStandardMaterial({
        color: "#333f42",
        metalness: 0.72,
        roughness: 0.48,
      }),
      roof: new THREE.MeshStandardMaterial({
        color: "#715c4c",
        roughness: 0.83,
        metalness: 0.12,
      }),
      road: new THREE.MeshPhysicalMaterial({
        color: "#7f8b91",
        map: textures[3],
        normalMap: textures[4],
        normalScale: new THREE.Vector2(0.4, 0.4),
        roughnessMap: textures[5],
        roughness: 0.52,
        clearcoat: 0.7,
        clearcoatRoughness: 0.18,
      }),
      line: new THREE.MeshStandardMaterial({
        color: "#d1cfc0",
        roughness: 0.75,
      }),
      leaf: new THREE.MeshStandardMaterial({
        color: "#556b40",
        roughness: 0.85,
        side: THREE.DoubleSide,
      }),
      bark: new THREE.MeshStandardMaterial({ color: "#746651", roughness: 1 }),
      soil: new THREE.MeshStandardMaterial({ color: "#363d2b", roughness: 1 }),
    };
    return { textures, materials, meshes: buildDistrict() };
  }, [base]);
  useEffect(() => {
    for (const [key, m] of Object.entries(resources.materials)) {
      const fade =
        layer === "infrastructure" &&
        !["line", "metal", "darkMetal"].includes(key);
      m.transparent = fade;
      m.opacity = fade ? 0.23 : 1;
      m.depthWrite = !fade;
      m.needsUpdate = true;
    }
  }, [layer, resources]);
  useEffect(
    () => () => {
      resources.textures.forEach((t) => t.dispose());
      Object.values(resources.materials).forEach((m) => m.dispose());
      resources.meshes.forEach((m) => m.geometry?.dispose());
    },
    [resources],
  );
  const ground = useMemo(() => {
    const g = new THREE.PlaneGeometry(340, 280, 120, 100);
    g.rotateX(-Math.PI / 2);
    g.translate(0, 0, -80);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++)
      p.setY(i, landHeight(p.getX(i), p.getZ(i)));
    g.computeVertexNormals();
    return g;
  }, []);
  useEffect(() => () => ground.dispose(), [ground]);
  return (
    <group>
      <mesh geometry={ground} receiveShadow>
        <meshStandardMaterial
          color="#59655e"
          roughness={0.94}
          transparent={layer === "infrastructure"}
          opacity={layer === "infrastructure" ? 0.18 : 1}
          depthWrite={layer !== "infrastructure"}
        />
      </mesh>
      {resources.meshes.map(
        ({ key, geometry }) =>
          geometry && (
            <mesh
              key={key}
              geometry={geometry}
              material={resources.materials[key]}
              castShadow
              receiveShadow
            />
          ),
      )}
      <Suspense fallback={null}>
        <ApartmentFacades layer={layer} />
      </Suspense>
      {layer !== "infrastructure" && (
        <Suspense fallback={null}>
          <StreetLights />
        </Suspense>
      )}
    </group>
  );
}

function CoastalWater({ paused }: { paused: boolean }) {
  const time = useRef({ value: 0 });
  const data = useMemo(() => {
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 256;
    const ctx = canvas.getContext("2d")!;
    const pixels = ctx.createImageData(256, 256);
    for (let y = 0; y < 256; y++)
      for (let x = 0; x < 256; x++) {
        const i = (y * 256 + x) * 4;
        pixels.data[i] = 128 + Math.sin(x * 0.22 + y * 0.12) * 24;
        pixels.data[i + 1] = 128 + Math.cos(y * 0.25 + x * 0.07) * 24;
        pixels.data[i + 2] = 250;
        pixels.data[i + 3] = 255;
      }
    ctx.putImageData(pixels, 0, 0);
    const normal = new THREE.CanvasTexture(canvas);
    normal.wrapS = normal.wrapT = THREE.RepeatWrapping;
    normal.repeat.set(60, 50);
    const geometry = new THREE.PlaneGeometry(600, 600, 140, 140);
    geometry.rotateX(-Math.PI / 2);
    const material = new THREE.MeshPhysicalMaterial({
      color: "#35525a",
      roughness: 0.23,
      metalness: 0,
      normalMap: normal,
      normalScale: new THREE.Vector2(0.35, 0.35),
      ior: 1.333,
      clearcoat: 1,
      clearcoatRoughness: 0.18,
      envMapIntensity: 1.45,
    });
    material.onBeforeCompile = (shader) => {
      shader.uniforms.uTime = time.current;
      shader.vertexShader = "uniform float uTime;\n" + shader.vertexShader;
      shader.vertexShader = shader.vertexShader.replace(
        "#include <begin_vertex>",
        `vec3 transformed=vec3(position); transformed.y += sin(position.x*.19+uTime*.6)*.13 + sin(position.z*.24-uTime*.48)*.1;`,
      );
      shader.vertexShader = shader.vertexShader.replace(
        "#include <beginnormal_vertex>",
        `vec3 objectNormal=normalize(vec3(-.0247*cos(position.x*.19+uTime*.6),1.,-.024*cos(position.z*.24-uTime*.48)));`,
      );
    };
    return { normal, geometry, material };
  }, []);
  useFrame((_, delta) => {
    if (!paused) {
      time.current.value += Math.min(delta, 0.05);
      data.normal.offset.set(
        time.current.value * 0.005,
        time.current.value * 0.008,
      );
    }
  });
  useEffect(
    () => () => {
      data.geometry.dispose();
      data.material.dispose();
      data.normal.dispose();
    },
    [data],
  );
  return (
    <mesh
      position={[0, -0.08, 85]}
      geometry={data.geometry}
      material={data.material}
      receiveShadow
    />
  );
}

function Weather({
  paused,
  intensity,
}: {
  paused: boolean;
  intensity: number;
}) {
  const rain = useRef<THREE.InstancedMesh>(null),
    splashes = useRef<THREE.InstancedMesh>(null),
    clock = useRef(0);
  const dummy = useMemo(() => new THREE.Object3D(), []);
  const particles = useMemo(
    () =>
      Array.from({ length: 480 }, (_, i) => {
        const x = ((i * 37.31) % 130) - 65,
          z = ((i * 17.13) % 105) - 55;
        const building = BLOCKS.find(
          (b) => Math.abs(x - b.x) < b.w / 2 && Math.abs(z - b.z) < b.d / 2,
        );
        return {
          x,
          z,
          floor: building
            ? landHeight(x, z) + building.h
            : Math.max(0.1, landHeight(x, z)),
          phase: ((i * 17) % 79) / 79,
        };
      }),
    [],
  );
  useFrame((_, delta) => {
    if (!paused) clock.current += Math.min(delta, 0.05);
    const t = clock.current;
    const count = Math.round(480 * Math.min(1, intensity / 45));
    if (rain.current) {
      rain.current.count = count;
      particles.forEach((p, i) => {
        const phase = (p.phase + t * 0.45) % 1;
        dummy.position.set(
          p.x + phase * 1.4,
          p.floor + (1 - phase) * 32,
          p.z + phase * 0.5,
        );
        dummy.rotation.set(0.035, 0, -0.045);
        dummy.scale.set(0.014, 0.22 + ((i % 5) / 5) * 0.22, 0.014);
        dummy.updateMatrix();
        rain.current!.setMatrixAt(i, dummy.matrix);
      });
      rain.current.instanceMatrix.needsUpdate = true;
    }
    if (splashes.current) {
      splashes.current.count = intensity > 0 ? 40 : 0;
      for (let i = 0; i < 40; i++) {
        const p = particles[i * 11],
          phase = (t * 0.75 + p.phase) % 1;
        dummy.position.set(p.x, p.floor + 0.035, p.z);
        dummy.rotation.set(-Math.PI / 2, 0, 0);
        dummy.scale.setScalar(0.03 + phase * 0.28);
        dummy.updateMatrix();
        splashes.current.setMatrixAt(i, dummy.matrix);
      }
      splashes.current.instanceMatrix.needsUpdate = true;
    }
  });
  return (
    <group>
      <instancedMesh
        ref={rain}
        args={[undefined, undefined, 480]}
        frustumCulled={false}
      >
        <boxGeometry args={[1, 1, 1]} />
        <meshBasicMaterial
          color="#b5ced2"
          transparent
          opacity={0.25}
          depthWrite={false}
        />
      </instancedMesh>
      <instancedMesh
        ref={splashes}
        args={[undefined, undefined, 40]}
        frustumCulled={false}
      >
        <ringGeometry args={[0.85, 1, 12]} />
        <meshBasicMaterial
          color="#c4d2cc"
          transparent
          opacity={0.13}
          depthWrite={false}
          side={THREE.DoubleSide}
        />
      </instancedMesh>
    </group>
  );
}

function channelRibbon(curve: THREE.CatmullRomCurve3, width: number) {
  const vertices: number[] = [],
    indices: number[] = [],
    uv: number[] = [];
  for (let i = 0; i <= 60; i++) {
    const t = i / 60,
      p = curve.getPoint(t),
      d = curve.getTangent(t);
    for (const side of [-1, 1]) {
      vertices.push(
        p.x - d.z * width * side,
        p.y + 0.02,
        p.z + d.x * width * side,
      );
      uv.push(side === -1 ? 0 : 1, t * 20);
    }
    if (i < 60) {
      const k = i * 2;
      indices.push(k, k + 1, k + 2, k + 1, k + 3, k + 2);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(vertices, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(indices);
  g.computeVertexNormals();
  return g;
}

function DrainNetwork({
  layer,
  selected,
  paused,
  flowEnabled,
}: {
  layer: DistrictLayer;
  selected: string | null;
  paused: boolean;
  flowEnabled: boolean;
}) {
  const ticks = useRef<THREE.InstancedMesh>(null),
    time = useRef(0),
    dummy = useMemo(() => new THREE.Object3D(), []);
  const paths = useMemo(
    () =>
      CATCHMENT_EDGES.map((edge) => {
        const a = nodePosition(edge.fromId),
          b = nodePosition(edge.toId);
        const mid = a.clone().lerp(b, 0.5);
        mid.x += (edge.tier === "direct" ? -1 : 1) * 1.1;
        const route = new THREE.CatmullRomCurve3([a, mid, b]);
        const routePoints = route.getPoints(35).map((p) => {
          p.y =
            p.z > shoreline(p.x) - 1
              ? Math.max(0.25, 1.83 - (p.z - shoreline(p.x) + 1) * 0.7)
              : landHeight(p.x, p.z) + 0.19;
          return p;
        });
        const curve = new THREE.CatmullRomCurve3(routePoints);
        const bed = channelRibbon(curve, edge.tier === "trunk" ? 0.52 : 0.4);
        const banks = [-1, 1].map((side) => {
          const p = curve.getPoints(40);
          p.forEach((v, i) => {
            const tangent = curve.getTangent(i / 40);
            v.x += -tangent.z * side * 0.7;
            v.z += tangent.x * side * 0.7;
            v.y += 0.12;
          });
          return new THREE.TubeGeometry(
            new THREE.CatmullRomCurve3(p),
            40,
            0.14,
            4,
            false,
          );
        });
        const pipeCurve = new THREE.CatmullRomCurve3([
          a.clone().add(new THREE.Vector3(0, -2, 0)),
          mid.clone().add(new THREE.Vector3(0, -2, 0)),
          b.clone().add(new THREE.Vector3(0, -1, 0)),
        ]);
        return {
          edge,
          curve,
          bed,
          banks,
          pipe: new THREE.TubeGeometry(pipeCurve, 40, 0.56, 12, false),
        };
      }),
    [],
  );
  useEffect(
    () => () =>
      paths.forEach((p) => {
        p.bed.dispose();
        p.banks.forEach((b) => b.dispose());
        p.pipe.dispose();
      }),
    [paths],
  );
  useFrame((_, delta) => {
    if (!paused) time.current += Math.min(delta, 0.05);
    if (!ticks.current) return;
    ticks.current.count = flowEnabled ? paths.length * 14 : 0;
    paths.forEach((p, k) => {
      for (let i = 0; i < 14; i++) {
        const t = (i / 14 + time.current * 0.035) % 1,
          pos = p.curve.getPoint(t);
        dummy.position.copy(pos).add(new THREE.Vector3(0, 0.05, 0));
        dummy.scale.set(0.12, 0.035, 0.18);
        dummy.rotation.set(0, 0, 0);
        dummy.updateMatrix();
        ticks.current!.setMatrixAt(k * 14 + i, dummy.matrix);
      }
    });
    ticks.current.instanceMatrix.needsUpdate = true;
  });
  return (
    <group>
      {paths.map((p) => {
        const active =
          !selected || p.edge.fromId === selected || p.edge.toId === selected;
        return (
          <group key={p.edge.id} userData={{ connection: p.edge.id }}>
            <mesh geometry={p.bed}>
              <meshPhysicalMaterial
                color={active ? "#315053" : "#445052"}
                roughness={0.3}
                clearcoat={0.65}
                side={THREE.DoubleSide}
              />
            </mesh>
            {p.banks.map((g, i) => (
              <mesh key={i} geometry={g} castShadow>
                <meshStandardMaterial color="#a1aaa4" roughness={0.85} />
              </mesh>
            ))}
            {layer === "infrastructure" && (
              <mesh geometry={p.pipe}>
                <meshStandardMaterial
                  color={active ? "#aaa997" : "#677578"}
                  roughness={0.8}
                />
              </mesh>
            )}
          </group>
        );
      })}
      <instancedMesh
        ref={ticks}
        args={[undefined, undefined, paths.length * 14]}
        frustumCulled={false}
      >
        <sphereGeometry args={[1, 5, 4]} />
        <meshBasicMaterial color="#a7c2b8" transparent opacity={0.5} />
      </instancedMesh>
      {/* Concrete headwall and real culvert aperture at the existing outfall endpoint. */}
      <group position={[22.5, 0.45, 18]}>
        <mesh position={[0, 0.25, 0]}>
          <boxGeometry args={[4.5, 2.2, 1.4]} />
          <meshStandardMaterial color="#8e9995" roughness={0.9} />
        </mesh>
        <mesh position={[0, 0.12, 0.72]} rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.85, 0.85, 0.04, 28]} />
          <meshStandardMaterial color="#152d34" roughness={0.9} />
        </mesh>
        <mesh position={[0, -0.35, 2]} rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[2.1, 4]} />
          <meshPhysicalMaterial
            color="#8aaba8"
            transparent
            opacity={0.3}
            roughness={0.3}
            depthWrite={false}
          />
        </mesh>
      </group>
    </group>
  );
}

function StationMarkers({
  selected,
  layer,
  risks,
  onSelect,
  onHover,
}: {
  selected: string | null;
  layer: DistrictLayer;
  risks?: Map<string, ComputedStationRisk>;
  onSelect?: (id: string | null) => void;
  onHover?: (id: string | null) => void;
}) {
  return (
    <group>
      {CATCHMENT_NODES.map((n) => {
        const p = nodePosition(n.id),
          risk = risks?.get(n.id),
          active = selected === n.id,
          color =
            layer === "risk"
              ? getRiskPaletteColor(
                  risk?.category,
                  n.isOutfall,
                  n.nodeType === "junction",
                )
              : active
                ? "#83c8b8"
                : "#d4c19a";
        return (
          <group key={n.id} position={p}>
            {!n.isOutfall && (
              <group>
                <mesh position={[0, 0.12, 0]} receiveShadow>
                  <boxGeometry args={[1.8, 0.22, 1.4]} />
                  <meshStandardMaterial color="#7f8b89" roughness={0.88} />
                </mesh>
                {Array.from({ length: 10 }, (_, i) => (
                  <mesh key={i} position={[-0.76 + i * 0.17, 0.25, 0]}>
                    <boxGeometry args={[0.07, 0.06, 1.25]} />
                    <meshStandardMaterial
                      color="#3a484c"
                      metalness={0.75}
                      roughness={0.55}
                    />
                  </mesh>
                ))}
              </group>
            )}
            <mesh
              rotation={[-Math.PI / 2, 0, 0]}
              position={[0, 0.36, 0]}
              onClick={(e) => {
                e.stopPropagation();
                onSelect?.(n.id);
              }}
              onPointerOver={(e) => {
                e.stopPropagation();
                onHover?.(n.id);
                document.body.style.cursor = "pointer";
              }}
              onPointerOut={() => {
                onHover?.(null);
                document.body.style.cursor = "";
              }}
            >
              <ringGeometry
                args={[active ? 1.35 : 0.95, active ? 1.5 : 1.04, 48]}
              />
              <meshStandardMaterial
                color={color}
                emissive={color}
                emissiveIntensity={layer === "risk" ? 0.2 : 0.05}
                metalness={0.6}
                roughness={0.3}
                side={THREE.DoubleSide}
              />
            </mesh>
            <mesh
              visible={false}
              onClick={(e) => {
                e.stopPropagation();
                onSelect?.(n.id);
              }}
            >
              <sphereGeometry args={[2, 12, 8]} />
              <meshBasicMaterial />
            </mesh>
            <SceneLabel position={[0, active ? 4.2 : 3.4, 0]} center>
              <button
                className={`district-label ${active ? "is-selected" : ""}`}
                onClick={() => onSelect?.(n.id)}
                style={
                  {
                    pointerEvents: "auto",
                    "--marker-color": color,
                  } as React.CSSProperties
                }
              >
                <span />
                {n.locationId.replace("MUM-", "")}
                {layer === "risk" && n.isMonitored && risk && (
                  <b>{Math.round(risk.totalScore)}</b>
                )}
              </button>
            </SceneLabel>
          </group>
        );
      })}
    </group>
  );
}

export function DistrictCamera({
  hero = false,
  paused,
  preset = "overview",
  selected = null,
  reset = 0,
  onManual,
  onReady,
}: {
  hero?: boolean;
  paused: boolean;
  preset?: CameraPreset;
  selected?: string | null;
  reset?: number;
  onManual?: () => void;
  onReady?: () => void;
}) {
  const controls = useRef<OrbitControlsImpl>(null),
    manual = useRef(false),
    moving = useRef(true),
    elapsed = useRef(0),
    goal = useRef(new THREE.Vector3()),
    target = useRef(new THREE.Vector3());
  const { size, camera, invalidate, performance } = useThree();
  const pausedRef = useRef(paused);
  useEffect(() => {
    pausedRef.current = paused;
  }, [paused]);
  useEffect(() => {
    const aspect = size.width / size.height;
    if (preset === "station" && selected) {
      target.current.copy(nodePosition(selected));
      goal.current.copy(target.current).add(new THREE.Vector3(19, 17, 26));
    } else if (preset === "outfall") {
      target.current.set(22, 2, 17);
      goal.current.set(44, 13, 47);
    } else if (preset === "flow") {
      target.current.set(0, 2, -3);
      goal.current.set(12, 60, 64);
    } else {
      target.current.set(hero ? 2 : 0, hero ? 4 : 1, hero ? -11 : -5);
      const k = hero
        ? Math.max(0.88, 1.05 / aspect)
        : Math.max(1, 1.35 / aspect);
      goal.current.set(
        (hero ? 62 : 64) * k,
        (hero ? 28 : 74) * k,
        (hero ? 85 : 99) * k,
      );
      if (!hero && aspect < 0.95) goal.current.set(12, 112, 87);
    }
    manual.current = false;
    moving.current = true;
    if (pausedRef.current) {
      camera.position.copy(goal.current);
      controls.current?.target.copy(target.current);
      controls.current?.update();
      moving.current = false;
    }
    invalidate();
    onReady?.();
  }, [
    size.width,
    size.height,
    preset,
    selected,
    reset,
    hero,
    camera,
    invalidate,
    onReady,
  ]);
  useFrame((state, delta) => {
    if (!controls.current) return;
    if (pausedRef.current) {
      moving.current = false;
      return;
    }
    if (moving.current && !manual.current) {
      camera.position.lerp(goal.current, 1 - Math.exp(-delta * 2.4));
      controls.current.target.lerp(target.current, 1 - Math.exp(-delta * 2.4));
      controls.current.update();
      if (camera.position.distanceTo(goal.current) < 0.08)
        moving.current = false;
      state.invalidate();
    } else if (hero && !paused && !manual.current) {
      elapsed.current += delta;
      camera.position.x =
        goal.current.x +
        Math.sin(elapsed.current * 0.08) * 1.2 +
        state.pointer.x * 0.45;
      camera.position.y = goal.current.y + state.pointer.y * 0.2;
      controls.current.update();
    }
  });
  return (
    <OrbitControls
      ref={controls}
      enableDamping={!paused}
      dampingFactor={0.07}
      minDistance={14}
      maxDistance={260}
      maxPolarAngle={Math.PI * 0.465}
      minPolarAngle={0.2}
      enablePan={!hero}
      rotateSpeed={0.5}
      zoomSpeed={0.6}
      onChange={() => {
        if (manual.current) performance.regress();
      }}
      onStart={() => {
        performance.regress();
        manual.current = true;
        moving.current = false;
        onManual?.();
      }}
    />
  );
}

function DistrictTelemetry() {
  const { gl } = useThree();
  const last = useRef(0);
  useFrame(({ camera, clock }) => {
    if (clock.elapsedTime - last.current < 0.2) return;
    last.current = clock.elapsedTime;
    gl.domElement.dataset.camera = camera.position
      .toArray()
      .map((n) => n.toFixed(2))
      .join(",");
    gl.domElement.dataset.triangles = String(gl.info.render.triangles);
  });
  useEffect(() => {
    gl.domElement.dataset.networkEdges = JSON.stringify(
      CATCHMENT_EDGES.map((e) => e.id),
    );
  }, [gl]);
  return null;
}
function LitterDetail() {
  return (
    <group position={[-17.5, 1.95, 14.5]}>
      {Array.from({ length: 14 }, (_, i) => (
        <mesh
          key={i}
          position={[Math.sin(i * 13) * 1.4, 0.035, Math.cos(i * 7) * 0.4]}
          rotation={[0, i * 0.7, 0]}
        >
          <boxGeometry args={[0.12 + (i % 3) * 0.04, 0.035, 0.08]} />
          <meshStandardMaterial
            color={
              i % 3 === 0 ? "#b3c0be" : i % 3 === 1 ? "#8b795d" : "#798d93"
            }
            roughness={0.8}
          />
        </mesh>
      ))}
    </group>
  );
}

export function CoastalDistrict({
  paused = false,
  rainfall = 18,
  layer = "environment",
  selected = null,
  risks,
  onSelect,
  onHover,
  markers = false,
  flowEnabled = true,
}: {
  paused?: boolean;
  rainfall?: number;
  layer?: DistrictLayer;
  selected?: string | null;
  risks?: Map<string, ComputedStationRisk>;
  onSelect?: (id: string | null) => void;
  onHover?: (id: string | null) => void;
  markers?: boolean;
  flowEnabled?: boolean;
}) {
  return (
    <>
      <color attach="background" args={["#82959e"]} />
      <fog attach="fog" args={["#82959e", 110, 270]} />
      <hemisphereLight args={["#c5d6df", "#6c7165", 1.3]} />
      <directionalLight
        position={[-45, 85, 35]}
        intensity={2.1}
        color="#e6f0f3"
        castShadow
        shadow-mapSize={[2048, 2048]}
        shadow-camera-left={-95}
        shadow-camera-right={95}
        shadow-camera-top={90}
        shadow-camera-bottom={-90}
        shadow-camera-far={250}
        shadow-bias={-0.0004}
        shadow-normalBias={0.06}
      />
      <Suspense fallback={null}>
        <Environment
          files="/assets/flagship/cannon_1k.hdr"
          environmentIntensity={0.85}
        />
      </Suspense>
      <Suspense fallback={null}>
        <DistrictArchitecture layer={layer} />
      </Suspense>
      <CoastalWater paused={paused} />
      <DrainNetwork
        layer={layer}
        selected={selected}
        paused={paused}
        flowEnabled={flowEnabled}
      />
      <Weather paused={paused} intensity={rainfall} />
      {markers && (
        <StationMarkers
          selected={selected}
          layer={layer}
          risks={risks}
          onSelect={onSelect}
          onHover={onHover}
        />
      )}
      <LitterDetail />
      <DistrictTelemetry />
      <AdaptiveDpr pixelated />
    </>
  );
}
