"use client";

import { useEffect, useState } from "react";
import { api } from "@/lib/api";
import type {
  ForecastPoint,
  MonitoringLocation,
  Observation,
  RainClockPlan,
  RecoveryRecord,
  RequestItem,
  RiskAssessment,
} from "@/lib/types";
import { getErrorMessage } from "@/lib/utils";

export interface AtlasTelemetryResult {
  locations: MonitoringLocation[];
  risks: Map<string, RiskAssessment>;
  observations: Observation[];
  requests: RequestItem[];
  recoveries: RecoveryRecord[];
  forecast: ForecastPoint[];
  rainclockPlan: RainClockPlan | null;
  loading: boolean;
  loadError: string;
  warnings: string[];
  setRisks: React.Dispatch<React.SetStateAction<Map<string, RiskAssessment>>>;
}

/**
 * Shared telemetry loader for Coastal Intelligence Atlas V3.
 * Synchronizes locations, backend risk assessments, observations, workflow requests,
 * verified recovery batches, forecast timeline series, and read-only RainClock feasibility.
 */
export function useAtlasTelemetry(options: {
  reloadKey: string;
  leadHours?: number;
  safetyLockoutActive?: boolean;
}): AtlasTelemetryResult {
  const { reloadKey, leadHours = 3.5, safetyLockoutActive = false } = options;

  const [locations, setLocations] = useState<MonitoringLocation[]>([]);
  const [risks, setRisks] = useState<Map<string, RiskAssessment>>(new Map());
  const [observations, setObservations] = useState<Observation[]>([]);
  const [requests, setRequests] = useState<RequestItem[]>([]);
  const [recoveries, setRecoveries] = useState<RecoveryRecord[]>([]);
  const [forecast, setForecast] = useState<ForecastPoint[]>([]);
  const [rainclockPlan, setRainclockPlan] = useState<RainClockPlan | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [warnings, setWarnings] = useState<string[]>([]);

  useEffect(() => {
    let active = true;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- A new telemetry revision initiates a synchronized batch fetch.
    setLoading(true);
    setLoadError("");

    (async () => {
      try {
        const rainfallStartIso = new Date(
          Date.now() + Math.max(0.25, leadHours) * 3600 * 1000,
        ).toISOString();

        const settled = await Promise.allSettled([
          api.getLocations(false),
          api.getLatestRisks(),
          api.getObservations({ limit: 100 }),
          api.getRequests({ limit: 150 }),
          api.getRecoveryRecords(),
          api.getForecast(48),
          api.computeRainClockPlan({
            rainfall_start_time: rainfallStartIso,
            num_teams: 2,
            rainfall_active: safetyLockoutActive,
          }),
        ]);

        if (!active) return;
        if (settled[0].status === "rejected") {
          throw settled[0].reason;
        }

        setLocations(settled[0].value);
        setRisks(
          new Map(
            settled[1].status === "fulfilled"
              ? settled[1].value.map((r) => [r.location_id, r])
              : [],
          ),
        );
        setObservations(settled[2].status === "fulfilled" ? settled[2].value : []);
        setRequests(settled[3].status === "fulfilled" ? settled[3].value : []);
        setRecoveries(settled[4].status === "fulfilled" ? settled[4].value : []);
        setForecast(settled[5].status === "fulfilled" ? settled[5].value : []);
        setRainclockPlan(settled[6].status === "fulfilled" ? settled[6].value : null);

        const labels = [
          "Stations",
          "Risk assessments",
          "Observations",
          "Intervention requests",
          "Recovery ledger",
          "Forecast series",
          "RainClock feasibility",
        ];
        setWarnings(
          settled.flatMap((res, idx) =>
            res.status === "rejected" ? [`${labels[idx]} unavailable`] : [],
          ),
        );
      } catch (err) {
        if (active) {
          setLoadError(getErrorMessage(err, "Unable to load coastal station telemetry"));
        }
      } finally {
        if (active) setLoading(false);
      }
    })();

    return () => {
      active = false;
    };
  }, [reloadKey, leadHours, safetyLockoutActive]);

  return {
    locations,
    risks,
    observations,
    requests,
    recoveries,
    forecast,
    rainclockPlan,
    loading,
    loadError,
    warnings,
    setRisks,
  };
}
