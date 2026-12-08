import type {
  AnalyticsSummary,
  DemoRole,
  DemoScenarioKey,
  DemoSessionState,
  ForecastPoint,
  HealthStatus,
  MonitoringLocation,
  Observation,
  RainClockPlan,
  RainClockTask,
  RainEvent,
  RecoveryRecord,
  RequestItem,
  RiskAssessment,
  UnexpectedRainfallResult,
  User,
  UserSummary,
  VisionStatus,
} from "./types";

async function apiFetch<T>(url: string, options: RequestInit = {}): Promise<T> {
  const headers = new Headers(options.headers);
  if (options.body && !(options.body instanceof FormData) && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }

  const res = await fetch(url, {
    ...options,
    headers,
    credentials: "include",
    cache: "no-store",
  });

  if (res.status === 401 && !url.startsWith("/api/auth/")) {
    if (typeof window !== "undefined") {
      window.dispatchEvent(new CustomEvent("pravaha:session-expired"));
    }
    throw new Error("Session expired. Please sign in again.");
  }

  if (!res.ok) {
    const err = await res.json().catch(() => ({ detail: `Request failed (${res.status})` }));
    throw new Error(err.detail || err.message || "Request failed");
  }

  return res.json() as Promise<T>;
}

export function resolveUploadUrl(uploadPath: string | null | undefined): string | null {
  if (!uploadPath) return null;
  if (uploadPath.startsWith("/uploads/")) {
    return `/api${uploadPath}`;
  }
  return uploadPath;
}

