"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import * as maplibregl from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";
import type {
  MonitoringLocation,
  Observation,
  RainClockPlan,
  RecoveryRecord,
  RequestItem,
  RiskAssessment,
} from "@/lib/types";
import { getWebGLCapability } from "@/lib/webgl-capability";
import { formatDateTime } from "@/lib/utils";
import {
  buildTracePath,
  createCirclePolygon,
  downstreamIds,
  MAP_STYLES,
  riskColor,
  upstreamIds,
  type AtlasLayersConfig,
  type CameraCommand,
  type CameraSnapshot,
  type MapStyleId,
} from "@/components/atlas/atlas-model";
import { buildAtlasMapStyle } from "@/components/atlas/atlas-styles";

export interface AtlasGeographicMapProps {
  locations: MonitoringLocation[];
  risks: Map<string, RiskAssessment>;
  observations?: Observation[];
  requests?: RequestItem[];
  recoveries?: RecoveryRecord[];
  rainclockPlan?: RainClockPlan | null;
  safetyLockoutActive?: boolean;
  rainfallMmHr?: number;
  selectedId?: string;
  onSelectLocation: (loc: MonitoringLocation) => void;
  styleId: MapStyleId;
  layers: AtlasLayersConfig;
  flow?: boolean;
  paused?: boolean;
  flowSpeed?: 0.5 | 1 | 2;
  traceUpstream?: boolean;
  active?: boolean;
  command?: CameraCommand;
  padding?: { top: number; bottom: number; left: number; right: number };
  onManual?: () => void;
  onCameraChange?: (snapshot: CameraSnapshot) => void;
  externalCamera?: CameraSnapshot | null;
  measureMode?: boolean;
  measurePoints?: [number, number][];
  onAddMeasurePoint?: (pt: [number, number]) => void;
  onTraceStatus?: (msg: string) => void;
  compact?: boolean;
}

const DEFAULT_CENTER: [number, number] = [72.846, 19.048];
const DEFAULT_ZOOM = 12.6;

