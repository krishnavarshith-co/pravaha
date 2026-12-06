"use client";
import React, { createContext, useContext, useEffect, useState } from "react";
import { MotionConfig } from "framer-motion";

type Preferences = { reduceMotion: boolean; comfortable: boolean };
const defaults: Preferences = { reduceMotion: false, comfortable: false };
const Context = createContext({
  preferences: defaults,
  systemReduced: false,
  update: (patch: Partial<Preferences>) => {
    void patch;
  },
});
export function UIPreferences({ children }: { children: React.ReactNode }) {
  const [preferences, setPreferences] = useState(defaults),
    [systemReduced, setSystemReduced] = useState(false);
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
      });
    } catch {}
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
    <Context.Provider value={{ preferences, systemReduced, update }}>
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
