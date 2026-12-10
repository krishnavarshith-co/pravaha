"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import { useRouter } from "next/navigation";
import toast from "react-hot-toast";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";
import type {
  DemoRole,
  DemoScenarioKey,
  DemoSessionState,
  UnexpectedRainfallResult,
} from "@/lib/types";
import { getErrorMessage } from "@/lib/utils";

interface DemoContextValue {
  isDemoSession: boolean;
  demoState: DemoSessionState | null;
  demoLoading: boolean;
  demoBusy: boolean;
  scenarioVersion: number;
  refreshDemoState: () => Promise<DemoSessionState | null>;
  switchScenario: (scenario: DemoScenarioKey) => Promise<void>;
  switchRole: (role: DemoRole) => Promise<void>;
  triggerUnexpectedRainfall: () => Promise<(UnexpectedRainfallResult & { state: DemoSessionState }) | null>;
  clearUnexpectedRainfall: (clearanceNote: string) => Promise<void>;
  resetDemo: () => Promise<void>;
  presentationOpen: boolean;
  setPresentationOpen: React.Dispatch<React.SetStateAction<boolean>>;
  presentationHidden: boolean;
  setPresentationHidden: React.Dispatch<React.SetStateAction<boolean>>;
  presentationStageIndex: number;
  setPresentationStageIndex: React.Dispatch<React.SetStateAction<number>>;
  audienceView: boolean;
  setAudienceView: React.Dispatch<React.SetStateAction<boolean>>;
}

const DemoContext = createContext<DemoContextValue | undefined>(undefined);

const SCENARIO_LABELS: Record<DemoScenarioKey, string> = {
  normal: "Normal Conditions",
  forecast: "Forecast Rainfall",
  unexpected: "Unexpected Rainfall",
  recovery: "Post-Rain Recovery",
};

