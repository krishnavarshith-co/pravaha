"use client";
/* Three owns GPU buffers and uniforms updated inside effects and frame loops. */
import React, { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { BLOCKS, landHeight } from "./DistrictGeometry";

/**
 * Daylight coastal atmospheric sky dome with vertical & directional horizon gradient.
 */
export function AtmosphereSkyDome({
  zenithColor = "#DCE8E4",
  midColor = "#ECEFEA",
  horizonColor = "#F5F3EE",
  glowColor = "#D8CBB0",
}: {
  zenithColor?: string;
  midColor?: string;
  horizonColor?: string;
  glowColor?: string;
}) {
  const material = useMemo(
    () =>
      new THREE.ShaderMaterial({
        side: THREE.BackSide,
        depthWrite: false,
        uniforms: {
          uZenith: { value: new THREE.Color(zenithColor) },
          uMid: { value: new THREE.Color(midColor) },
          uHorizon: { value: new THREE.Color(horizonColor) },
          uGlow: { value: new THREE.Color(glowColor) },
        },
        vertexShader: /* glsl */ `
          varying vec3 vLocalDir;
          void main() {
            vLocalDir = normalize(position);
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
          }
        `,
        fragmentShader: /* glsl */ `
          uniform vec3 uZenith;
          uniform vec3 uMid;
          uniform vec3 uHorizon;
          uniform vec3 uGlow;
          varying vec3 vLocalDir;
          void main() {
            float h = clamp(vLocalDir.y, -0.15, 1.0);
            float tLow = smoothstep(-0.08, 0.16, h);
            float tHigh = smoothstep(0.12, 0.78, h);
            vec3 base = mix(uHorizon, uMid, tLow);
            base = mix(base, uZenith, tHigh);
            float sunDir = max(0.0, dot(normalize(vLocalDir), normalize(vec3(-0.45, 0.12, -0.88))));
            float horizonBand = exp(-abs(h - 0.03) * 9.0);
            vec3 sky = base + uGlow * (pow(sunDir, 5.0) * 0.35 + horizonBand * 0.22);
            gl_FragColor = vec4(sky, 1.0);
          }
        `,
      }),
    [zenithColor, midColor, horizonColor, glowColor],
  );

  useEffect(() => () => material.dispose(), [material]);

  return (
    <mesh material={material} renderOrder={-10}>
      <sphereGeometry args={[420, 32, 20]} />
    </mesh>
  );
}

/**
 * Illustrative physically based water plane:
 * - Multi-directional non-harmonic wave displacement (no repeating grid artifacts)
 * - Analytical world-space wave + micro-ripple normal perturbation + HDRI Fresnel clearcoat
 * - Shoreline foam/shallow gradient & rainfall-driven concentric impact ripples
 */
export function CoastalWaterSurface({
  paused,
  rainfall = 18,
  position = [0, -0.08, 85],
  size = [620, 620],
  segments = [150, 150],
  shorelineInteraction = true,
  outfallPos = [22.5, 18.0],
  deepColor = "#37665F",
}: {
  paused: boolean;
  rainfall?: number;
  position?: [number, number, number];
  size?: [number, number];
  segments?: [number, number];
  shorelineInteraction?: boolean;
  outfallPos?: [number, number];
  deepColor?: string;
}) {
  const uniforms = useRef({
    uTime: { value: 0 },
    uRain: { value: Math.min(1, rainfall / 40) },
    uShore: { value: shorelineInteraction ? 1.0 : 0.0 },
    uOutfall: { value: new THREE.Vector2(outfallPos[0], outfallPos[1]) },
    uDeepColor: { value: new THREE.Color(deepColor) },
    uShallowColor: { value: new THREE.Color("#85B4A3") },
    uFoamColor: { value: new THREE.Color("#F1F0E7") },
  });

  useEffect(() => {
    const r = Math.max(0, Math.min(1.2, rainfall / 36));
    uniforms.current.uRain.value = r;
    const isStorm = rainfall >= 28;
    const isCalm = rainfall < 2;
    uniforms.current.uDeepColor.value.set(
      isStorm ? "#254549" : isCalm ? "#2E6A62" : deepColor,
    );
    uniforms.current.uShallowColor.value.set(
      isStorm ? "#5E8D8A" : isCalm ? "#8EC5BE" : "#85B4A3",
    );
  }, [rainfall, deepColor]);

  const [sizeW, sizeH] = size;
  const [segW, segH] = segments;

  const data = useMemo(() => {
    const geometry = new THREE.PlaneGeometry(sizeW, sizeH, segW, segH);
    geometry.rotateX(-Math.PI / 2);

    const material = new THREE.MeshPhysicalMaterial({
      color: deepColor,
      roughness: 0.16,
      metalness: 0.06,
      ior: 1.333,
      reflectivity: 0.78,
      clearcoat: 0.8,
      clearcoatRoughness: 0.14,
      envMapIntensity: 0.78,
    });

    material.customProgramCacheKey = () =>
      `pravaha-coastal-water-v2-${shorelineInteraction ? "shore" : "open"}`;

    material.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, uniforms.current);

      shader.vertexShader =
        `
        uniform float uTime;
        uniform float uRain;
        varying vec3 vWaterWorldPos;
        varying vec3 vWaterViewRight;
        varying vec3 vWaterViewForward;

        float waveField(vec2 p, float t) {
          float w = 0.0;
          w += sin(dot(p, vec2(0.14, 0.08)) + t * 0.92) * 0.14;
          w += sin(dot(p, vec2(-0.11, 0.17)) - t * 0.74) * 0.11;
          w += sin(dot(p, vec2(0.27, -0.19)) + t * 1.18) * 0.055;
          w += sin(dot(p, vec2(-0.34, -0.22)) - t * 1.45) * 0.032;
          return w;
        }
        ` + shader.vertexShader;

      shader.vertexShader = shader.vertexShader.replace(
        "#include <begin_vertex>",
        `
        vec3 transformed = vec3(position);
        vec4 wPre = modelMatrix * vec4(transformed, 1.0);
        float swell = waveField(wPre.xz, uTime);
        transformed.y += swell * (0.85 + uRain * 0.45);
        vec4 wPost = modelMatrix * vec4(transformed, 1.0);
        vWaterWorldPos = wPost.xyz;
        vWaterViewRight = normalize((viewMatrix * vec4(1.0, 0.0, 0.0, 0.0)).xyz);
        vWaterViewForward = normalize((viewMatrix * vec4(0.0, 0.0, 1.0, 0.0)).xyz);
        `,
      );

      shader.fragmentShader =
        `
        uniform float uTime;
        uniform float uRain;
        uniform float uShore;
        uniform vec2 uOutfall;
        uniform vec3 uDeepColor;
        uniform vec3 uShallowColor;
        uniform vec3 uFoamColor;
        varying vec3 vWaterWorldPos;
        varying vec3 vWaterViewRight;
        varying vec3 vWaterViewForward;

        float hash21(vec2 p) {
          p = fract(p * vec2(123.34, 456.21));
          p += dot(p, p + 45.32);
          return fract(p.x * p.y);
        }

        // Procedural organic surface ripple height without repeating texture lines
        float waterSurfaceHeight(vec2 p, float t, float rainAmt) {
          float h = 0.0;
          h += sin(dot(p, vec2(0.41, 0.23)) + t * 1.25) * 0.042;
          h += sin(dot(p, vec2(-0.37, 0.51)) - t * 1.05) * 0.036;
          h += sin(dot(p, vec2(0.89, -0.64)) + t * 1.78) * 0.018;
          h += sin(dot(p, vec2(-1.32, -0.91)) - t * 2.15) * 0.011;
          h += sin(dot(p, vec2(2.15, 1.47)) + t * 2.65) * 0.006;

          // Raindrop concentric impact rings in near/mid ground
          if (rainAmt > 0.02) {
            vec2 cellUv = p * 0.52;
            vec2 cell = floor(cellUv);
            vec2 f = fract(cellUv) - 0.5;
            float seed = hash21(cell);
            float age = fract(t * 0.85 + seed);
            vec2 center = vec2(seed - 0.5, fract(seed * 19.3) - 0.5) * 0.55;
            float d = length(f - center);
            float radius = age * 0.48;
            float ring = sin((d - radius) * 34.0) * exp(-abs(d - radius) * 18.0) * (1.0 - age);
            h += ring * 0.026 * min(1.0, rainAmt);
          }
          return h;
        }
        ` + shader.fragmentShader;

      shader.fragmentShader = shader.fragmentShader.replace(
        "#include <color_fragment>",
        `
        #include <color_fragment>
        float distFade = clamp(length(vWaterWorldPos.xz) / 260.0, 0.0, 1.0);
        float shoreLineZ = 15.6 + sin(vWaterWorldPos.x * 0.035) * 2.4 + vWaterWorldPos.x * 0.035;
        // Ocean water must not occlude the subgrade drain network beneath land.
        if (uShore > 0.5 && vWaterWorldPos.z < shoreLineZ) discard;
        float distFromShore = max(0.0, vWaterWorldPos.z - shoreLineZ);
        float shallowFactor = uShore * exp(-distFromShore * 0.095);
        float outfallDist = length(vWaterWorldPos.xz - uOutfall);
        float outfallPlume = uShore * exp(-outfallDist * 0.28) * (0.45 + 0.55 * uRain);

        vec3 baseWater = mix(uDeepColor, uShallowColor, clamp(shallowFactor * 0.72 + (1.0 - distFade) * 0.16, 0.0, 1.0));
        vec3 viewDirW = normalize(cameraPosition - vWaterWorldPos);
        float fresnel = pow(1.0 - max(dot(viewDirW, vec3(0.0, 1.0, 0.0)), 0.0), 4.0);
        vec3 skyTint = mix(vec3(0.86, 0.91, 0.89), vec3(0.75, 0.82, 0.84), clamp(uRain, 0.0, 1.0));
        baseWater = mix(baseWater, skyTint, clamp(fresnel * 0.52, 0.0, 0.55));
        float foamNoise = 0.5 + 0.5 * sin(vWaterWorldPos.x * 0.55 + uTime * 1.4) * cos(vWaterWorldPos.z * 0.7 - uTime * 1.1);
        float shoreWave = 0.5 + 0.5 * sin(distFromShore * 2.1 - uTime * (1.8 + uRain * 1.4));
        float shoreFoam = uShore * smoothstep(2.8, 0.0, distFromShore) * (0.28 + 0.32 * foamNoise * shoreWave);
        float plumeFoam = outfallPlume * (0.38 + 0.25 * sin(outfallDist * 2.4 - uTime * 2.2));
        diffuseColor.rgb = mix(baseWater, uFoamColor, clamp(shoreFoam * 0.48 + plumeFoam * 0.42 + uRain * 0.08 * fresnel, 0.0, 0.68));
        `,
      );

      shader.fragmentShader = shader.fragmentShader.replace(
        "#include <normal_fragment_maps>",
        `
        #include <normal_fragment_maps>
        float eps = 0.08;
        float hC = waterSurfaceHeight(vWaterWorldPos.xz, uTime, uRain);
        float hX = waterSurfaceHeight(vWaterWorldPos.xz + vec2(eps, 0.0), uTime, uRain);
        float hZ = waterSurfaceHeight(vWaterWorldPos.xz + vec2(0.0, eps), uTime, uRain);
        float dHx = (hX - hC) / eps;
        float dHz = (hZ - hC) / eps;
        float atten = 1.0 - smoothstep(45.0, 220.0, length(vWaterWorldPos.xz));
        vec3 slopeOffset = (-dHx * vWaterViewRight - dHz * vWaterViewForward) * (1.25 + 0.75 * atten);
        normal = normalize(normal + slopeOffset);
        `,
      );
    };

    return { geometry, material };
  }, [sizeW, sizeH, segW, segH, shorelineInteraction, deepColor]);

  useFrame((_, delta) => {
    if (!paused) {
      uniforms.current.uTime.value += Math.min(delta, 0.05);
    }
  });

  useEffect(
    () => () => {
      data.geometry.dispose();
      data.material.dispose();
    },
    [data],
  );

  return (
    <mesh
      position={position}
      geometry={data.geometry}
      material={data.material}
      receiveShadow
    />
  );
}

