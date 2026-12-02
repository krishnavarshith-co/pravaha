export type OperatingMode = "normal" | "forecast" | "unexpected";
export type ViewContextMode = "topology" | "geographic";
export type CameraPreset = "overview" | "station" | "flow" | "outfall";
export type RiskCategory = "low" | "moderate" | "high" | "critical";

export interface GuidedStoryStep {
  stepNumber: number;
  title: string;
  description: string;
  badge: string;
  cameraPreset: CameraPreset;
  focusNodeId: string | null;
  mode?: OperatingMode;
  ensureFlowOn?: boolean;
  ctaHref?: string;
  ctaLabel?: string;
}

export interface CatchmentNode {
  id: string;
  locationId: string;
  name: string;
  shortLabel: string;
  subcatchmentTag: string;
  nodeType: "monitored" | "junction" | "outfall";
  isMonitored: boolean;
  isOutfall: boolean;
  drainageType: "open_channel" | "covered_channel" | "box_culvert" | "open_nala" | "junction" | "outfall";
  drainageTypeLabel: string;
  drainageWidthM: number;
  drainageDepthM: number;
  landUse: keyof typeof LAND_USE_SCORES | "infrastructure";
  landUseLabel: string;
  catchmentAreaKm2: number;
  travelTimeMin: number;
  position3d: [number, number, number];
  upstreamConnections: string[];
  downstreamConnections: string[];
  seededPlasticScore: number | null;
  seededDrainageScore: number | null;
  latestInspectionStatus: string;
  latestInspectionAgo: string;
  latestWeightKg: number | null;
  inspectionSummary: string;
  landUseExposureNote: string;
}

export interface CatchmentEdge {
  id: string;
  fromId: string;
  toId: string;
  tier: "tributary" | "trunk" | "direct";
}

export interface FactorBreakdown {
  key: "rainfall_intensity" | "antecedent_dry_period" | "historical_plastic" | "drainage_condition" | "land_use";
  label: string;
  baseWeight: number;
  adjustedWeight: number;
  normalizedValue: number | null;
  contributionPoints: number | null;
  status: "available" | "missing";
  detail: string;
}

export interface ComputedStationRisk {
  totalScore: number;
  category: RiskCategory;
  factors: FactorBreakdown[];
  missingWarnings: string[];
  primaryDrivers: string[];
  recommendedAction: string;
  safetyLockout: boolean;
}

export const WEIGHTS = {
  rainfall_intensity: 0.3,
  antecedent_dry_period: 0.2,
  historical_plastic: 0.2,
  drainage_condition: 0.15,
  land_use: 0.15,
} as const;

export const RAINFALL_MAX_MM_HR = 50.0;
export const DRY_DAYS_MAX = 30.0;

export const LAND_USE_SCORES: Record<string, number> = {
  market: 0.9,
  commercial: 0.85,
  residential_dense: 0.75,
  mixed: 0.7,
  industrial: 0.65,
  residential: 0.6,
  open: 0.3,
  park: 0.2,
};

export interface OperatingModeConfig {
  id: OperatingMode;
  label: string;
  shortTag: string;
  defaultRainfallMmHr: number;
  defaultDryDays: number;
  flowIntensityMultiplier: number;
  summary: string;
  operationalDirective: string;
  scenarioLabel: string;
}

