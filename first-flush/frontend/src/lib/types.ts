export type DemoRole = "admin" | "field_operator" | "analyst";
export type DemoScenarioKey = "normal" | "forecast" | "unexpected" | "recovery";

export interface User {
  id: string;
  email: string;
  full_name: string;
  role: "admin" | "field_operator" | "analyst" | string;
  is_active: boolean;
  created_at: string;
  is_demo?: boolean;
  demo_session_id?: string | null;
}

export interface UserSummary {
  id: string;
  full_name: string;
  role: string;
}

export interface MonitoringLocation {
  id: string;
  location_id: string;
  name: string;
  description?: string | null;
  latitude: number;
  longitude: number;
  node_type: "monitored" | "junction" | "outfall" | string;
  is_monitored: boolean;
  is_outfall: boolean;
  drainage_type?: string | null;
  drainage_width_m?: number | null;
  drainage_depth_m?: number | null;
  land_use?: string | null;
  upstream_connections: string[];
  downstream_connections: string[];
  catchment_area_km2?: number | null;
  travel_time_from_depot_min?: number | null;
  is_accessible: boolean;
  accessibility_note?: string | null;
  created_at: string;
}

export interface Observation {
  id: string;
  location_id: string;
  observer_id: string;
  rain_event_id?: string | null;
  observation_date: string;
  drainage_condition?: string | null;
  blockage_percentage?: number | null;
  water_level?: string | null;
  surrounding_cleanliness?: string | null;
  plastic_accumulation?: string | null;
  litter_categories: string[];
  before_photo_url?: string | null;
  after_photo_url?: string | null;
  cleaning_performed: boolean;
  cleaning_method?: string | null;
  cleaning_duration_min?: number | null;
  measured_weight_kg?: number | null;
  weight_is_measured: boolean;
  ai_analysis?: Record<string, unknown> | null;
  ai_model_version?: string | null;
  ai_inference_timestamp?: string | null;
  ai_review_status?: string | null;
  ai_operator_corrections?: {
    reviewed_by?: string;
    reviewed_at?: string;
    reviewed_categories?: string[];
    corrected_count_estimate?: number | null;
    manual_review_notes?: string | null;
    approved?: boolean;
  } | null;
  notes?: string | null;
  status: "draft" | "submitted" | string;
  created_at: string;
  updated_at: string;
}

export interface FactorContribution {
  raw_value: number | null;
  weight: number;
  adjusted_weight: number;
  contribution: number | null;
  status: "available" | "missing" | string;
}

export interface RiskAssessment {
  id: string;
  location_id: string;
  assessment_date: string;
  rainfall_intensity_mm_hr?: number | null;
  antecedent_dry_days?: number | null;
  historical_plastic_score?: number | null;
  drainage_condition_score?: number | null;
  land_use_score?: number | null;
  total_risk_score?: number | null;
  risk_category?: "low" | "moderate" | "high" | "critical" | string | null;
  factor_contributions?: Record<string, FactorContribution> | null;
  missing_data_warnings: string[];
  data_sources?: Record<string, unknown> | null;
  scenario_type: string;
  scoring_version: string;
  created_at: string;
}

export interface ForecastPoint {
  id: string;
  source: string;
  retrieval_timestamp: string;
  forecast_time: string;
  precipitation_mm?: number | null;
  precipitation_probability?: number | null;
  temperature_c?: number | null;
  wind_speed_kmh?: number | null;
  humidity_pct?: number | null;
  weather_code?: number | null;
  data_kind: "forecast" | "observed" | string;
  is_demo_data: boolean;
}

export interface RainEvent {
  id: string;
  event_type: string;
  title?: string | null;
  start_time: string;
  end_time?: string | null;
  intensity_mm_hr?: number | null;
  total_mm?: number | null;
  was_forecast: boolean;
  forecast_deviation_mm?: number | null;
  affected_location_ids: string[];
  is_simulated_trigger: boolean;
  notes?: string | null;
  created_by?: string | null;
  created_at: string;
}

export interface RequestActivity {
  action: string;
  by?: string;
  role?: string;
  comment?: string;
  at: string;
  assigned_to_name?: string;
}

export interface RequestItem {
  id: string;
  request_number?: string | null;
  location_id: string;
  request_type: string;
  title?: string | null;
  description?: string | null;
  priority: string;
  source_event_id?: string | null;
  created_by: string;
  assigned_to?: string | null;
  status: string;
  attachments: unknown[];
  activity_history: RequestActivity[];
  created_at: string;
  updated_at: string;
}

export interface RecoveryRecord {
  id: string;
  recovery_number?: string | null;
  observation_id?: string | null;
  request_id?: string | null;
  rain_event_id?: string | null;
  location_id: string;
  collection_date: string;
  collector_id: string;
  material_categories: string[];
  measured_weight_kg?: number | null;
  weight_is_verified: boolean;
  photo_evidence_urls: string[];
  verification_status: "pending" | "verified" | "rejected" | string;
  verified_by?: string | null;
  verified_at?: string | null;
  transfer_destination?: string | null;
  partner_accepted: boolean;
  partner_acceptance_evidence?: string | null;
  receipt_reference?: string | null;
  qr_code_data?: string | null;
  notes?: string | null;
  created_at: string;
  updated_at: string;
}

export interface RainClockTask {
  team_id: string;
  location_db_id: string;
  location_id: string;
  location_name: string;
  risk_score: number | null;
  risk_category: string;
  priority_rank: number;
  start_time: string;
  end_time: string;
  travel_min: number;
  inspection_min: number;
  cleaning_min: number;
  buffer_before_rain_min: number;
  feasible: boolean;
}

