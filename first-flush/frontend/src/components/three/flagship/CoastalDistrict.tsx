"use client";
/* Three owns mutable GPU buffers and camera state, updated only in effects/frame callbacks. */
/* eslint-disable react-hooks/immutability */
import React, { Suspense, useEffect, useMemo, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import {
  AdaptiveDpr,
  OrbitControls,
  useGLTF,
  useTexture,
} from "@react-three/drei";
import { LocalEnvironment } from "./LocalEnvironment";
import type { OrbitControls as OrbitControlsImpl } from "three-stdlib";
import * as THREE from "three";
import { RendererLifecycle } from "./RendererLifecycle";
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
import {
  AtmosphereSkyDome,
  CoastalWaterSurface,
  RainfallAndRipples,
} from "./WaterAndWeather";

export type DistrictLayer = "environment" | "infrastructure" | "risk";

export const nodePosition = (id: string): THREE.Vector3 => {
  const n = CATCHMENT_NODES.find((node) => node.id === id)!;
  const x = n.position3d[0] * 10;
  const z = n.position3d[2] * 10;
  return new THREE.Vector3(x, n.isOutfall ? 0.5 : landHeight(x, z) + 0.18, z);
};

/** A scanned CC0 coastal tree, optimized to 49k triangles and instanced per material. */
function CoastalTrees({
  layer,
  lowPower = false,
}: {
  layer: DistrictLayer;
  lowPower?: boolean;
}) {
  const { scene } = useGLTF("/assets/flagship/coastal-tree/coastal-tree.gltf");
  const resources = useMemo(() => {
    scene.updateMatrixWorld(true);
    const prototypes: Array<{geometry: THREE.BufferGeometry; material: THREE.MeshStandardMaterial}> = [];
    scene.traverse(child => {
      if (child instanceof THREE.Mesh) {
        const geometry = child.geometry.clone().applyMatrix4(child.matrixWorld);
        const source = Array.isArray(child.material) ? child.material[0] : child.material;
        const material = source.clone() as THREE.MeshStandardMaterial;
        material.transparent = false; material.alphaTest = .2; material.roughness = .9;
        material.alphaToCoverage = true;
        if(material.name.includes("leaves")) material.color.set("#A8BC83");
        prototypes.push({geometry, material});
      }
    });
    return prototypes;
  }, [scene]);
  const placements = useMemo(() => {
    const promenade = (lowPower ? [-48, -18, 15, 48] : [-62,-51,-40,-29,-18,-7,4,15,26,37,48,59]).map(x=>[x,11,0,2.25]);
    if (lowPower) return promenade;
    return [
      ...promenade,
      ...[[-59,-23],[-3,-31],[40,-20],[16,-52],[-30,-57],[-52,-40],[-5,-58],[37,-57],[56,-8],[-23,-15],[16,-18],[8,-4]].map(([x,z])=>[x,z,0,2.5]),
      ...BLOCKS.filter(b=>b.type!==1&&b.type!==3).map(b=>[b.x-b.w*.25,b.z,b.h+.6,1.2]),
    ];
  }, [lowPower]);
  useEffect(() => {
    resources.forEach(({material}) => {
      material.transparent = layer === "infrastructure";
      material.opacity = layer === "infrastructure" ? .12 : 1;
      material.depthWrite = layer !== "infrastructure";
      material.needsUpdate = true;
    });
  }, [layer, resources]);
  useEffect(() => () => resources.forEach(p => { p.geometry.dispose(); p.material.dispose(); }), [resources]);
  return <group>{resources.map((p,index) => <instancedMesh key={index} args={[p.geometry,p.material,placements.length]} castShadow={!lowPower} receiveShadow={!lowPower} ref={mesh => {
    if (!mesh) return;
    const dummy = new THREE.Object3D();
    placements.forEach(([x,z,height,scale],i) => {
      dummy.position.set(x,landHeight(x,z)+height,z); dummy.rotation.set(0,i*1.7,0); dummy.scale.setScalar(scale+(i%3)*.12); dummy.updateMatrix(); mesh.setMatrixAt(i,dummy.matrix);
    });
    mesh.instanceMatrix.needsUpdate = true;
  }}/>)}</group>;
}

function StreetLights() {
  const { scene } = useGLTF("/assets/flagship/street-lamp/street_lamp_01.gltf");
  const instances = useMemo(
    () => [-40, -15, 10, 40].map((x) => ({ x, object: scene.clone(true) })),
    [scene],
  );
  return (
    <group>
      {instances.map(({ x, object }) => {
        const z = shoreline(x) - 1.3;
        return (
          <group key={x} position={[x, 1.8, z]} rotation={[0, Math.PI / 2, 0]}>
            <primitive object={object} dispose={null} />
            {/* Subtle warm-silver blue-hour luminaire glow */}
            <mesh position={[0.45, 5.1, 0]}>
              <sphereGeometry args={[0.16, 12, 10]} />
              <meshBasicMaterial color="#E6F1FA" />
            </mesh>
          </group>
        );
      })}
    </group>
  );
}

/**
 * CC0 botanical shrubs (shrub_02_1k.gltf) split per node and centered cleanly in planter beds.
 */
function CoastalShrubs({ layer }: { layer: DistrictLayer }) {
  const { scene } = useGLTF("/assets/flagship/shrub-02/shrub_02_1k.gltf");

  const resources = useMemo(() => {
    const prototypes: Array<{ geometry: THREE.BufferGeometry; material: THREE.Material }> = [];
    const materials: THREE.Material[] = [];

    scene.traverse((child) => {
      if (child instanceof THREE.Mesh && !Array.isArray(child.material)) {
        const geom = child.geometry.clone();
        geom.computeBoundingBox();
        const box = geom.boundingBox;
        if (box) {
          const cx = (box.min.x + box.max.x) * 0.5;
          const cz = (box.min.z + box.max.z) * 0.5;
          geom.translate(-cx, -box.min.y, -cz);
        }
        const mat = child.material.clone();
        mat.userData.baseTransparency = {
          transparent: mat.transparent,
          opacity: mat.opacity,
          depthWrite: mat.depthWrite,
        };
        materials.push(mat);
        prototypes.push({ geometry: geom, material: mat });
      }
    });

    const placements: Array<{
      x: number;
      y: number;
      z: number;
      variant: number;
      scale: number;
      rotY: number;
    }> = [];

    const spots = [
      [-55, 11],
      [-38, 10],
      [-22, 11],
      [-4, 11],
      [12, 12],
      [37, 12],
      [53, 11],
      [-38, -18],
      [44, -14],
    ];

    spots.forEach(([x, z], idx) => {
      const y = landHeight(x, z) + 0.14;
      placements.push({
        x,
        y,
        z,
        variant: idx % Math.max(1, prototypes.length),
        scale: 2.4 + ((idx * 19) % 5) * 0.2,
        rotY: (idx * 1.17) % (Math.PI * 2),
      });
    });

    return { prototypes, materials, placements };
  }, [scene]);

  useEffect(() => {
    const fade = layer === "infrastructure";
    resources.materials.forEach((m) => {
      const base = m.userData.baseTransparency;
      m.transparent = fade || base.transparent;
      m.opacity = fade ? Math.min(0.2, base.opacity) : base.opacity;
      m.depthWrite = fade ? false : base.depthWrite;
      m.needsUpdate = true;
    });
  }, [layer, resources]);

  useEffect(
    () => () => {
      resources.prototypes.forEach((p) => p.geometry.dispose());
      resources.materials.forEach((m) => m.dispose());
    },
    [resources],
  );

  const grouped = useMemo(() => {
    const byVariant = new Map<number, typeof resources.placements>();
    for (const p of resources.placements) {
      const list = byVariant.get(p.variant) || [];
      list.push(p);
      byVariant.set(p.variant, list);
    }
    return Array.from(byVariant.entries()).map(([variant, items]) => ({
      proto: resources.prototypes[variant],
      items,
    }));
  }, [resources]);

  if (resources.prototypes.length === 0) return null;

  return (
    <group>
      {grouped.map(({ proto, items }, gIdx) => (
        <instancedMesh
          key={gIdx}
          args={[proto.geometry, proto.material, items.length]}
          castShadow
          receiveShadow
          ref={(mesh) => {
            if (!mesh) return;
            const dummy = new THREE.Object3D();
            items.forEach((p, idx) => {
              dummy.position.set(p.x, p.y, p.z);
              dummy.rotation.set(0, p.rotY, 0);
              dummy.scale.setScalar(p.scale);
              dummy.updateMatrix();
              mesh.setMatrixAt(idx, dummy.matrix);
            });
            mesh.instanceMatrix.needsUpdate = true;
          }}
        />
      ))}
    </group>
  );
}

/**
 * CC0 modular waterfront promenade benches (modular_street_seating_1k.gltf),
 * filtered strictly to assembled bench nodes and excluding spare kit parts.
 */
function PromenadeSeating({ layer }: { layer: DistrictLayer }) {
  const { scene } = useGLTF("/assets/flagship/street-seating/modular_street_seating_1k.gltf");

  const resources = useMemo(() => {
    const allowed = new Set([
      "crossbar",
      "legs_double",
      "legs_single",
      "suspended_support_01",
      "suspended_support_02",
      "back_support_r",
      "back_support_l",
      "arm_rest_01",
      "arm_rest_02",
      "seat",
      "seat_back",
    ]);

    scene.updateMatrixWorld(true);
    const prototype = new THREE.Group();
    const materials: THREE.Material[] = [];
    const geometries: THREE.BufferGeometry[] = [];
    const bounds = new THREE.Box3();

    scene.traverse((child) => {
      if (child instanceof THREE.Mesh && allowed.has(child.name)) {
        const geom = child.geometry.clone().applyMatrix4(child.matrixWorld);
        geometries.push(geom);
        const srcMat = Array.isArray(child.material) ? child.material[0] : child.material;
        const mat = srcMat.clone();
        mat.userData.baseTransparency = {
          transparent: mat.transparent,
          opacity: mat.opacity,
          depthWrite: mat.depthWrite,
        };
        materials.push(mat);
        const mesh = new THREE.Mesh(geom, mat);
        mesh.castShadow = mesh.receiveShadow = true;
        prototype.add(mesh);
        bounds.expandByObject(mesh);
      }
    });

    if (!bounds.isEmpty()) {
      const center = new THREE.Vector3();
      bounds.getCenter(center);
      prototype.children.forEach((child) => {
        child.position.set(-center.x, -bounds.min.y, -center.z);
      });
    }

    const benches = [-47, -28, -8, 9, 39, 58].map((x) => {
      const z = shoreline(x) - 2.35;
      const angle = -Math.atan(shoreline(x + 1) - shoreline(x));
      return {
        x,
        z,
        y: landHeight(x, z) + 0.05,
        angle,
        object: prototype.clone(true),
      };
    });

    return { materials, geometries, benches };
  }, [scene]);

  useEffect(() => {
    const fade = layer === "infrastructure";
    resources.materials.forEach((m) => {
      const base = m.userData.baseTransparency;
      m.transparent = fade || base.transparent;
      m.opacity = fade ? Math.min(0.22, base.opacity) : base.opacity;
      m.depthWrite = fade ? false : base.depthWrite;
      m.needsUpdate = true;
    });
  }, [layer, resources]);

  useEffect(
    () => () => {
      resources.geometries.forEach((g) => g.dispose());
      resources.materials.forEach((m) => m.dispose());
    },
    [resources],
  );

  return (
    <group>
      {resources.benches.map((b) => (
        <primitive
          key={b.x}
          object={b.object}
          position={[b.x, b.y, b.z]}
          rotation={[0, b.angle, 0]}
          scale={0.82}
          dispose={null}
        />
      ))}
    </group>
  );
}

/**
 * CC0 cast-iron municipal inspection manholes over interceptor junction nodes.
 */
function StormwaterManholes() {
  const { scene } = useGLTF("/assets/flagship/manhole-cover/water_manhole_cover_1k.gltf");

  const resources = useMemo(() => {
    scene.updateMatrixWorld(true);
    const prototype = new THREE.Group();
    const materials: THREE.Material[] = [];
    const geometries: THREE.BufferGeometry[] = [];
    const bounds = new THREE.Box3();

    scene.traverse((child) => {
      if (child instanceof THREE.Mesh) {
        const geom = child.geometry.clone().applyMatrix4(child.matrixWorld);
        geometries.push(geom);
        const srcMat = Array.isArray(child.material) ? child.material[0] : child.material;
        const mat = srcMat.clone();
        materials.push(mat);
        const mesh = new THREE.Mesh(geom, mat);
        mesh.receiveShadow = true;
        prototype.add(mesh);
        bounds.expandByObject(mesh);
      }
    });

    if (!bounds.isEmpty()) {
      const center = new THREE.Vector3();
      bounds.getCenter(center);
      prototype.children.forEach((child) => {
        child.position.set(-center.x, -bounds.min.y, -center.z);
      });
    }

    const covers = [
      [-16, -25],
      [29, -25],
      [-16, 6],
      [29, 6],
      [0, -14],
      [12, -8],
    ].map(([x, z], idx) => ({
      id: idx,
      x,
      z,
      y: landHeight(x, z) + 0.085,
      object: prototype.clone(true),
    }));

    return { materials, geometries, covers };
  }, [scene]);

  useEffect(
    () => () => {
      resources.geometries.forEach((g) => g.dispose());
      resources.materials.forEach((m) => m.dispose());
    },
    [resources],
  );

  return (
    <group>
      {resources.covers.map((c) => (
        <primitive
          key={c.id}
          object={c.object}
          position={[c.x, c.y, c.z]}
          scale={1.18}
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
  const { scene } = useGLTF("/assets/flagship/apartment-facade/apartment-facade-v2.gltf");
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
    const materials: THREE.Material[] = [];
    const geometries: THREE.BufferGeometry[] = [];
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
      } else {
        parts.forEach((g) => {
          geometries.push(g);
          prototype.add(new THREE.Mesh(g, material));
        });
      }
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
        layer === "infrastructure" ? Math.min(0.22, base.opacity) : base.opacity;
      material.depthWrite = layer === "infrastructure" ? false : base.depthWrite;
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

  return (
    <group>
      {resources.instances.map(({ b, object }) => (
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

function DistrictArchitecture({
  layer,
  rainfall,
  lowPower = false,
}: {
  layer: DistrictLayer;
  rainfall: number;
  lowPower?: boolean;
}) {
  const { gl } = useThree();
  useEffect(() => {
    gl.domElement.dataset.facadeReady = "true";
  }, [gl]);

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

    // Coastal Atelier architectural materials — cool stone, slate, brushed titanium, and wet asphalt
    const materials: Record<MaterialKey, THREE.MeshStandardMaterial> = {
      concrete: new THREE.MeshStandardMaterial({
        color: "#D8D2C5",
        map: textures[0],
        normalMap: textures[1],
        normalScale: new THREE.Vector2(0.28, 0.28),
        roughnessMap: textures[2],
        roughness: 0.88,
      }),
      stone: new THREE.MeshStandardMaterial({
        color: "#E5E1D7",
        map: textures[0],
        normalMap: textures[1],
        normalScale: new THREE.Vector2(0.24, 0.24),
        roughness: 0.84,
      }),
      warm: new THREE.MeshStandardMaterial({
        color: "#E9E0CD",
        map: textures[0],
        normalMap: textures[1],
        normalScale: new THREE.Vector2(0.18, 0.18),
        roughness: 0.82,
      }),
      glass: new THREE.MeshPhysicalMaterial({
        color: "#244E48",
        metalness: 0.48,
        roughness: 0.1,
        clearcoat: 1,
        clearcoatRoughness: 0.06,
        ior: 1.52,
        envMapIntensity: 1.65,
      }),
      metal: new THREE.MeshStandardMaterial({
        color: "#B5A586",
        metalness: 0.88,
        roughness: 0.3,
        envMapIntensity: 1.35,
      }),
      darkMetal: new THREE.MeshStandardMaterial({
        color: "#22303D",
        metalness: 0.78,
        roughness: 0.42,
      }),
      roof: new THREE.MeshStandardMaterial({
        color: "#3A4B5C",
        roughness: 0.76,
        metalness: 0.22,
      }),
      road: new THREE.MeshPhysicalMaterial({
        color: "#37434F",
        map: textures[3],
        normalMap: textures[4],
        normalScale: new THREE.Vector2(0.42, 0.42),
        roughnessMap: textures[5],
        roughness: 0.36,
        clearcoat: 0.78,
        clearcoatRoughness: 0.14,
        envMapIntensity: 1.3,
      }),
      line: new THREE.MeshStandardMaterial({
        color: "#CBD6E0",
        roughness: 0.7,
      }),
      leaf: new THREE.MeshStandardMaterial({
        color: "#35534E",
        roughness: 0.8,
        side: THREE.DoubleSide,
      }),
      bark: new THREE.MeshStandardMaterial({ color: "#4D555E", roughness: 0.95 }),
      soil: new THREE.MeshStandardMaterial({ color: "#212D35", roughness: 0.98 }),
    };

    return { textures, materials, meshes: buildDistrict() };
  }, [base]);

  // Adjust asphalt wetness dynamically with scenario rainfall intensity
  useEffect(() => {
    const wetness = Math.max(0, Math.min(1, rainfall / 36));
    const road = resources.materials.road as THREE.MeshPhysicalMaterial;
    road.roughness = 0.48 - wetness * 0.34;
    road.clearcoat = 0.35 + wetness * 0.62;
    road.clearcoatRoughness = 0.26 - wetness * 0.18;
    road.needsUpdate = true;
  }, [rainfall, resources]);

  useEffect(() => {
    for (const [key, m] of Object.entries(resources.materials)) {
      const fade =
        layer === "infrastructure" && !["line", "metal", "darkMetal"].includes(key);
      m.transparent = fade;
      m.opacity = fade ? 0.2 : 1;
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
    const segX = lowPower ? 72 : 96;
    const segZ = lowPower ? 60 : 80;
    const g = new THREE.PlaneGeometry(360, 300, segX, segZ);
    g.rotateX(-Math.PI / 2);
    g.translate(0, 0, -85);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      p.setY(i, landHeight(p.getX(i), p.getZ(i)));
    }
    g.computeVertexNormals();
    return g;
  }, [lowPower]);

  useEffect(() => () => ground.dispose(), [ground]);

  return (
    <group>
      <mesh geometry={ground} receiveShadow>
        <meshStandardMaterial
          color="#B4B7A6"
          roughness={0.92}
          metalness={0.05}
          transparent={layer === "infrastructure"}
          opacity={layer === "infrastructure" ? 0.16 : 1}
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
      <Suspense fallback={null}><CoastalTrees layer={layer} lowPower={lowPower}/></Suspense>
      <Suspense fallback={null}>
        {!lowPower && <CoastalShrubs layer={layer} />}
      </Suspense>
      <Suspense fallback={null}>
        {!lowPower && <PromenadeSeating layer={layer} />}
      </Suspense>
      <Suspense fallback={null}>
        {!lowPower && <StormwaterManholes />}
      </Suspense>
      {!lowPower && layer !== "infrastructure" && (
        <Suspense fallback={null}>
          <StreetLights />
        </Suspense>
      )}
    </group>
  );
}

function channelRibbon(curve: THREE.CatmullRomCurve3, width: number) {
  const N = 40;
  const positions: number[] = [];
  const indices: number[] = [];
  for (let i = 0; i <= N; i++) {
    const p = curve.getPoint(i / N);
    const t = curve.getTangent(i / N);
    const sx = -t.z * width;
    const sz = t.x * width;
    positions.push(p.x + sx, p.y, p.z + sz, p.x - sx, p.y, p.z - sz);
    if (i < N) {
      const k = i * 2;
      indices.push(k, k + 1, k + 2, k + 1, k + 3, k + 2);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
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
  const ticks = useRef<THREE.InstancedMesh>(null);
  const time = useRef(0);
  const dummy = useMemo(() => new THREE.Object3D(), []);

  const paths = useMemo(
    () =>
      CATCHMENT_EDGES.map((edge) => {
        const a = nodePosition(edge.fromId);
        const b = nodePosition(edge.toId);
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
        const bed = channelRibbon(curve, edge.tier === "trunk" ? 0.54 : 0.42);
        const banks = [-1, 1].map((side) => {
          const p = curve.getPoints(40);
          p.forEach((v, i) => {
            const tangent = curve.getTangent(i / 40);
            v.x += -tangent.z * side * 0.7;
            v.z += tangent.x * side * 0.7;
            v.y += 0.12;
          });
          return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(p), 40, 0.14, 4, false);
        });

        // Underground stormwater collector pipes sit strictly below terrain grade
        const undergroundPts = route.getPoints(16).map((p, idx, arr) => {
          const surfaceY = landHeight(p.x, p.z);
          const isOutfallEnd = idx === arr.length - 1 && b.z > 14;
          return new THREE.Vector3(p.x, isOutfallEnd ? 0.35 : surfaceY - 2.25, p.z);
        });
        const pipeCurve = new THREE.CatmullRomCurve3(undergroundPts);

        return {
          edge,
          curve,
          bed,
          banks,
          pipeCurve,
          pipe: new THREE.TubeGeometry(pipeCurve, 40, 0.52, 16, false),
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
        const t = (i / 14 + time.current * 0.036) % 1;
        const pos = (layer === "infrastructure" ? p.pipeCurve : p.curve).getPoint(t);
        dummy.position.copy(pos).add(new THREE.Vector3(0, 0.06, 0));
        dummy.scale.set(0.13, 0.035, 0.2);
        dummy.rotation.set(0, 0, 0);
        dummy.updateMatrix();
        ticks.current!.setMatrixAt(k * 14 + i, dummy.matrix);
      }
    });
    ticks.current.instanceMatrix.needsUpdate = true;
  });

  return (
    <group>
      {layer === "infrastructure" && CATCHMENT_NODES.filter(n=>!n.isOutfall).map(n=>{
        const p = nodePosition(n.id);
        return <mesh key={n.id} position={[p.x,p.y-1.05,p.z]} renderOrder={5}>
          <cylinderGeometry args={[.37,.37,2.1,16,1,true]}/>
          <meshStandardMaterial color="#A9BBB0" metalness={.2} roughness={.3} transparent opacity={.72} depthTest={false} depthWrite={false} side={THREE.DoubleSide}/>
        </mesh>;
      })}
      {paths.map((p) => {
        const active = !selected || p.edge.fromId === selected || p.edge.toId === selected;
        return (
          <group key={p.edge.id} userData={{ connection: p.edge.id }}>
            <mesh geometry={p.bed}>
              <meshPhysicalMaterial
                color={active ? "#1A4D61" : "#2D3D4A"}
                roughness={0.22}
                clearcoat={0.8}
                clearcoatRoughness={0.12}
                side={THREE.DoubleSide}
              />
            </mesh>
            {p.banks.map((g, i) => (
              <mesh key={i} geometry={g} castShadow>
                <meshStandardMaterial color="#7B8EA1" roughness={0.82} />
              </mesh>
            ))}
            {layer === "infrastructure" && (
              <mesh geometry={p.pipe} renderOrder={5}>
                <meshStandardMaterial
                  color={active ? "#8CADA2" : "#9DABA2"}
                  transparent opacity={0.85} depthTest={false} depthWrite={false}
                  emissive={active ? "#476C65" : "#000000"}
                  emissiveIntensity={active ? 0.12 : 0}
                  metalness={0.45}
                  roughness={0.35}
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
        <sphereGeometry args={[1, 6, 4]} />
        <meshBasicMaterial color="#9BD3D5" transparent opacity={0.62} />
      </instancedMesh>

      {/* Reinforced seawall culvert headwall and discharge aperture at outfall endpoint */}
      <group position={[22.5, 0.45, 18]}>
        <mesh position={[0, 0.25, 0]} castShadow receiveShadow>
          <boxGeometry args={[4.6, 2.25, 1.45]} />
          <meshStandardMaterial color="#7B8D9E" roughness={0.86} />
        </mesh>
        <mesh position={[0, 0.12, 0.74]} rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.88, 0.88, 0.05, 28]} />
          <meshStandardMaterial color="#0A1724" roughness={0.92} />
        </mesh>
        <mesh position={[0, -0.35, 2.2]} rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[2.3, 4.4]} />
          <meshPhysicalMaterial
            color="#83B8CD"
            transparent
            opacity={0.28}
            roughness={0.2}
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
  labels = true,
}: {
  labels?: boolean;
  selected: string | null;
  layer: DistrictLayer;
  risks?: Map<string, ComputedStationRisk>;
  onSelect?: (id: string | null) => void;
  onHover?: (id: string | null) => void;
}) {
  return (
    <group>
      {CATCHMENT_NODES.map((n) => {
        const p = nodePosition(n.id);
        const risk = risks?.get(n.id);
        const active = selected === n.id;
        const color =
          layer === "risk"
            ? getRiskPaletteColor(
                risk?.category,
                n.isOutfall,
                n.nodeType === "junction",
              )
            : active
              ? "#9BD3D5"
              : "#DCE6EF";
        return (
          <group key={n.id} position={p}>
            {!n.isOutfall && (
              <group>
                <mesh position={[0, 0.12, 0]} receiveShadow>
                  <boxGeometry args={[1.8, 0.22, 1.4]} />
                  <meshStandardMaterial color="#6D7E8F" roughness={0.86} />
                </mesh>
                {Array.from({ length: 10 }, (_, i) => (
                  <mesh key={i} position={[-0.76 + i * 0.17, 0.25, 0]}>
                    <boxGeometry args={[0.07, 0.06, 1.25]} />
                    <meshStandardMaterial
                      color="#263442"
                      metalness={0.82}
                      roughness={0.45}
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
                args={[active ? 1.35 : 0.95, active ? 1.52 : 1.05, 48]}
              />
              <meshStandardMaterial
                color={color}
                emissive={color}
                emissiveIntensity={layer === "risk" ? 0.26 : active ? 0.22 : 0.08}
                metalness={0.68}
                roughness={0.28}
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
            {labels && <SceneLabel position={[0, active ? 4.2 : 3.4, 0]} center>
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
            </SceneLabel>}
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
  transitionSeconds,
}: {
  transitionSeconds?: number;
  hero?: boolean;
  paused: boolean;
  preset?: CameraPreset;
  selected?: string | null;
  reset?: number;
  onManual?: () => void;
  onReady?: () => void;
}) {
  const controls = useRef<OrbitControlsImpl>(null);
  const manual = useRef(false);
  const moving = useRef(true);
  const elapsed = useRef(0);
  const moveElapsed = useRef(0);
  const origin = useRef(new THREE.Vector3());
  const originTarget = useRef(new THREE.Vector3());
  const goal = useRef(new THREE.Vector3());
  const target = useRef(new THREE.Vector3());
  const { size, camera, invalidate, performance } = useThree();
  const pausedRef = useRef(paused);

  useEffect(() => {
    pausedRef.current = paused;
  }, [paused]);

  useEffect(() => {
    if (!size.width || !size.height) return;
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
      if (!hero && aspect < 0.95) goal.current.set(6, 108, 50);
    }
    origin.current.copy(camera.position);
    originTarget.current.copy(controls.current?.target ?? new THREE.Vector3());
    moveElapsed.current = 0;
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
  transitionSeconds,
  ]);

  useFrame((state, delta) => {
    if (!controls.current) return;
    if (pausedRef.current) {
      moving.current = false;
      return;
    }
    if (moving.current && !manual.current) {
      if (transitionSeconds) {
        moveElapsed.current += delta;
        const t = Math.min(1, moveElapsed.current / transitionSeconds);
        const ease = t * t * (3 - 2 * t);
        camera.position.lerpVectors(origin.current, goal.current, ease);
        controls.current.target.lerpVectors(originTarget.current, target.current, ease);
      } else {
        camera.position.lerp(goal.current, 1 - Math.exp(-delta * 2.4));
        controls.current.target.lerp(target.current, 1 - Math.exp(-delta * 2.4));
      }
      controls.current.update();
      if (camera.position.distanceTo(goal.current) < 0.08) moving.current = false;
      state.invalidate();
    } else if (hero && !paused && !manual.current) {
      elapsed.current += delta;
      camera.position.x =
        goal.current.x +
        Math.sin(elapsed.current * 0.08) * 1.4 +
        state.pointer.x * 0.48;
      camera.position.y = goal.current.y + state.pointer.y * 0.22;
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
  const { gl, camera } = useThree();
  const last = useRef(0);
  useFrame(({ camera: activeCam, clock }) => {
    if (clock.elapsedTime - last.current < 0.08) return;
    last.current = clock.elapsedTime;
    gl.domElement.dataset.camera = activeCam.position
      .toArray()
      .map((n) => n.toFixed(2))
      .join(",");
    gl.domElement.dataset.triangles = String(gl.info.render.triangles);
    gl.domElement.dataset.calls = String(gl.info.render.calls);
    gl.domElement.dataset.geometries = String(gl.info.memory.geometries);
    gl.domElement.dataset.textures = String(gl.info.memory.textures);
  });
  useEffect(() => {
    gl.domElement.dataset.camera = camera.position
      .toArray()
      .map((n) => n.toFixed(2))
      .join(",");
    gl.domElement.dataset.networkEdges = JSON.stringify(
      CATCHMENT_EDGES.map((e) => e.id),
    );
  }, [gl, camera]);
  return null;
}

function LitterDetail() {
  const { geometry, material } = useMemo(() => {
    const g = new THREE.BoxGeometry(0.14, 0.035, 0.08);
    const m = new THREE.MeshStandardMaterial({ roughness: 0.55, metalness: 0.1 });
    return { geometry: g, material: m };
  }, []);
  useEffect(() => () => { geometry.dispose(); material.dispose(); }, [geometry, material]);

  return (
    <group position={[-17.5, 1.95, 14.5]}>
      <instancedMesh
        args={[geometry, material, 14]}
        ref={(mesh) => {
          if (!mesh) return;
          const dummy = new THREE.Object3D();
          const palette = [new THREE.Color("#BFCEDB"), new THREE.Color("#83B8CD"), new THREE.Color("#73C9AE")];
          for (let i = 0; i < 14; i++) {
            dummy.position.set(Math.sin(i * 13) * 1.4, 0.035, Math.cos(i * 7) * 0.4);
            dummy.rotation.set(0, i * 0.7, 0);
            dummy.scale.set(1 + (i % 3) * 0.28, 1, 1);
            dummy.updateMatrix();
            mesh.setMatrixAt(i, dummy.matrix);
            mesh.setColorAt(i, palette[i % 3]);
          }
          mesh.instanceMatrix.needsUpdate = true;
          if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
        }}
      />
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
  labels = true,
  flowEnabled = true,
  lowPower = false,
}: {
  paused?: boolean;
  rainfall?: number;
  layer?: DistrictLayer;
  selected?: string | null;
  risks?: Map<string, ComputedStationRisk>;
  onSelect?: (id: string | null) => void;
  onHover?: (id: string | null) => void;
  markers?: boolean;
  labels?: boolean;
  flowEnabled?: boolean;
  lowPower?: boolean;
}) {
  const isStorm = rainfall >= 28;
  const isCalm = rainfall < 2;
  const zenith = isStorm ? "#BFCFD1" : isCalm ? "#D8EBE8" : "#DCE8E4";
  const mid = isStorm ? "#D3DFDF" : "#ECEFEA";
  const horizon = isStorm ? "#DFDFD9" : "#F5F3EE";
  const fogHex = isStorm ? "#CFD5D3" : "#E5E1D7";

  return (
    <>
      <RendererLifecycle/>
      <color attach="background" args={[mid]} />
      <fog attach="fog" args={[fogHex, 150, 320]} />
      <AtmosphereSkyDome
        zenithColor={zenith}
        midColor={mid}
        horizonColor={horizon}
      />
      <hemisphereLight args={["#FDFCF9", "#A9BBB0", .9]} />
      <directionalLight
        position={[-45, 85, 35]}
        intensity={2.5}
        color="#FFF1D8"
        castShadow={!lowPower}
        shadow-mapSize={lowPower ? [512, 512] : [1024, 1024]}
        shadow-camera-left={-95}
        shadow-camera-right={95}
        shadow-camera-top={90}
        shadow-camera-bottom={-90}
        shadow-camera-far={250}
        shadow-bias={-0.0004}
        shadow-normalBias={0.06}
      />
      <directionalLight position={[55, 34, 48]} intensity={.55} color="#DCE8E4" />
      {!lowPower && (
        <Suspense fallback={null}>
          <LocalEnvironment file="/assets/flagship/cannon_1k.hdr" intensity={0.65}/>
        </Suspense>
      )}
      <Suspense fallback={null}>
        <DistrictArchitecture layer={layer} rainfall={rainfall} lowPower={lowPower} />
      </Suspense>
      <CoastalWaterSurface paused={paused} rainfall={rainfall} segments={lowPower ? [44, 44] : [110, 110]} />
      <DrainNetwork
        layer={layer}
        selected={selected}
        paused={paused}
        flowEnabled={flowEnabled}
      />
      <RainfallAndRipples paused={paused} intensity={rainfall} maxDrops={lowPower ? 140 : 560} />
      {markers && (
        <StationMarkers
          labels={labels}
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