export const OPERATING_MODES: Record<OperatingMode, OperatingModeConfig> = {
  normal: {
    id: "normal",
    label: "Normal Monitoring",
    shortTag: "Baseline",
    defaultRainfallMmHr: 8,
    defaultDryDays: 12,
    flowIntensityMultiplier: 0.5,
    summary: "Calm baseline monitoring across tributary channels with safe field crew access.",
    operationalDirective: "Routine inspection & dry-weather source-cleanup scheduling active.",
    scenarioLabel: "Simulated Normal Monitoring (8 mm/hr · 12 dry days)",
  },
  forecast: {
    id: "forecast",
    label: "Forecast Rainfall",
    shortTag: "Pre-Storm",
    defaultRainfallMmHr: 24,
    defaultDryDays: 12,
    flowIntensityMultiplier: 1.05,
    summary: "Pre-storm forecast scenario (~140 min conceptual lead window before onset).",
    operationalDirective: "Prioritize highest-risk accessible drainage sites before first flush hits.",
    scenarioLabel: "Simulated Forecast Scenario (24 mm/hr · 12 dry days)",
  },
  unexpected: {
    id: "unexpected",
    label: "Unexpected Rainfall",
    shortTag: "Storm Lockout",
    defaultRainfallMmHr: 34,
    defaultDryDays: 8,
    flowIntensityMultiplier: 1.7,
    summary: "Rapid unforecasted cloudburst onset driving elevated runoff toward bay outfall.",
    operationalDirective: "Safety Lockout: In-drain entry prohibited. Perimeter grates & outfall capture only.",
    scenarioLabel: "Simulated Unexpected Squall (34 mm/hr · 8 dry days)",
  },
};

