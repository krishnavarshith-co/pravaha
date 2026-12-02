"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { Pause, Play } from "lucide-react";

function CityAndDrainage({ paused }: { paused: boolean }) {
  const pulseRef = useRef<THREE.Group>(null);
  const waterRef = useRef<THREE.Mesh>(null);
  const { pointer } = useThree();

  const buildings = useMemo(
    () => [
      { x: -4.2, z: -3.5, h: 2.2, w: 0.9, d: 0.9 },
      { x: -2.8, z: -3.2, h: 3.1, w: 1.0, d: 0.9 },
      { x: -1.5, z: -3.8, h: 1.8, w: 0.85, d: 0.85 },
      { x: 0.4, z: -3.4, h: 2.7, w: 1.1, d: 0.9 },
      { x: 2.1, z: -3.1, h: 3.5, w: 0.95, d: 1.0 },
      { x: 3.7, z: -3.6, h: 2.0, w: 1.0, d: 0.9 },
      { x: -3.5, z: -1.8, h: 1.4, w: 0.85, d: 0.85 },
      { x: -0.8, z: -1.9, h: 1.9, w: 0.9, d: 0.8 },
      { x: 1.6, z: -1.7, h: 1.5, w: 0.85, d: 0.85 },
      { x: 3.4, z: -1.9, h: 1.7, w: 0.9, d: 0.9 },
    ],
    []
  );

  const nodes = useMemo(
    () => [
      { pos: [-2.7, 0.12, -1.1] as [number, number, number], color: "#E8732E" },
      { pos: [-0.9, 0.12, -1.3] as [number, number, number], color: "#21C9A2" },
      { pos: [1.1, 0.12, -0.9] as [number, number, number], color: "#F5A623" },
      { pos: [2.5, 0.12, -0.4] as [number, number, number], color: "#D94545" },
      { pos: [0.2, 0.12, 0.5] as [number, number, number], color: "#83D9C8" },
    ],
    []
  );

  const conduitPaths = useMemo(() => {
    const mkLine = (pts: [number, number, number][]) =>
      new THREE.TubeGeometry(
        new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p))),
        24,
        0.035,
        8,
        false
      );
    return [
      mkLine([[-2.7, 0.05, -1.1], [-1.2, 0.05, -0.2], [0.2, 0.05, 0.5], [0.2, 0.04, 1.7]]),
      mkLine([[-0.9, 0.05, -1.3], [-0.3, 0.05, -0.2], [0.2, 0.05, 0.5]]),
      mkLine([[1.1, 0.05, -0.9], [0.6, 0.05, -0.1], [0.2, 0.05, 0.5]]),
      mkLine([[2.5, 0.05, -0.4], [1.3, 0.05, 0.6], [0.2, 0.04, 1.7]]),
    ];
  }, []);

  useFrame(({ camera, clock }) => {
    if (paused) return;
    const t = clock.getElapsedTime();
    camera.position.x = THREE.MathUtils.lerp(camera.position.x, pointer.x * 0.65, 0.03);
    camera.position.y = THREE.MathUtils.lerp(camera.position.y, 2.9 + pointer.y * 0.28, 0.03);
    camera.lookAt(0, 0.2, -0.6);

    if (waterRef.current) {
      waterRef.current.position.y = -0.02 + Math.sin(t * 1.1) * 0.02;
    }
    if (pulseRef.current) {
      pulseRef.current.children.forEach((child, idx) => {
        const s = 1 + Math.sin(t * 2.2 + idx * 1.1) * 0.18;
        child.scale.setScalar(s);
      });
    }
  });

  return (
    <group>
      {buildings.map((b, i) => (
        <mesh key={i} position={[b.x, b.h / 2, b.z]}>
          <boxGeometry args={[b.w, b.h, b.d]} />
          <meshStandardMaterial
            color="#101C22"
            roughness={0.55}
            metalness={0.35}
            emissive="#17282D"
            emissiveIntensity={0.25}
          />
        </mesh>
      ))}

      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, -1.5]}>
        <planeGeometry args={[12, 6]} />
        <meshStandardMaterial color="#0A1217" roughness={0.85} metalness={0.1} />
      </mesh>

      <mesh ref={waterRef} rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.02, 3.6]}>
        <planeGeometry args={[16, 5]} />
        <meshStandardMaterial
          color="#0F2C33"
          roughness={0.22}
          metalness={0.68}
          emissive="#21C9A2"
          emissiveIntensity={0.07}
        />
      </mesh>

      {conduitPaths.map((geo, idx) => (
        <mesh key={idx} geometry={geo}>
          <meshStandardMaterial
            color="#21C9A2"
            emissive="#21C9A2"
            emissiveIntensity={0.6}
            roughness={0.25}
          />
        </mesh>
      ))}

      <group ref={pulseRef}>
        {nodes.map((node, idx) => (
          <mesh key={idx} position={node.pos}>
            <sphereGeometry args={[0.11, 16, 16]} />
            <meshStandardMaterial color={node.color} emissive={node.color} emissiveIntensity={1.1} />
          </mesh>
        ))}
      </group>
    </group>
  );
}

