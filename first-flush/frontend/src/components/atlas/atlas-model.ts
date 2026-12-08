import type {
  MonitoringLocation,
  Observation,
  RainClockPlan,
  RecoveryRecord,
  RequestItem,
  RiskAssessment,
} from "@/lib/types";

export const ATLAS_PALETTE = {
  porcelainIvory: "#F8F7F2",
  pearlWhite: "#FDFCF9",
  atlanticInk: "#172D2B",
  deepOceanJade: "#19463F",
  glacierBlue: "#A5C9D1",
  mineralSage: "#B8CBC3",
  champagneBronze: "#B69A70",
} as const;

export const RISK_COLORS: Record<string, string> = {
  low: "#387D69",
  moderate: "#B28B39",
  high: "#C47743",
  critical: "#B74B49",
};

export const riskColor = (category?: string | null): string =>
  RISK_COLORS[category || ""] || "#73847D";

export type AtlasView = "map" | "3d" | "topology";

export type MapStyleId =
  | "coastal_atlas"
  | "satellite"
  | "architectural_3d"
  | "infrastructure"
  | "risk";

export interface MapStyleMeta {
  id: MapStyleId;
  label: string;
  shortLabel: string;
  description: string;
  defaultPitch: number;
  defaultBearing: number;
  attribution: string;
}

export const MAP_STYLES: MapStyleMeta[] = [
  {
    id: "coastal_atlas",
    label: "Coastal Atlas",
    shortLabel: "Coastal Atlas",
    description: "Porcelain ivory cartography with glacier-blue water and clean readable labels.",
    defaultPitch: 34,
    defaultBearing: -8,
    attribution: "© OpenStreetMap contributors · OpenFreeMap",
  },
  {
    id: "satellite",
    label: "Satellite Intelligence",
    shortLabel: "Satellite",
    description: "High-resolution aerial reference imagery paired with Mumbai catchment vectors.",
    defaultPitch: 24,
    defaultBearing: 0,
    attribution: "Imagery © Esri, Vantor, Earthstar Geographics, GIS User Community",
  },
  {
    id: "architectural_3d",
    label: "Architectural 3D",
    shortLabel: "3D Buildings",
    description: "OpenStreetMap 3D building extrusions & Terrarium DEM hillshade relief.",
    defaultPitch: 52,
    defaultBearing: -18,
    attribution: "© OpenStreetMap · OpenFreeMap · AWS Mapzen Terrarium",
  },
  {
    id: "infrastructure",
    label: "Infrastructure Intelligence",
    shortLabel: "Infrastructure",
    description: "Restrained canvas spotlighting tributary channels, junction, flow, and outfall.",
    defaultPitch: 30,
    defaultBearing: -6,
    attribution: "© OpenStreetMap contributors · Conceptual PRAVAHA Network",
  },
  {
    id: "risk",
    label: "Risk Intelligence",
    shortLabel: "Risk Focus",
    description: "Minimal basemap foregrounding 5-factor weighted station prioritization.",
    defaultPitch: 22,
    defaultBearing: 0,
    attribution: "© OpenStreetMap contributors · Illustrative Heuristic Scoring",
  },
];

export type LayerKey =
  | "basemap"
  | "satellite"
  | "terrain"
  | "buildings"
  | "network"
  | "stations"
  | "observations"
  | "risk"
  | "riskHalos"
  | "rainfall"
  | "rainclock"
  | "safety"
  | "recovery";

export interface LayerState {
  visible: boolean;
  opacity: number;
}

export type AtlasLayersConfig = Record<LayerKey, LayerState>;

export interface LayerMeta {
  key: LayerKey;
  label: string;
  provenance: "Open Data" | "Reference" | "Conceptual" | "Observed" | "Forecast" | "Simulated";
  hasOpacity: boolean;
  description: string;
}

