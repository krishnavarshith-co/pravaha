"use client";

import React, { useEffect, useRef } from "react";
import { useUIPreferences } from "@/lib/ui-preferences";

/**
 * Interactive atmospheric flowing-water canvas backdrop for closing editorial banners.
 * Responds subtly to cursor position and pauses cleanly under prefers-reduced-motion.
 */
export function FlowingWaterBanner() {
  const { preferences, systemReduced } = useUIPreferences();
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const pointerRef = useRef({ x: 0.5, y: 0.5 });

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const reduced = preferences.reduceMotion || systemReduced;
    let visible = false;
    let frameId = 0;
    let time = 0;

    const resize = () => {
      const parent = canvas.parentElement;
      if (!parent) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = parent.clientWidth;
      const h = parent.clientHeight;
      canvas.width = Math.max(1, Math.floor(w * dpr));
      canvas.height = Math.max(1, Math.floor(h * dpr));
      canvas.style.width = `${w}px`;
      canvas.style.height = `${h}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    const onPointerMove = (e: PointerEvent) => {
      const rect = canvas.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      pointerRef.current.x = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
      pointerRef.current.y = Math.max(0, Math.min(1, (e.clientY - rect.top) / rect.height));
    };

    const drawFrame = (t: number) => {
      const w = canvas.clientWidth;
      const h = canvas.clientHeight;
      if (!w || !h) return;

      ctx.clearRect(0, 0, w, h);

      // Subtle Ocean Crystal radial glow tracking pointer
      const px = pointerRef.current.x * w;
      const py = pointerRef.current.y * h;
      const glow = ctx.createRadialGradient(px, py, 10, px, py, Math.max(w * 0.42, 240));
      glow.addColorStop(0, "rgba(71, 108, 101, 0.14)");
      glow.addColorStop(0.55, "rgba(169, 187, 176, 0.06)");
      glow.addColorStop(1, "rgba(6, 13, 23, 0)");
      ctx.fillStyle = glow;
      ctx.fillRect(0, 0, w, h);

      // Layered flowing hydrographic ribbons
      const streams = 5;
      for (let s = 0; s < streams; s++) {
        const yBase = h * (0.28 + s * 0.13);
        const amp = 14 + s * 4;
        const freq = 0.0042 + s * 0.0008;
        const speed = (0.42 + s * 0.1) * t;
        const pointerInfluence = (pointerRef.current.y - 0.5) * 18;

        ctx.beginPath();
        for (let x = 0; x <= w; x += 18) {
          const dist = Math.abs(x - px) / Math.max(w, 1);
          const localWarp = Math.exp(-dist * 4.5) * pointerInfluence;
          const y =
            yBase +
            Math.sin(x * freq + speed + s * 1.1) * amp +
            Math.cos(x * freq * 0.65 - speed * 0.7) * (amp * 0.42) +
            localWarp;
          if (x === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.strokeStyle =
          s % 2 === 0
            ? `rgba(71, 108, 101, ${0.15 - s * 0.015})`
            : `rgba(161, 140, 101, ${0.12 - s * 0.012})`;
        ctx.lineWidth = 1.25;
        ctx.stroke();
      }
    };

    resize();
    window.addEventListener("resize", resize);
    canvas.parentElement?.addEventListener("pointermove", onPointerMove);

    let last = performance.now();
    const tick = (now: number) => {
      frameId = 0;
      if (reduced || !visible || document.hidden) return;
      time += Math.min(0.05, (now-last)/1000); last = now;
      drawFrame(time); frameId = requestAnimationFrame(tick);
    };
    const sync = () => {
      if (!reduced && visible && !document.hidden && !frameId) { last = performance.now(); frameId = requestAnimationFrame(tick); }
      else if (reduced || !visible || document.hidden) { cancelAnimationFrame(frameId); frameId = 0; }
    };
    const observer = new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; sync(); });
    observer.observe(canvas);
    document.addEventListener("visibilitychange", sync);
    drawFrame(0);

    return () => {
      observer.disconnect();
      document.removeEventListener("visibilitychange", sync);
      window.cancelAnimationFrame(frameId);
      window.removeEventListener("resize", resize);
      canvas.parentElement?.removeEventListener("pointermove", onPointerMove);
    };
  }, [preferences.reduceMotion, systemReduced]);

  return (
    <canvas
      ref={canvasRef}
      className="absolute inset-0 w-full h-full pointer-events-none"
      aria-hidden="true"
    />
  );
}