export const CATCHMENT_NODES: CatchmentNode[] = [
  {
    id: "loc-001",
    locationId: "MUM-DR-001",
    name: "Bandra Bazaar Channel",
    shortLabel: "Bandra Channel",
    subcatchmentTag: "Western Commercial Catchment",
    nodeType: "monitored",
    isMonitored: true,
    isOutfall: false,
    drainageType: "open_channel",
    drainageTypeLabel: "Open Channel",
    drainageWidthM: 1.8,
    drainageDepthM: 1.2,
    landUse: "commercial",
    landUseLabel: "Commercial Corridor",
    catchmentAreaKm2: 1.35,
    travelTimeMin: 24,
    position3d: [-2.4, 0.56, -1.1],
    upstreamConnections: [],
    downstreamConnections: ["junc-001"],
    seededPlasticScore: 0.75,
    seededDrainageScore: 0.58,
    latestInspectionStatus: "Verified · Heavy Litter",
    latestInspectionAgo: "18h ago",
    latestWeightKg: 6.4,
    inspectionSummary: "6.40 kg PET/film cleared prior cycle; active commercial wrapper inflow persists.",
    landUseExposureNote: "High retail footfall with continuous single-use packaging runoff into open curb inlets.",
  },
  {
    id: "loc-002",
    locationId: "MUM-DR-002",
    name: "Santacruz West Culvert",
    shortLabel: "Santacruz Culvert",
    subcatchmentTag: "Northern Residential Ridge",
    nodeType: "monitored",
    isMonitored: true,
    isOutfall: false,
    drainageType: "covered_channel",
    drainageTypeLabel: "Covered Channel",
    drainageWidthM: 1.3,
    drainageDepthM: 0.95,
    landUse: "residential_dense",
    landUseLabel: "Dense Residential",
    catchmentAreaKm2: 0.95,
    travelTimeMin: 31,
    position3d: [-0.8, 0.72, -2.5],
    upstreamConnections: [],
    downstreamConnections: ["junc-001"],
    seededPlasticScore: 0.25,
    seededDrainageScore: 0.22,
    latestInspectionStatus: "Verified · Clear Flow",
    latestInspectionAgo: "2d ago",
    latestWeightKg: 2.1,
    inspectionSummary: "Sub-surface culvert remains largely unobstructed after preventive maintenance sweep.",
    landUseExposureNote: "Covered residential lateral limits direct windblown dumping except during street wash.",
  },
  {
    id: "loc-003",
    locationId: "MUM-DR-003",
    name: "Dharavi Link Collector",
    shortLabel: "Dharavi Collector",
    subcatchmentTag: "Northeast Mixed Collector",
    nodeType: "monitored",
    isMonitored: true,
    isOutfall: false,
    drainageType: "box_culvert",
    drainageTypeLabel: "Box Culvert",
    drainageWidthM: 2.5,
    drainageDepthM: 1.8,
    landUse: "mixed",
    landUseLabel: "Mixed Urban (Partial Obs.)",
    catchmentAreaKm2: 1.8,
    travelTimeMin: 28,
    position3d: [1.8, 0.54, -1.75],
    upstreamConnections: [],
    downstreamConnections: ["junc-001"],
    seededPlasticScore: null,
    seededDrainageScore: null,
    latestInspectionStatus: "Partial Telemetry · Re-weighted",
    latestInspectionAgo: "No baseline obs.",
    latestWeightKg: null,
    inspectionSummary: "Intentional missing-data benchmark: scores proportionally re-weighted across available factors.",
    landUseExposureNote: "Mixed informal and light-workshop watershed requiring field visual verification.",
  },
  {
    id: "loc-004",
    locationId: "MUM-DR-004",
    name: "Worli Market Nala",
    shortLabel: "Worli Market Nala",
    subcatchmentTag: "Southern Coastal Trunk",
    nodeType: "monitored",
    isMonitored: true,
    isOutfall: false,
    drainageType: "open_nala",
    drainageTypeLabel: "Open Nala",
    drainageWidthM: 3.0,
    drainageDepthM: 2.0,
    landUse: "market",
    landUseLabel: "Open-Air Market",
    catchmentAreaKm2: 2.1,
    travelTimeMin: 18,
    position3d: [-1.75, 0.4, 1.45],
    upstreamConnections: [],
    downstreamConnections: ["outfall-001"],
    seededPlasticScore: 0.9,
    seededDrainageScore: 0.8,
    latestInspectionStatus: "Verified · Silt & Bottleneck",
    latestInspectionAgo: "8h ago",
    latestWeightKg: 14.6,
    inspectionSummary: "14.60 kg heavy accumulation recorded; high blockage velocity risk into bay outfall.",
    landUseExposureNote: "High-density vegetable & fish market frontage with heavy bag, foam, and film loading.",
  },
  {
    id: "loc-005",
    locationId: "MUM-DR-005",
    name: "Mahim Causeway Screen",
    shortLabel: "Mahim Screen",
    subcatchmentTag: "Pre-Outfall Estuary Interceptor",
    nodeType: "monitored",
    isMonitored: true,
    isOutfall: false,
    drainageType: "open_channel",
    drainageTypeLabel: "Open Channel + Grate",
    drainageWidthM: 2.8,
    drainageDepthM: 1.7,
    landUse: "mixed",
    landUseLabel: "Pre-Outfall Grate",
    catchmentAreaKm2: 1.65,
    travelTimeMin: 15,
    position3d: [0.9, 0.24, 0.6],
    upstreamConnections: ["junc-001"],
    downstreamConnections: ["outfall-001"],
    seededPlasticScore: 0.55,
    seededDrainageScore: 0.52,
    latestInspectionStatus: "Verified · Moderate Screen Load",
    latestInspectionAgo: "1d ago",
    latestWeightKg: 5.8,
    inspectionSummary: "Receives converged flow from MUM-DR-001/002/003 via MUM-JUNC-A before bay discharge.",
    landUseExposureNote: "Final mechanical interception point guarding coastal receiving water from upstream surge.",
  },
  {
    id: "junc-001",
    locationId: "MUM-JUNC-A",
    name: "Central Catchment Junction",
    shortLabel: "Junction A",
    subcatchmentTag: "Conceptual Confluence Node",
    nodeType: "junction",
    isMonitored: false,
    isOutfall: false,
    drainageType: "junction",
    drainageTypeLabel: "Hydraulic Confluence",
    drainageWidthM: 3.4,
    drainageDepthM: 2.1,
    landUse: "infrastructure",
    landUseLabel: "Confluence Chamber",
    catchmentAreaKm2: 4.1,
    travelTimeMin: 12,
    position3d: [-0.15, 0.36, -0.55],
    upstreamConnections: ["loc-001", "loc-002", "loc-003"],
    downstreamConnections: ["loc-005"],
    seededPlasticScore: null,
    seededDrainageScore: null,
    latestInspectionStatus: "Supporting Network Node",
    latestInspectionAgo: "Structural node",
    latestWeightKg: null,
    inspectionSummary: "Collects upstream Bandra, Santacruz, and Dharavi branches before routing to Mahim Screen.",
    landUseExposureNote: "Non-monitored hydraulic transfer junction in the conceptual network.",
  },
  {
    id: "outfall-001",
    locationId: "MUM-OUT-01",
    name: "Conceptual Bay Outfall",
    shortLabel: "Bay Outfall 01",
    subcatchmentTag: "Arabian Sea Discharge Margin",
    nodeType: "outfall",
    isMonitored: false,
    isOutfall: true,
    drainageType: "outfall",
    drainageTypeLabel: "Coastal Outfall",
    drainageWidthM: 4.5,
    drainageDepthM: 2.4,
    landUse: "infrastructure",
    landUseLabel: "Coastal Outfall Basin",
    catchmentAreaKm2: 7.85,
    travelTimeMin: 0,
    position3d: [2.25, 0.04, 1.8],
    upstreamConnections: ["loc-004", "loc-005"],
    downstreamConnections: [],
    seededPlasticScore: null,
    seededDrainageScore: null,
    latestInspectionStatus: "Terminal Discharge Point",
    latestInspectionAgo: "Coastal margin",
    latestWeightKg: null,
    inspectionSummary: "Conceptual receiving marine interface where uncaptured first-flush debris exits catchment.",
    landUseExposureNote: "Tidal outlet served by Mahim Causeway Screen and Worli Market Nala.",
  },
];

