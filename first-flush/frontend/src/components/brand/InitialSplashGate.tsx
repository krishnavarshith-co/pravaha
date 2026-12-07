"use client";

import React, { useEffect, useState } from "react";
import { FlowLoader } from "@/components/brand/PravahaBrand";

/**
 * Architectural "Intelligence in Motion" initial arrival reveal.
 * Runs once per browser session, monitors genuine 3D hero initialization
 * (`canvas[data-facade-ready="true"]`) with a strict upper bound so it never
 * imposes artificial stalls, and respects prefers-reduced-motion.
 */
export function InitialSplashGate({ targetSelector = ".hero-scene canvas" }: { targetSelector?: string }) {
  const [phase, setPhase] = useState<"hidden" | "visible" | "fading">("hidden");

  useEffect(() => {
    if (typeof window === "undefined") return;

    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const forceSplash = new URLSearchParams(window.location.search).get("splash") === "1";
    let alreadySeen = false;
    try { alreadySeen = sessionStorage.getItem("pravaha_entry_seen") === "1"; } catch {}

    if (reduced || (alreadySeen && !forceSplash)) {
      return;
    }

    let fadeTimer = 0;
    let dismissed = false;
    const rafId = window.requestAnimationFrame(() => {
      if (!dismissed) setPhase("visible");
    });

    const dismiss = () => {
      if (dismissed) return;
      dismissed = true;
      try { sessionStorage.setItem("pravaha_entry_seen", "1"); } catch {}
      setPhase("fading");
      fadeTimer = window.setTimeout(() => setPhase("hidden"), 420);
    };

    // Tie exit directly to actual hero WebGL canvas readiness, bounded cleanly at 720ms.
    const checkCanvas = () => {
      const canvas = document.querySelector(targetSelector);
      if (canvas?.getAttribute("data-facade-ready") === "true") {
        dismiss();
        return true;
      }
      return false;
    };

    const observer = new MutationObserver(() => {
      if (checkCanvas()) observer.disconnect();
    });
    observer.observe(document.body, {
      attributes: true,
      subtree: true,
      attributeFilter: ["data-facade-ready"],
    });

    const safetyTimer = window.setTimeout(dismiss, 720);
    checkCanvas();

    return () => {
      window.cancelAnimationFrame(rafId);
      observer.disconnect();
      window.clearTimeout(safetyTimer);
      window.clearTimeout(fadeTimer);
    };
  }, [targetSelector]);

  if (phase === "hidden") return null;

  return (
    <div
      className={`splash-gate pointer-events-none ${phase === "fading" ? "is-fading" : ""}`}
      data-testid="initial-splash-gate"
      aria-hidden="true"
    >
      <FlowLoader label="Initializing coastal 3D scene" subtitle="Intelligence in Every Drop." />
    </div>
  );
}
