"use client";

import { useEffect, useMemo } from "react";
import * as THREE from "three";
import { sampleCatchmentTerrainHeight as ground } from "@/lib/catchment-twin-data";

// Architectural context only: these footprints are deliberately not surveyed assets.
const FOOTPRINTS = [
  [-3.7, -2.4],
  [-3.15, -2.4],
  [-2.6, -2.4],
  [-3.7, -1.8],
  [-3.7, -1.2],
  [-3.7, -0.6],
  [-2.7, -3.1],
  [-2.1, -3.1],
  [-1.5, -3.1],
  [0.35, -2.9],
  [0.95, -2.9],
  [1.55, -2.9],
  [2.15, -2.9],
  [3.0, -2.0],
  [3.6, -2.0],
  [3.15, -1.2],
  [3.65, -0.6],
] as const;

function street(x1: number, z1: number, x2: number, z2: number) {
  const positions: number[] = [],
    indices: number[] = [];
  const dx = x2 - x1,
    dz = z2 - z1,
    length = Math.hypot(dx, dz);
  const nx = (-dz / length) * 0.13,
    nz = (dx / length) * 0.13;
  for (let i = 0; i <= 40; i++) {
    const x = x1 + (dx * i) / 40,
      z = z1 + (dz * i) / 40;
    for (const side of [-1, 1]) {
      const px = x + nx * side,
        pz = z + nz * side;
      positions.push(px, ground(px, pz) + 0.012, pz);
    }
    if (i < 40) {
      const a = i * 2;
      indices.push(a, a + 2, a + 1, a + 1, a + 2, a + 3);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute(
    "position",
    new THREE.Float32BufferAttribute(positions, 3),
  );
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

export function CatchmentUrbanContext() {
  const assets = useMemo(() => {
    const shape = new THREE.Shape();
    shape.moveTo(-0.19, -0.16);
    shape.lineTo(0.16, -0.16);
    shape.quadraticCurveTo(0.19, -0.16, 0.19, -0.13);
    shape.lineTo(0.19, 0.13);
    shape.quadraticCurveTo(0.19, 0.16, 0.16, 0.16);
    shape.lineTo(-0.16, 0.16);
    shape.quadraticCurveTo(-0.19, 0.16, -0.19, 0.13);
    shape.closePath();
    const building = new THREE.ExtrudeGeometry(shape, {
      depth: 1,
      bevelEnabled: true,
      bevelSize: 0.012,
      bevelThickness: 0.012,
      bevelSegments: 2,
      steps: 1,
    });
    building.rotateX(-Math.PI / 2);
    const canvas = document.createElement("canvas");
    canvas.width = 128;
    canvas.height = 128;
    const ctx = canvas.getContext("2d")!;
    ctx.fillStyle = "#819194";
    ctx.fillRect(0, 0, 128, 128);
    for (let y = 4; y < 128; y += 16)
      for (let x = 5; x < 128; x += 20) {
        ctx.fillStyle = "#526771";
        ctx.fillRect(x, y, 9, 9);
        ctx.fillStyle = "#bcc6c6";
        ctx.fillRect(x - 1, y + 10, 12, 1);
      }
    const facade = new THREE.CanvasTexture(canvas);
    facade.colorSpace = THREE.SRGBColorSpace;
    const streets = [
      street(-4.1, -2.0, -4.1, 0.3),
      street(-3.5, -2.75, -1.25, -2.75),
      street(0.1, -2.5, 2.7, -2.5),
      street(3.35, -1.75, 3.35, 0.2),
    ];
    return { building, facade, streets };
  }, []);
  useEffect(
    () => () => {
      assets.building.dispose();
      assets.facade.dispose();
      assets.streets.forEach((g) => g.dispose());
    },
    [assets],
  );
  return (
    <group>
      {assets.streets.map((geometry, i) => (
        <mesh key={i} geometry={geometry} receiveShadow>
          <meshStandardMaterial
            color="#36434b"
            roughness={0.9}
            side={THREE.DoubleSide}
          />
        </mesh>
      ))}
      {FOOTPRINTS.map(([x, z], i) => {
        const height = 0.18 + (i % 4) * 0.085;
        return (
          <group key={i} position={[x, ground(x, z) + 0.015, z]}>
            <mesh
              geometry={assets.building}
              scale={[1, height, i % 3 === 0 ? 1.3 : 1]}
              castShadow
              receiveShadow
            >
              <meshStandardMaterial
                map={assets.facade}
                color={i % 3 === 0 ? "#b5b0a2" : "#a4b6bb"}
                roughness={0.82}
              />
            </mesh>
            <mesh position={[0, height + 0.018, 0]} castShadow>
              <boxGeometry args={[0.36, 0.025, 0.3]} />
              <meshStandardMaterial color="#60737b" roughness={0.85} />
            </mesh>
            <mesh position={[0.07, height + 0.055, 0.03]}>
              <boxGeometry args={[0.13, 0.055, 0.1]} />
              <meshStandardMaterial
                color="#334952"
                metalness={0.35}
                roughness={0.55}
              />
            </mesh>
          </group>
        );
      })}
    </group>
  );
}