export const api = {
  login: (email: string, password: string) =>
    apiFetch<{ user: User }>("/api/auth/login", {
      method: "POST",
      body: JSON.stringify({ email, password }),
    }),
  register: (email: string, password: string, full_name: string, role: string) =>
    apiFetch<{ user: User }>("/api/auth/register", {
      method: "POST",
      body: JSON.stringify({ email, password, full_name, role }),
    }),
  logout: () => apiFetch<{ message: string }>("/api/auth/logout", { method: "POST" }),
  // Let this small, read-only probe finish during fast full-document navigation.
  // WebKit otherwise reports its canceled request as an access-control console error.
  getMe: () => apiFetch<{ authenticated: boolean; user: User | null }>("/api/auth/me", { keepalive: true }),
  forgotPassword: (email: string) =>
    apiFetch<{ configured: boolean; message: string }>("/api/auth/forgot-password", {
      method: "POST",
      body: JSON.stringify({ email }),
    }),
  getUsers: () => apiFetch<UserSummary[]>("/api/backend/auth/users"),

  getLocations: (monitoredOnly = false) =>
    apiFetch<MonitoringLocation[]>(`/api/backend/locations?monitored_only=${monitoredOnly}`),

  getObservations: (params?: { location_id?: string; status?: string; limit?: number }) => {
    const qs = new URLSearchParams();
    if (params?.location_id) qs.set("location_id", params.location_id);
    if (params?.status) qs.set("status", params.status);
    if (params?.limit) qs.set("limit", String(params.limit));
    return apiFetch<Observation[]>(`/api/backend/observations?${qs.toString()}`);
  },
  createObservation: (data: Record<string, unknown>) =>
    apiFetch<Observation>("/api/backend/observations", {
      method: "POST",
      body: JSON.stringify(data),
    }),
  updateObservation: (id: string, data: Record<string, unknown>) =>
    apiFetch<Observation>(`/api/backend/observations/${id}`, {
      method: "PUT",
      body: JSON.stringify(data),
    }),
  uploadObservationPhoto: (id: string, photoType: "before" | "after", file: File) => {
    const formData = new FormData();
    formData.append("file", file);
    return apiFetch<{ url: string; photo_type: string }>(
      `/api/backend/observations/${id}/upload/${photoType}`,
      { method: "POST", body: formData }
    );
  },
  saveObservationAIReview: (id: string, data: Record<string, unknown>) =>
    apiFetch<Observation>(`/api/backend/observations/${id}/ai-review`, {
      method: "PUT",
      body: JSON.stringify(data),
    }),

  getVisionStatus: () => apiFetch<VisionStatus>("/api/backend/vision/status"),
  analyzeObservationPhoto: (observationId: string, photoType: "before" | "after" = "before") =>
    apiFetch<{ available: boolean; status: string; message?: string }>(
      `/api/backend/vision/analyze/${observationId}?photo_type=${photoType}`,
      { method: "POST" }
    ),

  calculateRisk: (data: Record<string, unknown>) =>
    apiFetch<RiskAssessment>("/api/backend/risk/calculate", {
      method: "POST",
      body: JSON.stringify(data),
    }),
  getLatestRisks: () => apiFetch<RiskAssessment[]>("/api/backend/risk/assessments/latest"),

  computeRainClockPlan: (data: Record<string, unknown>) =>
    apiFetch<RainClockPlan>("/api/backend/rainclock/plan", {
      method: "POST",
      body: JSON.stringify(data),
    }),
  dispatchRainClockPlan: (data: {
    assignments: RainClockTask[];
    plan_token?: string;
    human_approved: boolean;
    approval_note?: string;
  }) =>
    apiFetch<{ dispatched_count: number; request_numbers: string[] }>("/api/backend/rainclock/dispatch", {
      method: "POST",
      body: JSON.stringify(data),
    }),

  getForecast: (hours = 48) => apiFetch<ForecastPoint[]>(`/api/backend/forecast?hours=${hours}`),
  syncOpenMeteo: () =>
    apiFetch<{ synced: boolean; records?: number; message?: string }>("/api/backend/forecast/sync-open-meteo", {
      method: "POST",
    }),
  getRainEvents: () => apiFetch<RainEvent[]>("/api/backend/forecast/rain-events"),
  triggerUnexpectedRainfall: (data: Record<string, unknown>) =>
    apiFetch<UnexpectedRainfallResult>("/api/backend/forecast/unexpected-rainfall", {
      method: "POST",
      body: JSON.stringify(data),
    }),

  getRequests: (params?: { status?: string; request_type?: string; location_id?: string; limit?: number }) => {
    const qs = new URLSearchParams();
    if (params?.status) qs.set("status", params.status);
    if (params?.request_type) qs.set("request_type", params.request_type);
    if (params?.location_id) qs.set("location_id", params.location_id);
    if (params?.limit) qs.set("limit", String(params.limit));
    return apiFetch<RequestItem[]>(`/api/backend/requests?${qs.toString()}`);
  },
  createRequest: (data: Record<string, unknown>) =>
    apiFetch<RequestItem>("/api/backend/requests", {
      method: "POST",
      body: JSON.stringify(data),
    }),
  updateRequest: (id: string, data: Record<string, unknown>) =>
    apiFetch<RequestItem>(`/api/backend/requests/${id}`, {
      method: "PUT",
      body: JSON.stringify(data),
    }),

  getRecoveryRecords: (params?: { location_id?: string; verification_status?: string }) => {
    const qs = new URLSearchParams();
    if (params?.location_id) qs.set("location_id", params.location_id);
    if (params?.verification_status) qs.set("verification_status", params.verification_status);
    return apiFetch<RecoveryRecord[]>(`/api/backend/recovery?${qs.toString()}`);
  },
  createRecovery: (data: Record<string, unknown>) =>
    apiFetch<RecoveryRecord>("/api/backend/recovery", {
      method: "POST",
      body: JSON.stringify(data),
    }),
  uploadRecoveryEvidence: (id: string, file: File) => {
    const formData = new FormData();
    formData.append("file", file);
    return apiFetch<{ url: string; total_evidence_files: number }>(
      `/api/backend/recovery/${id}/upload-evidence`,
      { method: "POST", body: formData }
    );
  },
  verifyRecovery: (id: string) =>
    apiFetch<RecoveryRecord>(`/api/backend/recovery/${id}/verify`, { method: "PUT" }),
  partnerAcceptRecovery: (id: string, data: Record<string, unknown>) =>
    apiFetch<RecoveryRecord>(`/api/backend/recovery/${id}/partner-accept`, {
      method: "PUT",
      body: JSON.stringify(data),
    }),

  getAnalytics: () => apiFetch<AnalyticsSummary>("/api/backend/analytics/summary"),
  health: () => apiFetch<HealthStatus>("/api/backend/health"),

  startDemoSession: (role: DemoRole, presentationMode = false) =>
    apiFetch<{ user: User }>("/api/auth/demo", {
      method: "POST",
      body: JSON.stringify({ role, presentation_mode: presentationMode }),
    }),
  switchDemoRole: (role: DemoRole) =>
    apiFetch<{ user: User }>("/api/auth/demo/role", {
      method: "POST",
      body: JSON.stringify({ role }),
    }),
  getDemoState: () => apiFetch<DemoSessionState>("/api/backend/demo/state"),
  switchDemoScenario: (scenario: DemoScenarioKey) =>
    apiFetch<DemoSessionState>("/api/backend/demo/scenario", {
      method: "POST",
      body: JSON.stringify({ scenario }),
    }),
  triggerDemoUnexpectedRainfall: () =>
    apiFetch<UnexpectedRainfallResult & { state: DemoSessionState }>(
      "/api/backend/demo/unexpected-rainfall/trigger",
      { method: "POST" }
    ),
  clearDemoUnexpectedRainfall: (clearanceNote: string, verifiedRunoffSubsided = true) =>
    apiFetch<DemoSessionState>("/api/backend/demo/unexpected-rainfall/clear", {
      method: "POST",
      body: JSON.stringify({
        clearance_note: clearanceNote,
        verified_runoff_subsided: verifiedRunoffSubsided,
      }),
    }),
  resetDemoSession: () =>
    apiFetch<DemoSessionState>("/api/backend/demo/reset", { method: "POST" }),
};