export function DemoProvider({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const { user, switchDemoRole } = useAuth();
  const isDemoSession = Boolean(user?.is_demo);

  const [demoState, setDemoState] = useState<DemoSessionState | null>(null);
  const [demoLoading, setDemoLoading] = useState(false);
  const [demoBusy, setDemoBusy] = useState(false);
  const [scenarioVersion, setScenarioVersion] = useState(0);
  const [presentationOpen, setPresentationOpenState] = useState(
    () =>
      typeof window !== "undefined" &&
      (new URLSearchParams(window.location.search).get("presentation") === "1" ||
        window.sessionStorage.getItem("pravaha_open_presentation") === "1" ||
        window.sessionStorage.getItem("pravaha_presentation_open") === "1")
  );
  const [presentationHidden, setPresentationHidden] = useState(false);
  const [presentationStageIndex, setPresentationStageIndex] = useState(0);
  const [audienceView, setAudienceView] = useState(false);

  const setPresentationOpen: React.Dispatch<React.SetStateAction<boolean>> = useCallback(
    (next) => {
      setPresentationOpenState((prev) => {
        const resolved = typeof next === "function" ? next(prev) : next;
        try {
          if (typeof window !== "undefined") {
            window.sessionStorage.setItem("pravaha_presentation_open", resolved ? "1" : "0");
          }
        } catch {}
        return resolved;
      });
    },
    []
  );

  const refreshDemoState = useCallback(async () => {
    if (!isDemoSession) {
      return null;
    }
    setDemoLoading(true);
    try {
      const state = await api.getDemoState();
      setDemoState(state);
      return state;
    } catch {
      return null;
    } finally {
      setDemoLoading(false);
    }
  }, [isDemoSession]);

  useEffect(() => {
    let active = true;
    if (!isDemoSession) return;
    api
      .getDemoState()
      .then((state) => {
        if (!active) return;
        setDemoState(state);
        try {
          const urlFlag =
            typeof window !== "undefined" &&
            new URLSearchParams(window.location.search).get("presentation") === "1";
          const launchFlag =
            typeof window !== "undefined" &&
            window.sessionStorage.getItem("pravaha_open_presentation") === "1";
          const persistedFlag =
            typeof window !== "undefined" &&
            window.sessionStorage.getItem("pravaha_presentation_open") === "1";
          if (urlFlag || launchFlag) {
            window.sessionStorage.removeItem("pravaha_open_presentation");
            window.sessionStorage.setItem("pravaha_presentation_open", "1");
            setPresentationOpenState(true);
            setPresentationHidden(false);
            setPresentationStageIndex(0);
          } else if (persistedFlag) {
            setPresentationOpenState(true);
          }
        } catch {}
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [isDemoSession]);

  const switchScenario = useCallback(
    async (scenario: DemoScenarioKey) => {
      if (!isDemoSession || demoBusy) return;
      setDemoBusy(true);
      try {
        const next = await api.switchDemoScenario(scenario);
        setDemoState(next);
        setScenarioVersion((v) => v + 1);
        toast.success(`Demo scenario switched to ${SCENARIO_LABELS[scenario]}`);
      } catch (err: unknown) {
        toast.error(getErrorMessage(err, "Unable to switch demo scenario"));
      } finally {
        setDemoBusy(false);
      }
    },
    [isDemoSession, demoBusy]
  );

  const switchRole = useCallback(
    async (role: DemoRole) => {
      if (!isDemoSession || demoBusy) return;
      setDemoBusy(true);
      try {
        await switchDemoRole(role);
        await refreshDemoState();
        setScenarioVersion((v) => v + 1);
        router.refresh();
        toast.success(`Switched isolated demo role to ${role.replace("_", " ")}`);
      } catch (err: unknown) {
        toast.error(getErrorMessage(err, "Unable to switch demo role"));
      } finally {
        setDemoBusy(false);
      }
    },
    [isDemoSession, demoBusy, switchDemoRole, refreshDemoState, router]
  );

  const triggerUnexpectedRainfall = useCallback(async () => {
    if (!isDemoSession || demoBusy) return null;
    setDemoBusy(true);
    try {
      const res = await api.triggerDemoUnexpectedRainfall();
      setDemoState(res.state);
      setScenarioVersion((v) => v + 1);
      toast.success("Unexpected Coastal Rainfall (34 mm/hr) simulated · Safety lockout active");
      return res;
    } catch (err: unknown) {
      toast.error(getErrorMessage(err, "Unable to trigger unexpected rainfall"));
      return null;
    } finally {
      setDemoBusy(false);
    }
  }, [isDemoSession, demoBusy]);

  const clearUnexpectedRainfall = useCallback(
    async (clearanceNote: string) => {
      if (!isDemoSession || demoBusy) return;
      setDemoBusy(true);
      try {
        const next = await api.clearDemoUnexpectedRainfall(clearanceNote, true);
        setDemoState(next);
        setScenarioVersion((v) => v + 1);
        toast.success("Supervisor safety clearance logged · Operations reopened cleanly");
      } catch (err: unknown) {
        toast.error(getErrorMessage(err, "Supervisor clearance failed"));
        throw err;
      } finally {
        setDemoBusy(false);
      }
    },
    [isDemoSession, demoBusy]
  );

  const resetDemo = useCallback(async () => {
    if (!isDemoSession || demoBusy) return;
    setDemoBusy(true);
    try {
      const next = await api.resetDemoSession();
      setDemoState(next);
      setScenarioVersion((v) => v + 1);
      toast.success("Isolated demonstration restored to initial Mumbai First Flush Scenario");
    } catch (err: unknown) {
      toast.error(getErrorMessage(err, "Reset Demo failed"));
    } finally {
      setDemoBusy(false);
    }
  }, [isDemoSession, demoBusy]);

  const value = useMemo(
    () => ({
      isDemoSession,
      demoState,
      demoLoading,
      demoBusy,
      scenarioVersion,
      refreshDemoState,
      switchScenario,
      switchRole,
      triggerUnexpectedRainfall,
      clearUnexpectedRainfall,
      resetDemo,
      presentationOpen,
      setPresentationOpen,
      presentationHidden,
      setPresentationHidden,
      presentationStageIndex,
      setPresentationStageIndex,
      audienceView,
      setAudienceView,
    }),
    [
      isDemoSession,
      demoState,
      demoLoading,
      demoBusy,
      scenarioVersion,
      refreshDemoState,
      switchScenario,
      switchRole,
      triggerUnexpectedRainfall,
      clearUnexpectedRainfall,
      resetDemo,
      presentationOpen,
      setPresentationOpen,
      presentationHidden,
      presentationStageIndex,
      audienceView,
    ]
  );

  return <DemoContext.Provider value={value}>{children}</DemoContext.Provider>;
}

export function useDemo() {
  const ctx = useContext(DemoContext);
  if (!ctx) {
    throw new Error("useDemo must be used inside DemoProvider");
  }
  return ctx;
}