export interface RainClockStrategyItem {
  label: string;
  locations_covered: number;
  high_risk_covered: number;
  total_risk_score_addressed: number;
  feasible_within_window: boolean;
  description: string;
}

export interface RainClockPlan {
  plan_token?: string;
  assignments: Array<{ team_id: string; tasks: RainClockTask[]; elapsed_min: number }>;
  unassigned: Array<{
    location: { name?: string; location_id?: string; risk_category?: string; risk_score?: number | null };
    reason: string;
    safety_blocked?: boolean;
    alternative?: string | null;
  }>;
  warnings: string[];
  comparison: {
    routine: RainClockStrategyItem;
    risk_only: RainClockStrategyItem;
    rainclock: RainClockStrategyItem;
    note: string;
  };
  total_available_minutes: number;
  usable_window_minutes: number;
  safety_buffer_minutes: number;
  computed_at: string;
  requires_human_approval: boolean;
  is_simulated: boolean;
}

export interface UnexpectedRainfallResult {
  event: RainEvent;
  safety_protocol: string;
  reassessed_locations: Array<{
    location_id: string;
    code: string;
    name: string;
    risk_score: number | null;
    risk_category: string | null;
    historically_vulnerable: boolean;
    active_drain_entry_blocked: boolean;
  }>;
  generated_requests: Array<{
    id: string;
    request_number: string;
    location_name: string;
    priority: string;
  }>;
}

export interface AnalyticsSummary {
  total_observations: number;
  submitted_observations: number;
  total_cleanups: number;
  total_weight_kg: number;
  verified_weight_kg: number;
  partner_accepted_kg: number;
  partner_accepted_count: number;
  total_requests: number;
  pending_requests: number;
  completed_requests: number;
  task_completion_rate_pct: number;
  active_locations: number;
  supporting_nodes: number;
  verified_recoveries: number;
  unverified_recoveries: number;
  rain_events_count: number;
  sites_with_missing_data: number;
  risk_distribution: Record<string, number>;
  inspections_per_location: Array<{
    location_id: string;
    code: string;
    name: string;
    observations: number;
    cleanups: number;
    measured_weight_kg: number;
  }>;
  recent_observations: Array<{
    id: string;
    location_id: string;
    location_code: string;
    location_name: string;
    date: string | null;
    status: string;
    plastic_accumulation?: string | null;
    weight_kg?: number | null;
    weight_is_measured: boolean;
  }>;
  hourly_rainfall?: Array<{
    forecast_time: string | null;
    precipitation_mm: number;
    data_kind: string;
    source: string;
  }>;
  request_status_breakdown?: Array<{
    status: string;
    label: string;
    count: number;
  }>;
  before_after_comparison?: {
    total_observations: number;
    with_before_photo: number;
    with_after_photo: number;
    with_both_photos: number;
    cleanup_completed: number;
    average_blockage_pct: number;
  };
  rainclock_feasibility?: {
    feasible_count: number;
    deferred_count: number;
    usable_window_minutes: number;
    safety_buffer_minutes: number;
    safety_lockout_active?: boolean;
    comparison?: {
      routine?: RainClockStrategyItem;
      risk_only?: RainClockStrategyItem;
      rainclock?: RainClockStrategyItem;
      note?: string;
    };
  };
  recovery_traceability?: Array<{
    id: string;
    recovery_number?: string | null;
    location_id: string;
    location_code: string;
    location_name: string;
    measured_weight_kg: number;
    photo_count: number;
    verification_status: string;
    weight_is_verified: boolean;
    partner_accepted: boolean;
    transfer_destination?: string | null;
    receipt_reference?: string | null;
    collection_date?: string | null;
  }>;
  audit_trail?: Array<{
    id: string;
    action: string;
    entity_type?: string | null;
    entity_id?: string | null;
    details?: Record<string, unknown> | null;
    timestamp?: string | null;
  }>;
  is_demo_session?: boolean;
  demo_scenario_key?: DemoScenarioKey | null;
  safety_lockout_active?: boolean;
  data_freshness: {
    latest_observation_at: string | null;
    forecast_source: string;
    forecast_is_demo: boolean;
    forecast_retrieved_at: string | null;
  };
  provenance_note: string;
}

export interface DemoSessionState {
  demo_session_id: string;
  scenario_key: DemoScenarioKey;
  scenario_name: string;
  safety_lockout_active: boolean;
  supervisor_cleared: boolean;
  cleared_by?: string | null;
  cleared_at?: string | null;
  clearance_note?: string | null;
  active_rainfall_mm_hr: number;
  forecast_peak_mm_hr: number;
  dry_days: number;
  forecast_lead_hours: number;
  active_role: DemoRole | string;
  updated_at: string;
  affected_requests: Array<{
    id: string;
    request_number?: string | null;
    location_id: string;
    location_name: string;
    request_type: string;
    title?: string | null;
    status: string;
    priority: string;
  }>;
  audit_logs: Array<{
    id: string;
    action: string;
    entity_type?: string | null;
    entity_id?: string | null;
    details?: Record<string, unknown> | null;
    timestamp?: string | null;
  }>;
  is_offline_ready: boolean;
  is_simulated: boolean;
}

export interface VisionStatus {
  available: boolean;
  provider?: string | null;
  model?: string | null;
  reason?: string;
}

export interface HealthStatus {
  status: string;
  version: string;
  environment?: string;
}
