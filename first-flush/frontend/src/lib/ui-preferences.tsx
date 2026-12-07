"use client";
import React, { createContext, useContext, useEffect, useState } from "react";
import { MotionConfig } from "framer-motion";

export type RenderingQuality = "auto" | "cinematic" | "balanced" | "performance";
type Preferences = { reduceMotion: boolean; comfortable: boolean; renderingQuality: RenderingQuality };
const defaults: Preferences = { reduceMotion: false, comfortable: false, renderingQuality: "auto" };
function detectSoftwareWebGL(): boolean {
  if (typeof document === "undefined") return false;
  try {
    const canvas = document.createElement("canvas");
    const gl =
      (canvas.getContext("webgl2") as WebGL2RenderingContext | null) ||
      (canvas.getContext("webgl") as WebGLRenderingContext | null);
    if (!gl) return false;
    let renderer = String(gl.getParameter(gl.RENDERER) || "");
    const dbg = gl.getExtension("WEBGL_debug_renderer_info");
    if (dbg) {
      renderer += " " + String(gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) || "");
    }
    gl.getExtension("WEBGL_lose_context")?.loseContext();
    return /swiftshader|llvmpipe|softpipe|mesa offscreen|microsoft basic render|software/i.test(
      renderer,
    );
  } catch {
    return false;
  }
}

const Context = createContext({
  preferences: defaults,
  systemReduced: false,
  softwareRenderer: false,
  update: (patch: Partial<Preferences>) => {
    void patch;
  },
});
export function UIPreferences({ children }: { children: React.ReactNode }) {
  const [preferences, setPreferences] = useState(defaults),
    [systemReduced, setSystemReduced] = useState(false),
    [softwareRenderer, setSoftwareRenderer] = useState(false);
  useEffect(() => {
    const mq = matchMedia("(prefers-reduced-motion: reduce)");
    const sync = () => setSystemReduced(mq.matches);
    sync();
    mq.addEventListener("change", sync);
    // Browser storage is unavailable during SSR; synchronize once after hydration.
    try {
      const saved = JSON.parse(
        localStorage.getItem("pravaha-appearance") || "{}",
      );
      // eslint-disable-next-line react-hooks/set-state-in-effect -- Read browser-only storage after hydration.
      setPreferences({
        reduceMotion: saved.reduceMotion === true,
        comfortable: saved.comfortable === true,
        renderingQuality: ["auto","cinematic","balanced","performance"].includes(saved.renderingQuality) ? saved.renderingQuality : "auto",
      });
    } catch {}
    setSoftwareRenderer(detectSoftwareWebGL());
    return () => mq.removeEventListener("change", sync);
  }, []);
  useEffect(() => {
    document.documentElement.dataset.reduceMotion = String(
      preferences.reduceMotion || systemReduced,
    );
    document.documentElement.dataset.comfortable = String(
      preferences.comfortable,
    );
  }, [preferences, systemReduced]);
  const update = (patch: Partial<Preferences>) => {
    setPreferences((current) => {
      const next = { ...current, ...patch };
      try {
        localStorage.setItem("pravaha-appearance", JSON.stringify(next));
      } catch {}
      return next;
    });
  };
  return (
    <Context.Provider value={{ preferences, systemReduced, softwareRenderer, update }}>
      <MotionConfig
        reducedMotion={preferences.reduceMotion ? "always" : "user"}
      >
        {children}
      </MotionConfig>
    </Context.Provider>
  );
}
export function useUIPreferences() {
  return useContext(Context);
}

export function useRenderingProfile() {
  const { preferences, softwareRenderer } = useUIPreferences();
  const lowPower =
    preferences.renderingQuality === "performance" ||
    (preferences.renderingQuality === "auto" && softwareRenderer);
  const cap = lowPower
    ? 1
    : { auto: 1.5, cinematic: 2, balanced: 1.25, performance: 1 }[
        preferences.renderingQuality
      ];
  return {
    dpr: [1, cap] as [number, number],
    shadows: !lowPower,
    lowPower,
  };
}