export default function AtlasGeographicMap({
  locations,
  risks,
  observations = [],
  requests = [],
  recoveries = [],
  rainclockPlan = null,
  safetyLockoutActive = false,
  selectedId,
  onSelectLocation,
  styleId,
  layers,
  flow = true,
  paused = false,
  flowSpeed = 1,
  traceUpstream = false,
  active = true,
  command,
  padding = { top: 44, bottom: 72, left: 48, right: 48 },
  onManual,
  onCameraChange,
  externalCamera = null,
  measureMode = false,
  measurePoints = [],
  onAddMeasurePoint,
  onTraceStatus,
  compact = false,
}: AtlasGeographicMapProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<maplibregl.Map | null>(null);
  const markersRef = useRef<Map<string, { marker: maplibregl.Marker; el: HTMLDivElement }>>(
    new Map(),
  );
  const popupRef = useRef<maplibregl.Popup | null>(null);
  const locationsRef = useRef(locations);
  const paddingRef = useRef(padding);
  const fitOnResize = useRef(true);
  const suppressMoveSync = useRef(false);
  const traceTimersRef = useRef<number[]>([]);
  const mountedRef = useRef(true);

  const [webglSupported] = useState<boolean>(() => getWebGLCapability().supported);
  const [mapReady, setMapReady] = useState(false);
  const [tileState, setTileState] = useState<"loading" | "ready" | "error">("loading");
  const [offlineFallback, setOfflineFallback] = useState(false);
  const [retryCount, setRetryCount] = useState(0);
  const [zoomClusterBadge, setZoomClusterBadge] = useState(false);

  const callbacksRef = useRef({
    onSelectLocation,
    onManual,
    onCameraChange,
    onAddMeasurePoint,
    onTraceStatus,
  });
  useEffect(() => {
    callbacksRef.current = {
      onSelectLocation,
      onManual,
      onCameraChange,
      onAddMeasurePoint,
      onTraceStatus,
    };
  }, [onSelectLocation, onManual, onCameraChange, onAddMeasurePoint, onTraceStatus]);

  useEffect(() => {
    locationsRef.current = locations;
  }, [locations]);

  useEffect(() => {
    paddingRef.current = padding;
  }, [padding]);

  const reduced = () =>
    typeof window !== "undefined" &&
    (window.matchMedia("(prefers-reduced-motion: reduce)").matches ||
      document.documentElement.dataset.reduceMotion === "true");

  const measureModeRef = useRef(measureMode);
  useEffect(() => {
    measureModeRef.current = measureMode;
  }, [measureMode]);

  const clearTraceTimers = useCallback(() => {
    traceTimersRef.current.forEach((id) => window.clearTimeout(id));
    traceTimersRef.current = [];
  }, []);

  // GeoJSON builder stored in ref so style reloads always re-sync cleanly without empty frames
  const buildDataSources = useCallback(() => {
    const downRoute = downstreamIds(locations, selectedId);
    const upRoute = traceUpstream ? upstreamIds(locations, selectedId) : new Set<string>();
    const byId = new Map(locations.map((l) => [l.id, l]));

    const haloFeatures: GeoJSON.Feature[] = [];
    if (layers.riskHalos.visible) {
      locations
        .filter((l) => l.is_monitored)
        .forEach((loc) => {
          const r = risks.get(loc.id);
          const color = layers.risk.visible ? riskColor(r?.risk_category) : "#19463F";
          const weight =
            r?.risk_category === "critical"
              ? 1.25
              : r?.risk_category === "high"
                ? 1
                : 0.72;
          haloFeatures.push({
            type: "Feature",
            properties: { id: loc.id, color, weight },
            geometry: {
              type: "Polygon",
              coordinates: [createCirclePolygon(loc.longitude, loc.latitude, 350)],
            },
          });
        });
    }

    const networkFeatures: GeoJSON.Feature[] = [];
    if (layers.network.visible) {
      locations.forEach((loc) => {
        loc.downstream_connections.forEach((targetId) => {
          const target = byId.get(targetId);
          if (!target) return;
          const highlighted = downRoute.has(loc.id);
          const upstreamHighlighted =
            upRoute.has(loc.id) && upRoute.has(target.id) && loc.id !== selectedId;
          networkFeatures.push({
            type: "Feature",
            properties: {
              fromId: loc.id,
              toId: target.id,
              highlighted,
              upstreamHighlighted,
            },
            geometry: {
              type: "LineString",
              coordinates: [
                [loc.longitude, loc.latitude],
                [target.longitude, target.latitude],
              ],
            },
          });
        });
      });
    }

    const rainclockFeatures: GeoJSON.Feature[] = [];
    if (layers.rainclock.visible && rainclockPlan?.assignments?.length) {
      rainclockPlan.assignments.forEach((team) => {
        for (let i = 0; i < team.tasks.length - 1; i++) {
          const a = byId.get(team.tasks[i].location_db_id);
          const b = byId.get(team.tasks[i + 1].location_db_id);
          if (!a || !b) continue;
          rainclockFeatures.push({
            type: "Feature",
            properties: { teamId: team.team_id },
            geometry: {
              type: "LineString",
              coordinates: [
                [a.longitude, a.latitude],
                [b.longitude, b.latitude],
              ],
            },
          });
        }
      });
    }

    const measureFeatures: GeoJSON.Feature[] = [];
    if (measurePoints.length >= 2) {
      measureFeatures.push({
        type: "Feature",
        properties: { kind: "line" },
        geometry: { type: "LineString", coordinates: measurePoints },
      });
    }
    measurePoints.forEach((pt, idx) => {
      measureFeatures.push({
        type: "Feature",
        properties: { idx },
        geometry: { type: "Point", coordinates: pt },
      });
    });

    return {
      halos: { type: "FeatureCollection", features: haloFeatures } as GeoJSON.FeatureCollection,
      network: { type: "FeatureCollection", features: networkFeatures } as GeoJSON.FeatureCollection,
      rainclock: { type: "FeatureCollection", features: rainclockFeatures } as GeoJSON.FeatureCollection,
      measure: { type: "FeatureCollection", features: measureFeatures } as GeoJSON.FeatureCollection,
    };
  }, [
    locations,
    risks,
    rainclockPlan,
    selectedId,
    traceUpstream,
    layers.riskHalos.visible,
    layers.risk.visible,
    layers.network.visible,
    layers.rainclock.visible,
    measurePoints,
  ]);

  const dataRef = useRef(buildDataSources);
  useEffect(() => {
    dataRef.current = buildDataSources;
  }, [buildDataSources]);

  const syncGeoJsonToMap = useCallback((map: maplibregl.Map) => {
    const fc = dataRef.current();
    const set = (id: string, data: GeoJSON.FeatureCollection) => {
      const src = map.getSource(id) as maplibregl.GeoJSONSource | undefined;
      if (src) src.setData(data);
    };
    set("pravaha-halos", fc.halos);
    set("pravaha-network", fc.network);
    set("pravaha-rainclock", fc.rainclock);
    set("pravaha-measure", fc.measure);
  }, []);

  // Collision management for crisp non-overlapping station labels
  const updateLabelCollisions = useCallback(() => {
    const map = mapRef.current;
    if (!map) return;
    const zoom = map.getZoom();
    setZoomClusterBadge(zoom < 10.65);

    const occupied: DOMRect[] = [];
    const ordered = [...locationsRef.current].sort((a, b) => {
      if (a.id === selectedId) return -1;
      if (b.id === selectedId) return 1;
      if (a.is_monitored !== b.is_monitored) return a.is_monitored ? -1 : 1;
      return a.location_id.localeCompare(b.location_id);
    });

    ordered.forEach((loc) => {
      const entry = markersRef.current.get(loc.id);
      if (!entry) return;
      const lbl = entry.el.querySelector(".atlas-marker-label") as HTMLElement | null;
      if (!lbl) return;
      if (zoom < 10.2 && loc.id !== selectedId) {
        lbl.dataset.collided = "true";
        return;
      }
      lbl.dataset.collided = "false";
      const rect = lbl.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      const overlaps = occupied.some(
        (box) =>
          rect.left < box.right + 4 &&
          rect.right + 4 > box.left &&
          rect.top < box.bottom + 3 &&
          rect.bottom + 3 > box.top,
      );
      if (overlaps && loc.id !== selectedId) {
        lbl.dataset.collided = "true";
      } else {
        occupied.push(rect);
      }
    });
  }, [selectedId]);

  const collisionRef = useRef(updateLabelCollisions);
  useEffect(() => {
    collisionRef.current = updateLabelCollisions;
  }, [updateLabelCollisions]);

  // 1. Initialize MapLibre GL engine cleanly (aborts in-flight worker load safely during rapid WebKit navigation)
  useEffect(() => {
    mountedRef.current = true;
    const el = containerRef.current;
    if (!el || !webglSupported) return;

    let cancelled = false;
    let disposeMap: (() => void) | null = null;
    const delayMs = compact ? 250 : 80;

    const bootTimer = window.setTimeout(() => {
      if (cancelled || !mountedRef.current) return;
      const initialMeta = MAP_STYLES.find((s) => s.id === styleId) || MAP_STYLES[0];
      const workerUrl = new URL("/vendor/maplibre-gl-worker.js", window.location.origin).href;
      if (maplibregl.getWorkerUrl() !== workerUrl) {
        maplibregl.setWorkerUrl(workerUrl);
      }

      let map: maplibregl.Map;
      try {
        map = new maplibregl.Map({
          container: el,
          style: buildAtlasMapStyle({ styleId, layers, offlineFallbackOnly: false }),
          center: DEFAULT_CENTER,
          zoom: DEFAULT_ZOOM,
          pitch: initialMeta.defaultPitch,
          bearing: initialMeta.defaultBearing,
          minZoom: 8.5,
          maxZoom: 18.5,
          attributionControl: false,
          dragRotate: true,
          touchPitch: true,
        });
      } catch {
        return;
      }

      map.addControl(
        new maplibregl.AttributionControl({ compact: true }),
        "bottom-right",
      );
      map.addControl(
        new maplibregl.ScaleControl({ unit: "metric" }),
        "bottom-left",
      );
      if (compact) {
        map.addControl(
          new maplibregl.NavigationControl({ showCompass: false }),
          "top-right",
        );
      }

      const recordDataset = () => {
        if (!el) return;
        const b = map.getBounds();
        el.dataset.mapZoom = map.getZoom().toFixed(2);
        el.dataset.mapPitch = map.getPitch().toFixed(1);
        el.dataset.mapBearing = map.getBearing().toFixed(1);
        el.dataset.mapBounds = `${b.getWest().toFixed(4)},${b.getSouth().toFixed(4)},${b.getEast().toFixed(4)},${b.getNorth().toFixed(4)}`;
      };

      const handleMove = () => {
        recordDataset();
        collisionRef.current();
        if (!suppressMoveSync.current) {
          const c = map.getCenter();
          callbacksRef.current.onCameraChange?.({
            center: [c.lng, c.lat],
            zoom: map.getZoom(),
            pitch: map.getPitch(),
            bearing: map.getBearing(),
          });
        }
      };

      const handleManual = () => {
        fitOnResize.current = false;
        clearTraceTimers();
        map.stop();
        callbacksRef.current.onManual?.();
      };

      const handleUserGesture = (ev?: { originalEvent?: Event }) => {
        if (!ev?.originalEvent) return;
        handleManual();
      };

      let readySent = false;
      const ensureReady = () => {
        if (!mountedRef.current || cancelled) return;
        if (!readySent) {
          readySent = true;
          setMapReady(true);
        }
        syncGeoJsonToMap(map);
        recordDataset();
        collisionRef.current();
      };

      map.on("style.load", ensureReady);

      map.on("load", () => {
        ensureReady();
        if (mountedRef.current && !cancelled) setTileState("ready");
      });

      map.on("styledata", () => {
        if (mountedRef.current && !cancelled) syncGeoJsonToMap(map);
      });

      map.on("sourcedata", (ev: maplibregl.MapSourceDataEvent) => {
        if (!mountedRef.current || cancelled) return;
        if (
          (ev.sourceId === "openmaptiles" ||
            ev.sourceId === "esri-satellite" ||
            ev.sourceId === "mapterhorn-dem") &&
          ev.isSourceLoaded
        ) {
          setTileState((prev) => (prev === "loading" ? "ready" : prev));
        }
      });

      map.on("idle", () => {
        if (mountedRef.current && !cancelled) setTileState((prev) => (prev === "loading" ? "ready" : prev));
      });

      map.on("error", (ev: maplibregl.ErrorEvent & { sourceId?: string }) => {
        if (!mountedRef.current || cancelled) return;
        const srcId = ev?.sourceId;
        const msg = String(ev?.error?.message || ev?.error || "");
        const isExternalSource =
          srcId === "openmaptiles" ||
          srcId === "esri-satellite" ||
          srcId === "mapterhorn-dem" ||
          msg.includes("openfreemap") ||
          msg.includes("arcgisonline") ||
          msg.includes("mapterhorn");
        if (isExternalSource) {
          setTileState("error");
          if (srcId === "openmaptiles" || msg.includes("openfreemap")) {
            setOfflineFallback(true);
          }
        }
      });

      map.on("move", handleMove);
      map.on("moveend", handleMove);
      map.on("dragstart", handleUserGesture);
      map.on("rotatestart", handleUserGesture);
      map.on("pitchstart", handleUserGesture);
      map.on("click", (e: maplibregl.MapMouseEvent) => {
        if (measureModeRef.current) {
          callbacksRef.current.onAddMeasurePoint?.([e.lngLat.lng, e.lngLat.lat]);
        }
      });

      const onWheel = () => handleManual();
      el.addEventListener("wheel", onWheel, { passive: true });

      const resize = new ResizeObserver(() => {
        if (!el.clientWidth || !el.clientHeight) return;
        map.resize();
        if (fitOnResize.current && !map.isMoving() && locationsRef.current.length) {
          const bounds = new maplibregl.LngLatBounds();
          locationsRef.current.forEach((l) => bounds.extend([l.longitude, l.latitude]));
          const p = paddingRef.current;
          map.fitBounds(bounds, {
            padding:
              window.innerWidth >= 1024
                ? { top: 42, bottom: Math.max(88, p.bottom), left: 36, right: 36 }
                : { top: 40, bottom: Math.max(56, p.bottom), left: 24, right: 24 },
            maxZoom: 14.1,
            duration: 0,
          });
        }
        collisionRef.current();
      });
      resize.observe(el);

      mapRef.current = map;
      const markers = markersRef.current;

      const teardown = () => {
        clearTraceTimers();
        resize.disconnect();
        el.removeEventListener("wheel", onWheel);
        popupRef.current?.remove();
        popupRef.current = null;
        markers.forEach(({ marker }) => marker.remove());
        markers.clear();
        try {
          map.remove();
        } catch {}
        mapRef.current = null;
        setMapReady(false);
      };

      disposeMap = teardown;
    }, delayMs);

    return () => {
      cancelled = true;
      mountedRef.current = false;
      window.clearTimeout(bootTimer);
      disposeMap?.();
    };
    // Initial map lifecycle mounted once per retry/webgl session; dynamic style/layers sync in dedicated effect.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [webglSupported, retryCount]);

  // 2. Smooth Style & Layer Synchronization (without blank frames or resetting camera)
  const prevStyleRef = useRef<MapStyleId>(styleId);
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    if (!mapReady && !offlineFallback) return;

    const styleChanged = prevStyleRef.current !== styleId;
    prevStyleRef.current = styleId;

    const nextStyle = buildAtlasMapStyle({
      styleId,
      layers,
      offlineFallbackOnly: offlineFallback,
    });

    const c = map.getCenter();
    const z = map.getZoom();
    const b = map.getBearing();
    const p = map.getPitch();

    try {
      map.setStyle(nextStyle, { diff: true });
    } catch {
      map.setStyle(nextStyle);
    }
    syncGeoJsonToMap(map);

    if (styleChanged) {
      const targetMeta = MAP_STYLES.find((s) => s.id === styleId);
      if (targetMeta) {
        map.easeTo({
          center: [c.lng, c.lat],
          zoom: z,
          bearing: targetMeta.defaultBearing,
          pitch: targetMeta.defaultPitch,
          duration: reduced() ? 0 : 650,
        });
      }
    } else {
      map.jumpTo({ center: [c.lng, c.lat], zoom: z, bearing: b, pitch: p });
    }
  }, [mapReady, styleId, layers, offlineFallback, syncGeoJsonToMap]);

  // 3. Synchronize GeoJSON overlays when locations/risks/selection/RainClock/measure change
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady) return;
    syncGeoJsonToMap(map);
  }, [mapReady, syncGeoJsonToMap]);

  // 4. Resize / active tab invalidation
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady) return;
    if (active) map.resize();
    else map.stop();
  }, [active, mapReady]);

  // 5. Initial framing on first location load per map instance and padding changes
  const framedMapRef = useRef<maplibregl.Map | null>(null);
  const initialStyleIdRef = useRef<MapStyleId>(styleId);
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady || !locations.length) return;
    const isInitialForMap = framedMapRef.current !== map;
    if (!isInitialForMap && !fitOnResize.current) return;
    framedMapRef.current = map;
    const bounds = new maplibregl.LngLatBounds();
    locations.forEach((l) => bounds.extend([l.longitude, l.latitude]));
    const meta = MAP_STYLES.find((s) => s.id === initialStyleIdRef.current);
    const pad = paddingRef.current;
    map.fitBounds(bounds, {
      padding:
        window.innerWidth >= 1024
          ? { top: 42, bottom: Math.max(88, pad.bottom), left: 36, right: 36 }
          : { top: 40, bottom: Math.max(56, pad.bottom), left: 24, right: 24 },
      maxZoom: 14.1,
      ...(isInitialForMap
        ? {
            pitch: meta?.defaultPitch ?? 32,
            bearing: meta?.defaultBearing ?? -8,
          }
        : {}),
      duration: 0,
    });
  }, [locations, mapReady, padding]);

  // 6. Camera commands (Fit all, Coastal Context, Selected, Junction, Outfall, Orientation, Pitch, Trace Debris, Snapshot)
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady || !command || !locations.length || !active) return;

    const action = command.action;
    fitOnResize.current = action === "fit" || action === "reset";
    clearTraceTimers();
    map.stop();
    const dur = command.nonce > 0 && !reduced() ? 850 : 0;

    if (action === "in") {
      map.zoomIn({ duration: reduced() ? 0 : 280 });
      return;
    }
    if (action === "out") {
      map.zoomOut({ duration: reduced() ? 0 : 280 });
      return;
    }
    if (action === "north") {
      map.easeTo({ bearing: 0, pitch: 0, duration: dur });
      return;
    }
    if (action === "pitch_toggle") {
      const targetPitch = map.getPitch() > 25 ? 0 : 48;
      map.easeTo({
        pitch: targetPitch,
        padding:
          window.innerWidth >= 1024
            ? paddingRef.current
            : { top: 44, bottom: Math.max(56, paddingRef.current.bottom), left: 32, right: 32 },
        duration: dur,
      });
      return;
    }
    if (action === "restore_snapshot" && command.snapshot) {
      map.flyTo({
        center: command.snapshot.center,
        zoom: command.snapshot.zoom,
        pitch: command.snapshot.pitch,
        bearing: command.snapshot.bearing,
        duration: dur,
      });
      return;
    }
    if (action === "coastal") {
      map.flyTo({
        center: DEFAULT_CENTER,
        zoom: 11.4,
        pitch: 36,
        bearing: -10,
        duration: dur,
      });
      return;
    }
    if (action === "trace_debris") {
      const pathNodes = buildTracePath(
        locations,
        selectedId || locations.find((l) => l.is_monitored)?.id,
      );
      if (!pathNodes.length) return;
      pathNodes.forEach((node, idx) => {
        const timer = window.setTimeout(() => {
          if (!mountedRef.current || !mapRef.current) return;
          callbacksRef.current.onTraceStatus?.(
            `Tracing conceptual flow: ${node.location_id} (${node.name})`,
          );
          mapRef.current.flyTo({
            center: [node.longitude, node.latitude],
            zoom: idx === pathNodes.length - 1 ? 14.3 : 13.8,
            pitch: 48,
            bearing: idx * -8,
            duration: reduced() ? 0 : 950,
            padding: window.innerWidth >= 1024 ? paddingRef.current : 56,
          });
        }, idx * (reduced() ? 150 : 1200));
        traceTimersRef.current.push(timer);
      });
      return;
    }

    const loc =
      action === "junction"
        ? locations.find((l) => l.node_type === "junction")
        : action === "outfall"
          ? locations.find((l) => l.is_outfall)
          : action === "selected"
            ? locations.find((l) => l.id === selectedId)
            : undefined;

    if (loc) {
      map.flyTo({
        center: [loc.longitude, loc.latitude],
        zoom: Math.max(13.8, map.getZoom()),
        pitch: styleId === "architectural_3d" ? 54 : Math.max(32, map.getPitch()),
        duration: dur,
        padding: window.innerWidth >= 1024 ? paddingRef.current : 56,
      });
    } else {
      const bounds = new maplibregl.LngLatBounds();
      locations.forEach((l) => bounds.extend([l.longitude, l.latitude]));
      const meta = MAP_STYLES.find((s) => s.id === styleId);
      map.fitBounds(bounds, {
        padding: window.innerWidth >= 1024 ? { top: 42, bottom: Math.max(88, paddingRef.current.bottom), left: 36, right: 36 } : 48,
        maxZoom: 14.1,
        pitch: meta?.defaultPitch ?? 32,
        bearing: meta?.defaultBearing ?? -8,
        duration: dur,
      });
    }
  }, [command, locations, selectedId, active, mapReady, styleId, clearTraceTimers]);

  // 7. Split Comparison External Camera Sync
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady || !externalCamera) return;
    suppressMoveSync.current = true;
    map.jumpTo({
      center: externalCamera.center,
      zoom: externalCamera.zoom,
      pitch: externalCamera.pitch,
      bearing: externalCamera.bearing,
    });
    suppressMoveSync.current = false;
  }, [externalCamera, mapReady]);

  // 8. Hardware-accelerated rAF Drainage Flow Particles
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady || !layers.network.visible || !flow || paused || !active || reduced()) {
      const src = map?.getSource("pravaha-particles") as maplibregl.GeoJSONSource | undefined;
      src?.setData({ type: "FeatureCollection", features: [] });
      return;
    }

    const downRoute = downstreamIds(locations, selectedId);
    const byId = new Map(locations.map((l) => [l.id, l]));
    const segments: Array<{
      from: [number, number];
      to: [number, number];
      highlighted: boolean;
    }> = [];
    locations.forEach((loc) => {
      loc.downstream_connections.forEach((targetId) => {
        const target = byId.get(targetId);
        if (!target) return;
        segments.push({
          from: [loc.longitude, loc.latitude],
          to: [target.longitude, target.latitude],
          highlighted: downRoute.has(loc.id),
        });
      });
    });

    if (!segments.length) return;

    let rafId = 0;
    let phase = 0;
    let last = performance.now();

    const tick = (now: number) => {
      if (!mountedRef.current || !mapRef.current) return;
      if (document.hidden) {
        last = now;
        rafId = requestAnimationFrame(tick);
        return;
      }
      const dt = Math.min(0.1, (now - last) / 1000);
      last = now;
      phase = (phase + dt * 0.24 * flowSpeed) % 1;

      const features: GeoJSON.Feature[] = [];
      segments.forEach((seg) => {
        const count = seg.highlighted ? 3 : 2;
        for (let i = 0; i < count; i++) {
          const t = (phase + i / count) % 1;
          features.push({
            type: "Feature",
            properties: {
              highlighted: seg.highlighted,
              safetyAlert: safetyLockoutActive,
            },
            geometry: {
              type: "Point",
              coordinates: [
                seg.from[0] + (seg.to[0] - seg.from[0]) * t,
                seg.from[1] + (seg.to[1] - seg.from[1]) * t,
              ],
            },
          });
        }
      });

      const src = mapRef.current.getSource("pravaha-particles") as maplibregl.GeoJSONSource | undefined;
      if (src) {
        src.setData({ type: "FeatureCollection", features });
      }
      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [
    mapReady,
    locations,
    selectedId,
    layers.network.visible,
    flow,
    paused,
    active,
    flowSpeed,
    safetyLockoutActive,
  ]);

  // 9. Collision-Managed Custom DOM Station Markers + Rich Hover Card
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady) return;

    const existing = markersRef.current;
    existing.forEach(({ marker }) => marker.remove());
    existing.clear();

    if (!layers.stations.visible) return;

    const taskByLocId = new Map<string, { team: string; rank: number }>();
    if (layers.rainclock.visible && rainclockPlan?.assignments) {
      rainclockPlan.assignments.forEach((team) =>
        team.tasks.forEach((t) =>
          taskByLocId.set(t.location_db_id, {
            team: team.team_id.replace("Team-", ""),
            rank: t.priority_rank,
          }),
        ),
      );
    }

    const latestObsByLoc = new Map<string, Observation>();
    observations.forEach((obs) => {
      const prev = latestObsByLoc.get(obs.location_id);
      if (!prev || Date.parse(obs.observation_date) > Date.parse(prev.observation_date)) {
        latestObsByLoc.set(obs.location_id, obs);
      }
    });

    const heldLocs = new Set(
      requests
        .filter((r) => r.status === "safety_hold")
        .map((r) => r.location_id),
    );

    const recoveryKgByLoc = new Map<string, { verified: number; collected: number }>();
    recoveries.forEach((rec) => {
      const cur = recoveryKgByLoc.get(rec.location_id) || { verified: 0, collected: 0 };
      const kg = Number(rec.measured_weight_kg || 0);
      cur.collected += kg;
      if (rec.weight_is_verified && rec.verification_status === "verified") cur.verified += kg;
      recoveryKgByLoc.set(rec.location_id, cur);
    });

    locations.forEach((loc) => {
      const risk = risks.get(loc.id);
      const color =
        layers.risk.visible && loc.is_monitored
          ? riskColor(risk?.risk_category)
          : "#19463F";
      const isSelected = selectedId === loc.id;
      const inSafetyHold =
        layers.safety.visible &&
        ((loc.is_monitored && safetyLockoutActive) || heldLocs.has(loc.id));
      const rcTask = taskByLocId.get(loc.id);
      const latestObs = latestObsByLoc.get(loc.id);
      const recStats = recoveryKgByLoc.get(loc.id);

      const host = document.createElement("button");
      host.type = "button";
      host.className = "atlas-marker-host";
      host.title = `Select ${loc.name}`;
      host.setAttribute("aria-label", `Select ${loc.name}`);
      host.style.zIndex = isSelected ? "20" : inSafetyHold ? "12" : "5";

      const el = document.createElement("div");
      el.className = `atlas-marker ${isSelected ? "is-selected" : ""} ${inSafetyHold ? "is-safety-hold" : ""}`;
      el.style.setProperty("--risk", color);

      const symbol = document.createElement("span");
      symbol.className = "atlas-marker-symbol";
      symbol.textContent = loc.is_outfall ? "↧" : loc.is_monitored ? "≋" : "◇";
      el.append(symbol);

      if (rcTask && !compact) {
        const badge = document.createElement("span");
        badge.className = "atlas-marker-team";
        badge.textContent = rcTask.team;
        el.append(badge);
      }

      if (layers.stations.visible && (!compact || isSelected || loc.is_monitored)) {
        const label = document.createElement("span");
        label.className = "atlas-marker-label";
        label.textContent = loc.location_id.replace("MUM-", "");
        const dot = document.createElement("i");
        dot.style.background = inSafetyHold ? "#B74B49" : color;
        label.prepend(dot);
        if (loc.is_monitored && risk?.total_risk_score != null && layers.risk.visible && !compact) {
          const score = document.createElement("b");
          score.textContent = `${Math.round(risk.total_risk_score)}`;
          label.append(score);
        }
        el.append(label);
      }

      host.append(el);

      const completeness = risk?.factor_contributions
        ? `${Object.values(risk.factor_contributions).filter((f) => f.status === "available").length}/${Object.keys(risk.factor_contributions).length}`
        : "—";

      const showPopup = () => {
        if (compact) return;
        popupRef.current?.remove();
        const wrap = document.createElement("div");
        wrap.className = "atlas-hover-card";
        const title = document.createElement("strong");
        title.textContent = `${loc.location_id} · ${loc.name}`;
        const meta = document.createElement("p");
        meta.textContent = loc.is_monitored
          ? `Risk ${risk?.total_risk_score ?? "—"} (${risk?.risk_category || "Unassessed"}) · Completeness ${completeness}`
          : `${loc.node_type.toUpperCase()} supporting node`;
        wrap.append(title, meta);
        if (layers.observations.visible && latestObs) {
          const obsLine = document.createElement("span");
          obsLine.textContent = `Latest obs: ${formatDateTime(latestObs.observation_date)} · ${latestObs.drainage_condition?.replaceAll("_", " ") || "recorded"}`;
          wrap.append(obsLine);
        }
        if (inSafetyHold) {
          const holdLine = document.createElement("em");
          holdLine.textContent = "Safety restriction: active-drain entry blocked";
          wrap.append(holdLine);
        } else if (rcTask) {
          const rcLine = document.createElement("span");
          rcLine.textContent = `RainClock Team ${rcTask.team} · Priority #${rcTask.rank}`;
          wrap.append(rcLine);
        } else if (layers.recovery.visible && recStats && recStats.collected > 0) {
          const recLine = document.createElement("span");
          recLine.textContent = `Sample collected ${recStats.collected.toFixed(1)} kg (${recStats.verified.toFixed(1)} kg verified)`;
          wrap.append(recLine);
        }

        popupRef.current = new maplibregl.Popup({
          closeButton: false,
          closeOnClick: false,
          offset: 18,
          className: "atlas-maplibre-popup",
        })
          .setLngLat([loc.longitude, loc.latitude])
          .setDOMContent(wrap)
          .addTo(map);
      };

      host.addEventListener("mouseenter", showPopup);
      host.addEventListener("mouseleave", () => {
        popupRef.current?.remove();
        popupRef.current = null;
      });
      host.addEventListener("click", (e) => {
        e.stopPropagation();
        if (measureModeRef.current) {
          callbacksRef.current.onAddMeasurePoint?.([loc.longitude, loc.latitude]);
        } else {
          callbacksRef.current.onSelectLocation(loc);
        }
      });

      const marker = new maplibregl.Marker({ element: host, anchor: "center" })
        .setLngLat([loc.longitude, loc.latitude])
        .addTo(map);
      existing.set(loc.id, { marker, el });
    });

    collisionRef.current();
  }, [
    mapReady,
    locations,
    risks,
    observations,
    requests,
    recoveries,
    rainclockPlan,
    safetyLockoutActive,
    selectedId,
    layers.stations.visible,
    layers.risk.visible,
    layers.safety.visible,
    layers.rainclock.visible,
    layers.observations.visible,
    layers.recovery.visible,
    compact,
  ]);

  if (!webglSupported) {
    return (
      <div className="atlas-empty" role="status">
        <strong>Hardware WebGL mapping unavailable in this browser context</strong>
        <span>
          Catchment 3D Environment and Network Topology views remain available cleanly.
        </span>
      </div>
    );
  }

  const activeMeta = MAP_STYLES.find((s) => s.id === styleId);

  return (
    <div
      className="atlas-maplibre-wrap"
      data-map-style={styleId}
      data-offline-fallback={offlineFallback ? "true" : "false"}
    >
      <div
        ref={containerRef}
        className={`atlas-maplibre ${styleId === "satellite" || layers.satellite.visible ? "is-satellite" : "is-cartographic"}`}
        aria-label="Mumbai Coastal Intelligence Atlas Map"
      />
      {tileState === "loading" && !offlineFallback && (
        <div className="atlas-map-message" role="status">
          Streaming coastal vector tiles…
        </div>
      )}
      {(tileState === "error" || offlineFallback) && (
        <div className="atlas-map-message is-error" role="status">
          {offlineFallback
            ? "Offline / external tiles unavailable — displaying local Mumbai conceptual schematic."
            : "Some external map tiles could not load."}{" "}
          <button
            type="button"
            onClick={() => {
              setOfflineFallback(false);
              setTileState("loading");
              setRetryCount((c) => c + 1);
            }}
          >
            Retry tiles
          </button>
        </div>
      )}
      {zoomClusterBadge && !compact && (
        <div className="atlas-cluster-pill" role="status">
          Mumbai Catchment Overview · {locations.filter((l) => l.is_monitored).length} stations +{" "}
          {locations.filter((l) => !l.is_monitored).length} nodes (zoom in to separate all badges)
        </div>
      )}
      {!compact && (
        <div className="atlas-conceptual-pill" aria-label="Conceptual coordinates notice">
          <span>{activeMeta?.label}</span>
          <span>·</span>
          <span>
            {styleId === "satellite" || layers.satellite.visible
              ? "Satellite mosaic boundaries originate from Esri/Vantor provider tiles · Conceptual coordinates"
              : "Conceptual station coordinates — not surveyed infrastructure"}
          </span>
        </div>
      )}
    </div>
  );
}