export const CATCHMENT_EDGES: CatchmentEdge[] = CATCHMENT_NODES.flatMap((node) =>
  node.downstreamConnections.map((targetId) => {
    const tier: CatchmentEdge["tier"] =
      node.id === "loc-004"
        ? "direct"
        : node.id === "junc-001" || targetId === "outfall-001"
          ? "trunk"
          : "tributary";
    return {
      id: `${node.id}->${targetId}`,
      fromId: node.id,
      toId: targetId,
      tier,
    };
  })
);

/**
 * Computes illustrative relative risk score (0-100) mirroring backend `risk_engine.py`:
 * Weights: 0.30 rainfall, 0.20 dry days, 0.20 plastic history, 0.15 drainage condition, 0.15 land use.
 * Missing historical/drainage values trigger explicit warnings and proportional weight renormalization.
 */
export function calculateCatchmentRisk(
  node: CatchmentNode,
  rainfallMmHr: number | null,
  antecedentDryDays: number | null,
  mode: OperatingMode
): ComputedStationRisk {
  if (!node.isMonitored) {
    return {
      totalScore: 0,
      category: "low",
      factors: [],
      missingWarnings: [],
      primaryDrivers: ["Supporting topological infrastructure node"],
      recommendedAction: node.isOutfall
        ? "Monitor coastal tidal plume & verify upstream Mahim Screen + Worli interception."
        : "Route confluence telemetry from upstream branches MUM-DR-001, MUM-DR-002, MUM-DR-003.",
      safetyLockout: mode === "unexpected",
    };
  }

  const rainVal =
    rainfallMmHr !== null && Number.isFinite(rainfallMmHr)
      ? Math.min(Math.max(rainfallMmHr, 0) / RAINFALL_MAX_MM_HR, 1.0)
      : null;
  const dryVal =
    antecedentDryDays !== null && Number.isFinite(antecedentDryDays)
      ? Math.min(Math.max(antecedentDryDays, 0) / DRY_DAYS_MAX, 1.0)
      : null;
  const landUseVal = LAND_USE_SCORES[node.landUse] ?? 0.5;

  const rawEntries: Array<{
    key: FactorBreakdown["key"];
    label: string;
    weight: number;
    value: number | null;
    missingWarning: string;
    detail: string;
  }> = [
    {
      key: "rainfall_intensity",
      label: "Rainfall Intensity",
      weight: WEIGHTS.rainfall_intensity,
      value: rainVal,
      missingWarning: "Missing rainfall intensity input",
      detail:
        rainfallMmHr !== null
          ? `${rainfallMmHr.toFixed(0)} mm/hr scenario / ${RAINFALL_MAX_MM_HR} mm/hr ref.`
          : "No scenario rainfall provided",
    },
    {
      key: "antecedent_dry_period",
      label: "Antecedent Dry Period",
      weight: WEIGHTS.antecedent_dry_period,
      value: dryVal,
      missingWarning: "Missing antecedent dry days",
      detail:
        antecedentDryDays !== null
          ? `${antecedentDryDays.toFixed(0)} dry days / ${DRY_DAYS_MAX} days ref.`
          : "No dry-period duration provided",
    },
    {
      key: "historical_plastic",
      label: "Historical Plastic Load",
      weight: WEIGHTS.historical_plastic,
      value: node.seededPlasticScore,
      missingWarning: "Missing observed plastic accumulation history",
      detail:
        node.seededPlasticScore !== null
          ? `${Math.round(node.seededPlasticScore * 100)}% baseline accumulation factor`
          : "No verified historical observation yet",
    },
    {
      key: "drainage_condition",
      label: "Drainage Condition",
      weight: WEIGHTS.drainage_condition,
      value: node.seededDrainageScore,
      missingWarning: "Missing recent drainage condition inspection",
      detail:
        node.seededDrainageScore !== null
          ? `${Math.round(node.seededDrainageScore * 100)}% hydraulic obstruction index`
          : "Awaiting field obstruction inspection",
    },
    {
      key: "land_use",
      label: "Land-Use Exposure",
      weight: WEIGHTS.land_use,
      value: landUseVal,
      missingWarning: "Missing land-use exposure classification",
      detail: `${node.landUseLabel} (${Math.round(landUseVal * 100)}% exposure)`,
    },
  ];

  const missingWarnings = rawEntries
    .filter((entry) => entry.value === null)
    .map((entry) => entry.missingWarning);

  const availableWeight = rawEntries.reduce(
    (sum, entry) => (entry.value !== null ? sum + entry.weight : sum),
    0
  );

  let weightedSum = 0;
  const factors: FactorBreakdown[] = rawEntries.map((entry) => {
    if (entry.value === null || availableWeight <= 0) {
      return {
        key: entry.key,
        label: entry.label,
        baseWeight: entry.weight,
        adjustedWeight: 0,
        normalizedValue: null,
        contributionPoints: null,
        status: "missing",
        detail: entry.detail,
      };
    }

    const adjustedWeight = entry.weight / availableWeight;
    const contribution = entry.value * adjustedWeight;
    weightedSum += contribution;
    return {
      key: entry.key,
      label: entry.label,
      baseWeight: entry.weight,
      adjustedWeight,
      normalizedValue: entry.value,
      contributionPoints: Math.round(contribution * 1000) / 10,
      status: "available",
      detail: entry.detail,
    };
  });

  const totalScore = Math.round(weightedSum * 1000) / 10;
  const category: RiskCategory =
    totalScore <= 25
      ? "low"
      : totalScore <= 50
        ? "moderate"
        : totalScore <= 75
          ? "high"
          : "critical";

  const sortedAvailable = [...factors]
    .filter((f) => f.status === "available" && f.contributionPoints !== null)
    .sort((a, b) => (b.contributionPoints ?? 0) - (a.contributionPoints ?? 0));

  const primaryDrivers = sortedAvailable
    .slice(0, 2)
    .map((f) => `${f.label} (${f.contributionPoints?.toFixed(1)} pts)`);

  const safetyLockout = mode === "unexpected";
  let recommendedAction: string;
  if (safetyLockout) {
    recommendedAction =
      category === "high" || category === "critical"
        ? "Safety Hold: Active runoff surge — prohibit inside-drain entry; deploy perimeter sandbags & monitor outfall containment."
        : "Safety Hold: Monitor stormwater velocity from safe surface perimeter until post-rain clearance window opens.";
  } else if (missingWarnings.length > 0) {
    recommendedAction =
      "Field Inspection Required: Missing local plastic & blockage telemetry — schedule visual check prior to dispatch.";
  } else if (category === "critical" || category === "high") {
    recommendedAction =
      mode === "forecast"
        ? `High Priority Pre-Storm Sweep (~${node.travelTimeMin} min crew travel): Clear ${node.drainageTypeLabel.toLowerCase()} before peak runoff.`
        : `Schedule targeted maintenance removal at ${node.shortLabel} while dry-weather channel access is safe.`;
  } else if (category === "moderate") {
    recommendedAction =
      "Maintain surveillance cadence and pre-stage grate cleaning tools for rapid RainClock dispatch if rainfall spikes.";
  } else {
    recommendedAction =
      "Nominal hydraulic flow — retain routine scheduled check without emergency crew reallocation.";
  }

  return {
    totalScore,
    category,
    factors,
    missingWarnings,
    primaryDrivers,
    recommendedAction,
    safetyLockout,
  };
}