export const LAYER_CATALOG: LayerMeta[] = [
  { key: "basemap", label: "Geographic basemap", provenance: "Open Data", hasOpacity: true, description: "OpenFreeMap vector roads, coastline, landuse & place names." },
  { key: "satellite", label: "Satellite imagery", provenance: "Reference", hasOpacity: true, description: "Esri World Imagery reference layer (not live satellite feed)." },
  { key: "terrain", label: "Terrain elevation", provenance: "Open Data", hasOpacity: true, description: "Mapterhorn open Copernicus/Terrarium DEM elevation & hillshade relief." },
  { key: "buildings", label: "Building infrastructure", provenance: "Open Data", hasOpacity: true, description: "OSM 3D building footprints extruded by height metadata." },
  { key: "network", label: "Conceptual drain network", provenance: "Conceptual", hasOpacity: true, description: "Graph edges from upstream stations via JUNC-A to OUT-01." },
  { key: "stations", label: "Monitoring stations", provenance: "Conceptual", hasOpacity: false, description: "5 monitored stations + 2 supporting catchment nodes." },
  { key: "observations", label: "Plastic observations", provenance: "Observed", hasOpacity: false, description: "Submitted inspection statuses & sample measured mass." },
  { key: "risk", label: "Station risk indicators", provenance: "Simulated", hasOpacity: false, description: "Backend 5-factor score classifications (30/20/20/15/15)." },
  { key: "riskHalos", label: "Localized risk halos", provenance: "Conceptual", hasOpacity: true, description: "350m station proximity circles (not flood-extent heatmaps)." },
  { key: "rainfall", label: "Rainfall intelligence", provenance: "Forecast", hasOpacity: false, description: "Timeline/scenario intensity synced with risk scoring." },
  { key: "rainclock", label: "RainClock assignments", provenance: "Simulated", hasOpacity: true, description: "Feasible pre-rain team routes & human-approval plan." },
  { key: "safety", label: "Safety restrictions", provenance: "Simulated", hasOpacity: false, description: "Active safety lockout holds & blocked drain dispatch alerts." },
  { key: "recovery", label: "Recovery records", provenance: "Observed", hasOpacity: false, description: "Collected vs verified kg batches & partner acceptance." },
];

export const DEFAULT_LAYERS: AtlasLayersConfig = {
  basemap: { visible: true, opacity: 1 },
  satellite: { visible: false, opacity: 0.92 },
  terrain: { visible: true, opacity: 0.48 },
  buildings: { visible: true, opacity: 0.72 },
  network: { visible: true, opacity: 0.92 },
  stations: { visible: true, opacity: 1 },
  observations: { visible: true, opacity: 1 },
  risk: { visible: true, opacity: 1 },
  riskHalos: { visible: true, opacity: 0.24 },
  rainfall: { visible: true, opacity: 1 },
  rainclock: { visible: true, opacity: 0.9 },
  safety: { visible: true, opacity: 1 },
  recovery: { visible: true, opacity: 1 },
};

export interface CameraSnapshot {
  center: [number, number];
  zoom: number;
  pitch: number;
  bearing: number;
}

export interface SavedAtlasView {
  id: string;
  label: string;
  camera: CameraSnapshot;
  styleId: MapStyleId;
  selectedId?: string;
}

export type CameraCommandAction =
  | "fit"
  | "coastal"
  | "reset"
  | "selected"
  | "junction"
  | "outfall"
  | "north"
  | "in"
  | "out"
  | "pitch_toggle"
  | "trace_debris"
  | "restore_snapshot";

export type CameraCommand = {
  action: CameraCommandAction;
  nonce: number;
  snapshot?: CameraSnapshot;
};

/** BFS downstream trace from selected station through the actual conceptual catchment graph. */
export function downstreamIds(
  locations: MonitoringLocation[],
  selected?: string,
): Set<string> {
  const visited = new Set<string>();
  const queue = selected ? [selected] : [];
  while (queue.length) {
    const id = queue.shift()!;
    if (visited.has(id)) continue;
    visited.add(id);
    queue.push(
      ...(locations.find((l) => l.id === id)?.downstream_connections || []),
    );
  }
  return visited;
}

/** BFS upstream trace toward tributary headwaters through the actual catchment graph. */
export function upstreamIds(
  locations: MonitoringLocation[],
  selected?: string,
): Set<string> {
  const visited = new Set<string>();
  const queue = selected ? [selected] : [];
  while (queue.length) {
    const id = queue.shift()!;
    if (visited.has(id)) continue;
    visited.add(id);
    const node = locations.find((l) => l.id === id);
    const explicit = node?.upstream_connections || [];
    const reverse = locations
      .filter((l) => l.downstream_connections.includes(id))
      .map((l) => l.id);
    queue.push(...explicit, ...reverse);
  }
  return visited;
}

/** Exact ordered path from selected node to outfall for guided camera trace. */
export function buildTracePath(
  locations: MonitoringLocation[],
  startId?: string,
): MonitoringLocation[] {
  const byId = new Map(locations.map((l) => [l.id, l]));
  const path: MonitoringLocation[] = [];
  const seen = new Set<string>();
  let currId = startId;
  while (currId && !seen.has(currId)) {
    const node = byId.get(currId);
    if (!node) break;
    seen.add(currId);
    path.push(node);
    currId = node.downstream_connections[0];
  }
  return path;
}

