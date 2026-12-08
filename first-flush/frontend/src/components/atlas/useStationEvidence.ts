"use client";
import { useEffect, useRef, useState } from "react";
import { api } from "@/lib/api";
import type { Observation, RequestItem, RecoveryRecord } from "@/lib/types";
type Evidence = {
  key: string;
  observations: Observation[];
  requests: RequestItem[] | null;
  recoveries: RecoveryRecord[] | null;
  warnings: string[];
};
const empty = {
  observations: [] as Observation[],
  requests: null,
  recoveries: null,
  warnings: [] as string[],
};
/** Station-scoped, session-local cache. No operational evidence is persisted in browser storage. */
export function useStationEvidence(
  id: string | undefined,
  open: boolean,
  version: string,
) {
  const cache = useRef(new Map<string, Evidence>());
  const [result, setResult] = useState<Evidence | null>(null);
  const key = `${version}:${id}`;
  useEffect(() => {
    if (!open || !id) return;
    let active = true;
    (async () => {
      const cached = cache.current.get(key);
      if (cached) {
        await Promise.resolve();
        if (active) setResult(cached);
        return;
      }
      const responses = await Promise.allSettled([
        api.getObservations({ location_id: id, limit: 50 }),
        api.getRequests({ location_id: id, limit: 500 }),
        api.getRecoveryRecords({ location_id: id }),
      ]);
      const data: Evidence = {
        key,
        observations:
          responses[0].status === "fulfilled" ? responses[0].value : [],
        requests:
          responses[1].status === "fulfilled" ? responses[1].value : null,
        recoveries:
          responses[2].status === "fulfilled" ? responses[2].value : null,
        warnings: responses.flatMap((r, i) =>
          r.status === "rejected"
            ? [
                `${["Inspection history", "Requests", "Recovery records"][i]} unavailable`,
              ]
            : [],
        ),
      };
      if (!data.warnings.length) cache.current.set(key, data);
      if (active) setResult(data);
    })();
    return () => {
      active = false;
    };
  }, [id, open, key]);
  const current = result?.key === key ? result : null;
  return { ...(current || empty), loading: open && !current };
}
