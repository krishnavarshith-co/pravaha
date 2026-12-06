"use client";
import React, { useEffect, useRef } from "react";
import { createRoot, type Root } from "react-dom/client";
import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";

/** Projected DOM annotation. Defer secondary-root disposal until React finishes its current commit. */
export function SceneLabel({
  position,
  children,
  style,
  center = false,
}: {
  position: [number, number, number];
  children: React.ReactNode;
  style?: React.CSSProperties;
  center?: boolean;
}) {
  const anchor = useRef<THREE.Group>(null),
    element = useRef<HTMLDivElement | null>(null),
    root = useRef<Root | null>(null);
  const vector = useRef(new THREE.Vector3());
  const { gl } = useThree();
  useEffect(() => {
    const parent = gl.domElement.parentElement;
    if (!parent) return;
    const el = document.createElement("div");
    el.style.cssText =
      "position:absolute;top:0;left:0;pointer-events:none;z-index:2;";
    parent.appendChild(el);
    const labelRoot = createRoot(el);
    element.current = el;
    root.current = labelRoot;
    return () => {
      element.current = null;
      root.current = null;
      el.remove();
      queueMicrotask(() => labelRoot.unmount());
    };
  }, [gl]);
  useEffect(() => {
    root.current?.render(
      <div
        style={{
          ...style,
          transform: center ? "translate(-50%,-50%)" : undefined,
        }}
      >
        {children}
      </div>,
    );
  }, [children, style, center]);
  useFrame(({ camera, size }) => {
    if (!anchor.current || !element.current) return;
    anchor.current.getWorldPosition(vector.current);
    vector.current.project(camera);
    element.current.style.display =
      vector.current.z > 1 || vector.current.z < -1 ? "none" : "block";
    element.current.style.transform = `translate(${(vector.current.x * 0.5 + 0.5) * size.width}px,${(-vector.current.y * 0.5 + 0.5) * size.height}px)`;
  });
  return <group ref={anchor} position={position} />;
}