/**
 * Depth-aware rainfall streaks and wet-surface impact ripples.
 */
export function RainfallAndRipples({
  paused,
  intensity,
  area = [135, 110],
  checkBuildings = true,
  maxDrops = 560,
}: {
  paused: boolean;
  intensity: number;
  area?: [number, number];
  checkBuildings?: boolean;
  maxDrops?: number;
}) {
  const rainRef = useRef<THREE.InstancedMesh>(null);
  const ripplesRef = useRef<THREE.InstancedMesh>(null);
  const clockRef = useRef(0);
  const dummy = useMemo(() => new THREE.Object3D(), []);

  const [areaW, areaH] = area;

  const particles = useMemo(
    () =>
      Array.from({ length: 560 }, (_, i) => {
        const rx = ((i * 73.13) % 1000) / 1000;
        const rz = ((i * 197.47) % 1000) / 1000;
        const x = (rx - 0.5) * areaW;
        const z = (rz - 0.5) * areaH - 12;
        const building = checkBuildings
          ? BLOCKS.find(
              (b) => Math.abs(x - b.x) < b.w / 2 && Math.abs(z - b.z) < b.d / 2,
            )
          : undefined;
        return {
          x,
          z,
          floor: building
            ? landHeight(x, z) + building.h
            : Math.max(-0.02, landHeight(x, z)),
          phase: ((i * 31) % 127) / 127,
          speed: 0.72 + ((i * 17) % 11) * 0.035,
        };
      }),
    [areaW, areaH, checkBuildings],
  );

  useFrame((_, delta) => {
    if (!paused) clockRef.current += Math.min(delta, 0.05);
    const t = clockRef.current;
    const normalized = Math.max(0, Math.min(1, intensity / 42));
    const count = Math.min(maxDrops, Math.round(560 * normalized));

    if (rainRef.current) {
      rainRef.current.count = count;
      for (let i = 0; i < count; i++) {
        const p = particles[i];
        const phase = (p.phase + t * 0.62 * p.speed) % 1;
        dummy.position.set(
          p.x + phase * 1.6,
          p.floor + (1 - phase) * 34,
          p.z + phase * 0.6,
        );
        dummy.rotation.set(0.03, 0, -0.05);
        dummy.scale.set(0.011, 0.34 + ((i % 5) / 5) * 0.24, 0.011);
        dummy.updateMatrix();
        rainRef.current.setMatrixAt(i, dummy.matrix);
      }
      rainRef.current.instanceMatrix.needsUpdate = true;
    }

    if (ripplesRef.current) {
      const rippleCount = intensity > 1 ? Math.round(56 * normalized) : 0;
      ripplesRef.current.count = rippleCount;
      for (let i = 0; i < rippleCount; i++) {
        const p = particles[i * 9];
        const phase = (t * 0.9 + p.phase) % 1;
        const s = 0.04 + phase * 0.38;
        dummy.position.set(p.x, p.floor + 0.03, p.z);
        dummy.rotation.set(-Math.PI / 2, 0, 0);
        dummy.scale.set(s, s, 1);
        dummy.updateMatrix();
        ripplesRef.current.setMatrixAt(i, dummy.matrix);
      }
      ripplesRef.current.instanceMatrix.needsUpdate = true;
    }
  });

  return (
    <group>
      <instancedMesh
        ref={rainRef}
        args={[undefined, undefined, 560]}
        frustumCulled={false}
      >
        <cylinderGeometry args={[0.35, 1, 1, 4]} />
        <meshBasicMaterial
          color="#BFCEDB"
          transparent
          opacity={0.22}
          depthWrite={false}
        />
      </instancedMesh>
      <instancedMesh
        ref={ripplesRef}
        args={[undefined, undefined, 56]}
        frustumCulled={false}
      >
        <ringGeometry args={[0.82, 1, 16]} />
        <meshBasicMaterial
          color="#9BD3D5"
          transparent
          opacity={0.18}
          depthWrite={false}
          side={THREE.DoubleSide}
        />
      </instancedMesh>
    </group>
  );
}