/** Spherical Haversine straight-line distance in meters between [lng, lat] pairs. */
export function haversineMeters(a: [number, number], b: [number, number]): number {
  const R = 6371000;
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(b[1] - a[1]);
  const dLon = toRad(b[0] - a[0]);
  const s1 = Math.sin(dLat / 2);
  const s2 = Math.sin(dLon / 2);
  const h =
    s1 * s1 + Math.cos(toRad(a[1])) * Math.cos(toRad(b[1])) * s2 * s2;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(h)));
}

export function formatDistance(meters: number): string {
  return meters >= 1000
    ? `${(meters / 1000).toFixed(2)} km`
    : `${Math.round(meters)} m`;
}

/** Generate an accurate geodesic circle GeoJSON polygon (~350m radius) for localized station halos. */
export function createCirclePolygon(
  lng: number,
  lat: number,
  radiusMeters = 350,
  steps = 36,
): number[][] {
  const coords: number[][] = [];
  const latRad = (lat * Math.PI) / 180;
  const degLat = radiusMeters / 111320;
  const degLon = radiusMeters / (111320 * Math.max(0.2, Math.cos(latRad)));
  for (let i = 0; i <= steps; i++) {
    const a = (i / steps) * Math.PI * 2;
    coords.push([lng + degLon * Math.cos(a), lat + degLat * Math.sin(a)]);
  }
  return coords;
}

/** Offline schematic Mumbai coastal peninsula + Mahim Bay GeoJSON used cleanly beneath online tiles and in offline mode. */
export const OFFLINE_MUMBAI_GEOJSON: GeoJSON.FeatureCollection = {
  type: "FeatureCollection",
  features: [
    {
      type: "Feature",
      properties: { kind: "land", name: "Mumbai Conceptual Island & Suburbs" },
      geometry: {
        type: "Polygon",
        coordinates: [
          [
            [72.815, 19.12],
            [72.92, 19.12],
            [72.935, 18.97],
            [72.838, 18.97],
            [72.828, 18.995],
            [72.814, 19.01],
            [72.826, 19.038],
            [72.842, 19.048],
            [72.836, 19.055],
            [72.822, 19.054],
            [72.816, 19.082],
            [72.815, 19.12],
          ],
        ],
      },
    },
    {
      type: "Feature",
      properties: { kind: "water_channel", name: "Mahim Creek & Bay Tributary" },
      geometry: {
        type: "LineString",
        coordinates: [
          [72.819, 19.042],
          [72.839, 19.044],
          [72.852, 19.052],
          [72.874, 19.066],
          [72.891, 19.078],
        ],
      },
    },
    {
      type: "Feature",
      properties: { kind: "green", name: "Bandra-Mahim Coastal Marshland" },
      geometry: {
        type: "Polygon",
        coordinates: [
          [
            [72.848, 19.046],
            [72.866, 19.051],
            [72.869, 19.058],
            [72.852, 19.056],
            [72.848, 19.046],
          ],
        ],
      },
    },
  ],
};

export interface AtlasTelemetrySnapshot {
  locations: MonitoringLocation[];
  risks: Map<string, RiskAssessment>;
  observations: Observation[];
  requests: RequestItem[];
  recoveries: RecoveryRecord[];
  rainclockPlan: RainClockPlan | null;
}

export const GUIDE = [
  {
    title: "Mumbai Coastal Context",
    body: "Explore Mumbai's coastal context in hardware-accelerated WebGL. Coordinates represent a conceptual catchment, not surveyed infrastructure.",
  },
  {
    title: "Monitoring Network & Layers",
    body: "Inspect five monitored drains converging via Bandra–Dharavi–Mahim through a junction to the coastal outfall across 13 telemetry layers.",
  },
  {
    title: "Explainable Risk Intelligence",
    body: "Inspect the five documented weighted factors (30/20/20/15/15) and completeness flags. Scores prioritize sites, not flood probabilities.",
  },
  {
    title: "Forecast Timeline & Scenario Compare",
    body: "Scrub the rainfall timeline or open Split Comparison to contrast baseline, forecast (26 mm/hr), and unexpected squall (34 mm/hr) scenarios.",
  },
  {
    title: "Downstream Flow & RainClock Plan",
    body: "Trace illustrative downstream debris paths and inspect feasible pre-storm RainClock assignments before safety gates trigger.",
  },
  {
    title: "Safety Lockout & Recovery Gate",
    body: "Continue to RainClock for supervisor-approved dispatch, or inspect safety holds and verified recovery receipts.",
  },
];