export function getRiskPaletteColor(category: RiskCategory | string | undefined, isOutfall?: boolean, isJunction?: boolean): string {
  if (isOutfall) return "#C7AD7D";
  if (isJunction) return "#65CFC0";
  switch ((category || "").toLowerCase()) {
    case "low":
      return "#65CFC0";
    case "moderate":
      return "#D59D53";
    case "high":
      return "#D97838";
    case "critical":
      return "#E46F6B";
    default:
      return "#A4B0B8";
  }
}

function distToSegmentSq(
  px: number,
  pz: number,
  ax: number,
  az: number,
  bx: number,
  bz: number
): number {
  const vx = bx - ax;
  const vz = bz - az;
  const wx = px - ax;
  const wz = pz - az;
  const lenSq = vx * vx + vz * vz;
  const t = lenSq > 1e-6 ? Math.max(0, Math.min(1, (wx * vx + wz * vz) / lenSq)) : 0;
  const dx = px - (ax + t * vx);
  const dz = pz - (az + t * vz);
  return dx * dx + dz * dz;
}

/**
 * Analytical coastal-catchment diorama terrain heightmap Y(x, z):
 * Includes watershed ridges, carved drainage swales along conceptual corridors,
 * and a smoothly curved coastal bay shoreline sloping below Y=0 at the outfall margin.
 */
