"use client";

import React, { useEffect, useRef, useState } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import type { MonitoringLocation, RiskAssessment } from "@/lib/types";
import { getRiskColor } from "@/lib/utils";

export default function DigitalTwinMap({ locations, risks, selectedId, onSelectLocation, basemap = "satellite", showNetwork = true, showLabels = true, resetCamera = 0 }: {
  locations: MonitoringLocation[];
  risks: Map<string, RiskAssessment>;
  selectedId?: string;
  onSelectLocation: (loc: MonitoringLocation) => void;
  basemap?: "satellite" | "dark";
  showNetwork?: boolean;
  showLabels?: boolean;
  resetCamera?: number;
}) {
  const container = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const groupRef = useRef<L.LayerGroup | null>(null);
  const [tileError, setTileError] = useState(false);
  const [zoom, setZoom] = useState(12);
  const selectionRef = useRef(onSelectLocation);
  useEffect(() => { selectionRef.current = onSelectLocation; }, [onSelectLocation]);

  useEffect(() => {
    if (!container.current) return;
    const map = L.map(container.current, {center: [19.035, 72.84], zoom: 12, zoomControl: false, zoomAnimation: false, markerZoomAnimation: false, fadeAnimation: false});
    L.control.zoom({position: "bottomright"}).addTo(map);
    L.control.scale({position: "bottomleft", imperial: false}).addTo(map);
    map.on("zoomend", () => setZoom(map.getZoom()));
    mapRef.current = map;
    groupRef.current = L.layerGroup().addTo(map);
    const resize = new ResizeObserver(() => map.invalidateSize());
    resize.observe(container.current);
    return () => { resize.disconnect(); map.stop(); map.remove(); mapRef.current = null; groupRef.current = null; };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    const satellite = basemap === "satellite";
    const tiles = L.tileLayer(satellite
      ? "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}"
      : "https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
      maxZoom: 19,
      className: satellite ? "satellite-tiles" : "cartographic-tiles",
      attribution: satellite ? 'Imagery &copy; <a href="https://goto.arcgisonline.com/maps/World_Imagery">Esri, Vantor, Earthstar Geographics, GIS User Community</a>' : '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap contributors</a>',
    }).addTo(map);
    tiles.on("tileerror", () => setTileError(true));
    tiles.on("tileload", () => setTileError(false));
    // Remove first so Leaflet can detach its internal map event listeners.
    return () => { if (mapRef.current === map) map.stop(); tiles.remove(); tiles.off(); };
  }, [basemap]);

  useEffect(() => {
    const group = groupRef.current;
    if (!group) return;
    group.clearLayers();
    if (!showNetwork) return;
    const byId = new Map(locations.map(loc => [loc.id, loc]));
    locations.forEach(loc => {
      loc.downstream_connections.forEach(id => {
        const target = byId.get(id);
        if (!target) return;
        const points: L.LatLngTuple[] = [[loc.latitude, loc.longitude], [target.latitude, target.longitude]];
        L.polyline(points, {color: "#022e2a", weight: 9, opacity: .8, interactive: false}).addTo(group);
        L.polyline(points, {color: "#7fe4c5", weight: selectedId === loc.id ? 4 : 2, opacity: .9, className: selectedId === loc.id ? "selected-network-path" : "", interactive: false}).addTo(group);
      });
      const color = loc.is_monitored ? getRiskColor(risks.get(loc.id)?.risk_category) : "#d6bc8c";
      const el = document.createElement("div");
      el.className = `twin-node ${selectedId === loc.id ? "selected" : ""}`;
      el.style.setProperty("--node-color", color);
      const dot = document.createElement("span"); dot.className = "twin-node-dot"; el.appendChild(dot);
      if (showLabels && (zoom >= 13 || selectedId === loc.id)) {
        const label = document.createElement("span"); label.className = "twin-node-label";
        const title = document.createElement("strong"); title.textContent = loc.location_id;
        const detail = document.createElement("span"); detail.textContent = loc.is_monitored ? `${risks.get(loc.id)?.risk_category || "Unassessed"} · Conceptual` : loc.is_outfall ? "Conceptual outfall" : "Supporting junction";
        label.append(title, detail); el.appendChild(label);
      }
      L.marker([loc.latitude, loc.longitude], {icon: L.divIcon({html: el, className: "twin-marker", iconSize: [24, 24], iconAnchor: [12, 12]}), title: `Select ${loc.name}`, alt: loc.name, keyboard: true, zIndexOffset: selectedId === loc.id ? 1000 : 0}).on("click", () => selectionRef.current(loc)).addTo(group);
    });
  }, [locations, risks, selectedId, showNetwork, showLabels, zoom]);

  useEffect(() => {
    const map = mapRef.current, loc = locations.find(l => l.id === selectedId);
    if (!map || !loc || !showNetwork) return;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches || document.documentElement.dataset.reduceMotion === "true";
    map.flyTo([loc.latitude, loc.longitude], Math.max(map.getZoom(), 13), {duration: .85, animate: !reduced});
  }, [selectedId, locations, showNetwork]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    map.setView([19.035, 72.84], 12, {animate: !window.matchMedia("(prefers-reduced-motion: reduce)").matches});
  }, [resetCamera]);

  return <><div ref={container} className="w-full h-full bg-deep-ocean" aria-label="Mumbai geographic context map"/>{tileError && <div className="map-unavailable" role="status">Map imagery is unavailable. Try Cartographic view or the conceptual Network Topology.</div>}</>;
}