function RainfallParticles({ paused }: { paused: boolean }) {
  const count = 420;
  const meshRef = useRef<THREE.InstancedMesh>(null);
  const dummyRef = useRef(new THREE.Object3D());
  const dropsRef = useRef(
    Array.from({ length: count }, (_, idx) => ({
      x: ((idx * 37) % 120) / 10 - 6,
      y: ((idx * 19) % 60) / 10,
      z: ((idx * 53) % 90) / 10 - 4.5,
      speed: 0.055 + (idx % 7) * 0.008,
    }))
  );

  useFrame(() => {
    if (paused || !meshRef.current) return;
    const drops = dropsRef.current;
    const dummy = dummyRef.current;
    for (let i = 0; i < count; i++) {
      const d = drops[i];
      d.y -= d.speed;
      if (d.y < 0) d.y = 5.8;
      dummy.position.set(d.x, d.y, d.z);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      meshRef.current.setMatrixAt(i, dummy.matrix);
    }
    meshRef.current.instanceMatrix.needsUpdate = true;
  });

  return (
    <instancedMesh ref={meshRef} args={[undefined, undefined, count]}>
      <cylinderGeometry args={[0.008, 0.008, 0.28, 4]} />
      <meshBasicMaterial color="#83D9C8" transparent opacity={0.38} />
    </instancedMesh>
  );
}

export default function CoastalCatchmentScene() {
  const containerRef = useRef<HTMLDivElement>(null);
  const [inView, setInView] = useState(true);
  const [userPaused, setUserPaused] = useState(false);
  const [prefersReduced, setPrefersReduced] = useState(() => {
    if (typeof window === "undefined") return false;
    return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  });
  const [webglSupported] = useState(() => {
    if (typeof document === "undefined") return true;
    try {
      const canvas = document.createElement("canvas");
      return !!(canvas.getContext("webgl2") || canvas.getContext("webgl"));
    } catch {
      return false;
    }
  });

  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const onChange = () => setPrefersReduced(mq.matches);
    mq.addEventListener("change", onChange);

    const el = containerRef.current;
    if (!el) return () => mq.removeEventListener("change", onChange);
    const obs = new IntersectionObserver(([entry]) => setInView(entry.isIntersecting), {
      threshold: 0.05,
    });
    obs.observe(el);
    return () => {
      obs.disconnect();
      mq.removeEventListener("change", onChange);
    };
  }, []);

  const paused = userPaused || prefersReduced || !inView;

  return (
    <div ref={containerRef} className="absolute inset-0 overflow-hidden">
      {webglSupported ? (
        <Canvas
          dpr={[1, 1.5]}
          camera={{ position: [0, 2.9, 6.2], fov: 46 }}
          gl={{ antialias: true, alpha: true, powerPreference: "high-performance" }}
          className="pointer-events-none"
        >
          <fog attach="fog" args={["#070B10", 5.5, 14.5]} />
          <ambientLight intensity={0.45} />
          <directionalLight position={[4, 6, 3]} intensity={1.1} color="#83D9C8" />
          <pointLight position={[0, 1.2, 2.2]} intensity={1.8} color="#21C9A2" />
          <CityAndDrainage paused={paused} />
          <RainfallParticles paused={paused} />
        </Canvas>
      ) : (
        <div
          className="w-full h-full bg-gradient-to-b from-obsidian via-deep-ocean to-midnight-teal opacity-90"
          aria-hidden="true"
        />
      )}

      <div
        className="absolute inset-0 pointer-events-none bg-gradient-to-t from-obsidian via-obsidian/45 to-obsidian/70"
        aria-hidden="true"
      />

      <div className="absolute bottom-5 right-5 z-20 flex items-center gap-3">
        <span className="hidden sm:inline text-[11px] text-muted-silver/80 bg-obsidian/70 backdrop-blur-md px-3 py-1.5 rounded-full border border-white/10">
          Artistic 3D Visualization — Not a Physical Runoff Simulation
        </span>
        <button
          type="button"
          onClick={() => setUserPaused((p) => !p)}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-deep-ocean/80 hover:bg-midnight-teal text-xs text-soft-ivory border border-white/15 backdrop-blur-md cursor-pointer transition-colors"
        >
          {paused ? (
            <>
              <Play className="w-3.5 h-3.5 text-emerald-aqua" aria-hidden="true" />
              <span>Play Scene</span>
            </>
          ) : (
            <>
              <Pause className="w-3.5 h-3.5 text-emerald-aqua" aria-hidden="true" />
              <span>Pause Scene</span>
            </>
          )}
        </button>
      </div>
    </div>
  );
}