export function sampleCatchmentTerrainHeight(x: number, z: number): number {
  const slope = Math.max(-0.26, -0.068 * x - 0.082 * z + 0.16);

  const northRidge = 0.34 * Math.exp(-((x + 0.8) ** 2 / 7.2 + (z + 2.55) ** 2 / 4.2));
  const westBazaar = 0.24 * Math.exp(-((x + 2.45) ** 2 / 5.4 + (z + 1.15) ** 2 / 4.4));
  const eastDharavi = 0.27 * Math.exp(-((x - 1.85) ** 2 / 5.6 + (z + 1.8) ** 2 / 4.2));
  const worliRidge = 0.21 * Math.exp(-((x + 1.8) ** 2 / 5.0 + (z - 1.45) ** 2 / 3.9));

  // Subtle carved drainage swales along network edges so conduits seat inside realistic valleys
  const swaleSegments: Array<[number, number, number, number]> = [
    [-2.4, -1.1, -0.15, -0.55],
    [-0.8, -2.5, -0.15, -0.55],
    [1.8, -1.75, -0.15, -0.55],
    [-0.15, -0.55, 0.9, 0.6],
    [0.9, 0.6, 2.25, 1.8],
    [-1.75, 1.45, 2.25, 1.8],
  ];
  let swaleDepth = 0;
  for (const [ax, az, bx, bz] of swaleSegments) {
    const d2 = distToSegmentSq(x, z, ax, az, bx, bz);
    swaleDepth = Math.max(swaleDepth, 0.065 * Math.exp(-d2 / 0.14));
  }

  // Smooth scalloped coastal bay shoreline strictly SE of MUM-OUT-01 seawall headwall
  const bayCore = 0.42 * Math.exp(-((x - 3.35) ** 2 / 3.1 + (z - 2.65) ** 2 / 2.5));
  const outerBay = 0.28 * Math.exp(-((x - 4.25) ** 2 / 4.2 + (z - 3.3) ** 2 / 3.4));

  // Gentle organic elevation ripples
  const contourWave =
    0.036 * Math.sin(x * 0.82 + 0.3) * Math.cos(z * 0.74) +
    0.018 * Math.cos(x * 1.5 - z * 1.15);

  const raw = slope + northRidge + westBazaar + eastDharavi + worliRidge - swaleDepth - bayCore - outerBay + contourWave;
  return Math.max(-0.32, Math.min(0.95, raw));
}

