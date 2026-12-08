"use client";
import { useEffect, useRef, useState } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import type { MonitoringLocation, RiskAssessment } from "@/lib/types";
import {
  downstreamIds,
  riskColor,
  type CameraCommand,
} from "@/components/atlas/atlas-model";

export default function DigitalTwinMap({
  locations,
  risks,
  selectedId,
  onSelectLocation,
  basemap = "satellite",
  showNetwork = true,
  showLabels = true,
  showRisk = true,
  flow = true,
  paused = false,
  active = true,
  command,
  onManual,
}: {
  locations: MonitoringLocation[];
  risks: Map<string, RiskAssessment>;
  selectedId?: string;
  onSelectLocation: (loc: MonitoringLocation) => void;
  basemap?: "satellite" | "cartographic";
  showNetwork?: boolean;
  showLabels?: boolean;
  showRisk?: boolean;
  flow?: boolean;
  paused?: boolean;
  active?: boolean;
  command?: CameraCommand;
  onManual?: () => void;
}) {
  const container = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const groupRef = useRef<L.LayerGroup | null>(null);
  const tilesRef = useRef<L.TileLayer | null>(null);
  const locationsRef = useRef(locations);
  const fitOnResize = useRef(true);
  useEffect(() => {
    locationsRef.current = locations;
  }, [locations]);
  const [tileState, setTileState] = useState<"loading" | "ready" | "error">(
    "loading",
  );
  const [retry, setRetry] = useState(0);
  const callbacks = useRef({ onSelectLocation, onManual });
  useEffect(() => {
    callbacks.current = { onSelectLocation, onManual };
  }, [onSelectLocation, onManual]);
  const reduced = () =>
    window.matchMedia("(prefers-reduced-motion: reduce)").matches ||
    document.documentElement.dataset.reduceMotion === "true";
  useEffect(() => {
    if (!container.current) return;
    const map = L.map(container.current, {
      center: [19.055, 72.84],
      zoom: 12,
      zoomControl: false,
      zoomSnap: 0.25,
      minZoom: 8,
      maxZoom: 19,
    });
    map.attributionControl.setPrefix(
      '<a href="https://leafletjs.com">Leaflet</a>',
    );
    L.control.scale({ position: "bottomleft", imperial: false }).addTo(map);
    map.on("moveend", () => {
      if (container.current) {
        container.current.dataset.mapZoom = String(map.getZoom());
        container.current.dataset.mapBounds = map.getBounds().toBBoxString();
      }
    });
    mapRef.current = map;
    groupRef.current = L.layerGroup().addTo(map);
    const manual = () => {
      fitOnResize.current = false;
      map.stop();
      callbacks.current.onManual?.();
    };
    map.on("dragstart", manual);
    const el = container.current;
    el.addEventListener("wheel", manual, { passive: true });
    const resize = new ResizeObserver(() => {
      if (!el.clientWidth || !el.clientHeight) return;
      map.invalidateSize({ pan: false });
      // Leaflet may mount before the responsive grid has its final dimensions.
      // Reframe only while the user is in Fit All; never override a manual orbit/pan.
      if (fitOnResize.current && locationsRef.current.length) {
        map.stop();
        map.fitBounds(
          L.latLngBounds(
            locationsRef.current.map(
              (l) => [l.latitude, l.longitude] as L.LatLngTuple,
            ),
          ),
          { padding: [55, 70], maxZoom: 14, animate: false },
        );
      }
    });
    resize.observe(el);
    return () => {
      resize.disconnect();
      el.removeEventListener("wheel", manual);
      map.stop();
      map.remove();
      mapRef.current = null;
      groupRef.current = null;
    };
  }, []);
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    let failed = false;
    const satellite = basemap === "satellite";
    const tiles = L.tileLayer(
      satellite
        ? "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}"
        : "https://tile.openstreetmap.org/{z}/{x}/{y}.png",
      {
        maxZoom: 19,
        keepBuffer: 2,
        updateWhenIdle: true,
        updateWhenZooming: false,
        className: satellite ? "satellite-tiles" : "cartographic-tiles",
        attribution: satellite
          ? 'Imagery © <a href="https://goto.arcgisonline.com/maps/World_Imagery">Esri, Vantor, Earthstar Geographics, GIS User Community</a>'
          : '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap contributors</a>',
      },
    );
    tiles.on("loading", () => {
      failed = false;
      setTileState("loading");
    });
    tiles.on("tileerror", () => {
      failed = true;
      setTileState("error");
    });
    tiles.on("load", () => setTileState(failed ? "error" : "ready"));
    tiles.addTo(map);
    tilesRef.current = tiles;
    return () => {
      tiles.remove();
      tiles.off();
      tilesRef.current = null;
    };
  }, [basemap, retry]);
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !locations.length) return;
    map.fitBounds(
      L.latLngBounds(
        locations.map((l) => [l.latitude, l.longitude] as L.LatLngTuple),
      ),
      { padding: [55, 70], maxZoom: 14, animate: false },
    );
  }, [locations]);
  useEffect(() => {
    if (active) mapRef.current?.invalidateSize({ pan: false });
    else mapRef.current?.stop();
  }, [active]);
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !command || !locations.length || !active) return;
    const action = command.action;
    fitOnResize.current = action === "fit" || action === "reset";
    if (action === "in" || action === "out") {
      map.setZoom(map.getZoom() + (action === "in" ? 1 : -1));
      return;
    }
    if (action === "north") return; // Leaflet remains north-up; no fabricated bearing control.
    const loc =
      action === "junction"
        ? locations.find((l) => l.node_type === "junction")
        : action === "outfall"
          ? locations.find((l) => l.is_outfall)
          : action === "selected"
            ? locations.find((l) => l.id === selectedId)
            : undefined;
    if (loc)
      map.flyTo([loc.latitude, loc.longitude], Math.max(14, map.getZoom()), {
        duration: 0.85,
        animate: !reduced(),
      });
    else
      map.flyToBounds(
        L.latLngBounds(
          locations.map((l) => [l.latitude, l.longitude] as L.LatLngTuple),
        ),
        {
          padding: [55, 70],
          maxZoom: 14,
          duration: 0.85,
          animate: command.nonce > 0 && !reduced(),
        },
      );
  }, [command, locations, selectedId, active]);
  useEffect(() => {
    const group = groupRef.current;
    if (!group) return;
    group.clearLayers();
    const route = downstreamIds(locations, selectedId);
    const byId = new Map(locations.map((l) => [l.id, l]));
    if (showNetwork)
      locations.forEach((loc) =>
        loc.downstream_connections.forEach((id) => {
          const target = byId.get(id);
          if (!target) return;
          const points: L.LatLngTuple[] = [
            [loc.latitude, loc.longitude],
            [target.latitude, target.longitude],
          ];
          const highlighted = route.has(loc.id);
          L.polyline(points, {
            color: "#FDFCF9",
            weight: highlighted ? 7 : 5,
            opacity: 0.85,
            interactive: false,
          }).addTo(group);
          L.polyline(points, {
            color: highlighted ? "#214E45" : "#526762",
            weight: highlighted ? 3 : 2,
            opacity: 0.9,
            interactive: false,
            className: flow && !paused ? "atlas-flow-path" : "",
            dashArray: flow ? "7 9" : undefined,
          }).addTo(group);
        }),
      );
    locations.forEach((loc) => {
      const risk = risks.get(loc.id);
      const color =
        showRisk && loc.is_monitored
          ? riskColor(risk?.risk_category)
          : "#214E45";
      const el = document.createElement("div");
      el.className = `atlas-marker ${selectedId === loc.id ? "is-selected" : ""}`;
      el.style.setProperty("--risk", color);
      const symbol = document.createElement("span");
      symbol.className = "atlas-marker-symbol";
      symbol.textContent = loc.is_outfall ? "↧" : loc.is_monitored ? "≋" : "◇";
      el.append(symbol);
      if (showLabels) {
        const label = document.createElement("span");
        label.className = "atlas-marker-label";
        label.textContent = loc.location_id.replace("MUM-", "");
        const dot = document.createElement("i");
        dot.style.background = color;
        label.prepend(dot);
        el.append(label);
      }
      const marker = L.marker([loc.latitude, loc.longitude], {
        icon: L.divIcon({
          html: el,
          className: "atlas-marker-host",
          iconSize: [30, 30],
          iconAnchor: [15, 15],
        }),
        title: `Select ${loc.name}`,
        alt: loc.name,
        keyboard: true,
        zIndexOffset: selectedId === loc.id ? 1000 : 0,
      }).addTo(group);
      const tooltip = document.createElement("div");
      tooltip.textContent = `${loc.name} · ${loc.is_monitored ? risk?.risk_category || "Unassessed" : loc.node_type}`;
      marker.bindTooltip(tooltip, { direction: "top", offset: [0, -12] });
      marker.on("click", () => callbacks.current.onSelectLocation(loc));
    });
  }, [
    locations,
    risks,
    selectedId,
    showNetwork,
    showLabels,
    showRisk,
    flow,
    paused,
  ]);
  return (
    <>
      <div
        ref={container}
        className="atlas-leaflet"
        aria-label="Mumbai geographic context map"
      />
      {tileState === "loading" && (
        <div className="atlas-map-message" role="status">
          Loading geographic tiles…
        </div>
      )}
      {tileState === "error" && (
        <div className="atlas-map-message is-error" role="status">
          Some map tiles could not load.{" "}
          <button onClick={() => setRetry((v) => v + 1)}>Retry tiles</button> or
          choose another basemap.
        </div>
      )}
      <span className="atlas-north" title="Geographic context stays north-up">
        N ↑
      </span>
    </>
  );
}