export const GUIDED_STORY_STEPS: GuidedStoryStep[] = [
  {
    stepNumber: 1,
    title: "Observe the monitoring stations",
    description:
      "Five field monitoring stations track channel blockage, litter loading, and land-use exposure across distinct urban drainage sub-catchments.",
    badge: "Step 1 · Network Baseline",
    cameraPreset: "overview",
    focusNodeId: null,
    mode: "normal",
    ensureFlowOn: true,
  },
  {
    stepNumber: 2,
    title: "Show the illustrative forecast rainfall scenario",
    description:
      "Switching to Forecast Rainfall (24 mm/hr after 12 dry days) weights rainfall intensity (30%) and dry buildup (20%) across all monitored nodes.",
    badge: "Step 2 · Forecast Scenario",
    cameraPreset: "overview",
    focusNodeId: null,
    mode: "forecast",
    ensureFlowOn: true,
  },
  {
    stepNumber: 3,
    title: "Highlight the higher-risk stations",
    description:
      "Worli Market Nala (MUM-DR-004 · 65.9) rises to top priority from open-air market accumulation (14.6 kg recorded) and high blockage vulnerability.",
    badge: "Step 3 · Priority Detection",
    cameraPreset: "station",
    focusNodeId: "loc-004",
    mode: "forecast",
    ensureFlowOn: true,
  },
  {
    stepNumber: 4,
    title: "Animate conceptual downstream flow",
    description:
      "Upstream tributaries (Bandra, Santacruz, Dharavi) converge at Central Junction MUM-JUNC-A before passing through Mahim Causeway Screen.",
    badge: "Step 4 · Downstream Transport",
    cameraPreset: "flow",
    focusNodeId: "loc-005",
    mode: "forecast",
    ensureFlowOn: true,
  },
  {
    stepNumber: 5,
    title: "Follow the network to the outfall",
    description:
      "Uncaptured first-flush stormwater exits through Coastal Bay Outfall MUM-OUT-01 into the receiving bay margin (illustrative hydrological boundary).",
    badge: "Step 5 · Outfall Interface",
    cameraPreset: "outfall",
    focusNodeId: "outfall-001",
    mode: "forecast",
    ensureFlowOn: true,
  },
  {
    stepNumber: 6,
    title: "Plan RainClock intervention before storm arrival",
    description:
      "With pre-storm lead time, RainClock sequences safe, travel-feasible cleanups at top priority channels before runoff makes entry unsafe.",
    badge: "Step 6 · RainClock Intervention",
    cameraPreset: "overview",
    focusNodeId: null,
    mode: "forecast",
    ensureFlowOn: true,
    ctaHref: "/rainclock",
    ctaLabel: "Explore RainClock Planner",
  },
];
