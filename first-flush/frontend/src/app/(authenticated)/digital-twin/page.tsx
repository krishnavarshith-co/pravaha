"use client";

import { DataUnavailable } from "@/components/ui/DataUnavailable";
import React, { useEffect, useMemo, useState } from "react";
import dynamic from "next/dynamic";
import { AlertTriangle, GitFork, Info, Box, Layers, Map as MapIcon, RefreshCw, Sliders, Maximize2, Minimize2, X, Search } from "lucide-react";
import toast from "react-hot-toast";
import { api } from "@/lib/api";
import { useDemo } from "@/components/demo/DemoContext";
import type { MonitoringLocation, Observation, RiskAssessment } from "@/lib/types";
import { formatDateTime, getErrorMessage, getRiskColor } from "@/lib/utils";
import {
  GlassPanel,
  PageSkeleton,
  RiskStatusBadge,
} from "@/components/ui/LiquidGlass";

const TwinDiorama = dynamic(() => import("@/components/three/CatchmentDigitalTwin3D"), { ssr: false, loading: () => <PageSkeleton/> });

const DigitalTwinMap = dynamic(() => import("@/components/maps/DigitalTwinMap"), {
  ssr: false,
  loading: () => (
    <div className="w-full h-[420px] rounded-xl bg-deep-ocean/80 flex items-center justify-center text-xs text-muted-silver">
      Loading Leaflet GeoJSON catchment layer…
    </div>
  ),
});

export default function DigitalTwinPage() {
  const { demoState, scenarioVersion } = useDemo();
  const [locations, setLocations] = useState<MonitoringLocation[]>([]);
  const [risks, setRisks] = useState<Map<string, RiskAssessment>>(new Map());
  const [observations, setObservations] = useState<Observation[]>([]);
  const [selected, setSelected] = useState<MonitoringLocation | null>(null);
  const [viewMode, setViewMode] = useState<"map" | "topology" | "3d">("map");
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [computing, setComputing] = useState(false);
  const [immersive, setImmersive] = useState(true);
  const [showControls, setShowControls] = useState(true);
  const [showDetails, setShowDetails] = useState(false);
  const [basemap, setBasemap] = useState<"satellite" | "dark">("satellite");
  const [showNetwork, setShowNetwork] = useState(false);
  const [showLabels, setShowLabels] = useState(true);
  const [resetCamera, setResetCamera] = useState(0);
  const [search, setSearch] = useState("");

  // Scenario Controls
  const [rainfallMmHr, setRainfallMmHr] = useState<number>(26);
  const [dryDays, setDryDays] = useState<number>(12);
  const [includeRainfall, setIncludeRainfall] = useState(true);
  const [includeDryDays, setIncludeDryDays] = useState(true);

  useEffect(() => {
    let active = true;
    const init = async () => {
      try {
        const [locs, latestRisks, obsList] = await Promise.all([
          api.getLocations(false),
          api.getLatestRisks().catch(() => []),
          api.getObservations({ limit: 30 }).catch(() => []),
        ]);
        if (!active) return;
        if (window.innerWidth < 768) { setShowControls(false); setShowDetails(false); setShowLabels(false); }
        setLocations(locs);
        const rMap = new Map<string, RiskAssessment>();
        latestRisks.forEach((r) => rMap.set(r.location_id, r));
        setRisks(rMap);
        setObservations(obsList);
        const firstMonitored = locs.find((l) => l.is_monitored) || locs[0];
        setSelected((prev) => prev || firstMonitored || null);
      } catch (err: unknown) {
        if (active) {
          setLoadError(getErrorMessage(err, "Failed to load Digital Twin"));
          toast.error(getErrorMessage(err, "Failed to load Digital Twin"));
        }
      } finally {
        if (active) setLoading(false);
      }
    };
    init();
    return () => { active = false; };
  }, [scenarioVersion]);

  const [syncedDemoStamp, setSyncedDemoStamp] = useState("");
  const currentDemoStamp = `${scenarioVersion}|${demoState?.scenario_key || ""}|${demoState?.active_rainfall_mm_hr ?? ""}|${demoState?.forecast_peak_mm_hr ?? ""}|${demoState?.dry_days ?? ""}`;
  if (demoState && currentDemoStamp !== syncedDemoStamp) {
    setSyncedDemoStamp(currentDemoStamp);
    const scenarioRain =
      demoState.scenario_key === "unexpected"
        ? demoState.active_rainfall_mm_hr
        : demoState.forecast_peak_mm_hr;
    setRainfallMmHr(scenarioRain);
    setDryDays(demoState.dry_days);
  }

  const monitoredLocations = useMemo(
    () => locations.filter((l) => l.is_monitored),
    [locations]
  );
  const supportingNodes = useMemo(
    () => locations.filter((l) => !l.is_monitored),
    [locations]
  );

  const recomputeScenario = async () => {
    setComputing(true);
    try {
      const updated = new Map(risks);
      for (const loc of monitoredLocations) {
        const res = await api.calculateRisk({
          location_id: loc.id,
          rainfall_intensity_mm_hr: includeRainfall ? rainfallMmHr : null,
          antecedent_dry_days: includeDryDays ? dryDays : null,
          scenario_type: "simulated",
        });
        updated.set(loc.id, res);
      }
      setRisks(updated);
      toast.success("Catchment risk scenario recalculated");
    } catch (err: unknown) {
      toast.error(getErrorMessage(err, "Risk recalculation failed"));
    } finally {
      setComputing(false);
    }
  };

  if (loading) return <PageSkeleton />;
  if (loadError) return <DataUnavailable message={loadError}/>;

  const selectedRisk = selected ? risks.get(selected.id) : undefined;
  const selectedObs = selected
    ? observations.filter((o) => o.location_id === selected.id).slice(0, 4)
    : [];

  return (
    <div className={`twin-workspace ${immersive ? "is-immersive" : "is-standard"}`}>
      <header className="twin-heading">
        <div><p className="eyebrow">MUMBAI / ENVIRONMENTAL INTELLIGENCE</p><h1>Catchment Digital Twin</h1><p>{viewMode === "map" ? "Geographic context · Mumbai coastline" : viewMode === "3d" ? "Interactive coastal district · illustrative inputs, not field measurements" : "Conceptual catchment · directional connectivity"}</p></div>
        <div className="twin-view-switch glass-panel">
          <button aria-pressed={viewMode === "3d"} onClick={() => setViewMode("3d")}><Box size={16}/> 3D Environment</button>
          <button aria-pressed={viewMode === "map"} onClick={() => setViewMode("map")}><MapIcon size={16}/> Geographic Context</button>
          <button aria-pressed={viewMode === "topology"} onClick={() => setViewMode("topology")}><GitFork size={16}/> Network Topology</button>
          <button onClick={() => setImmersive(!immersive)} aria-label={immersive ? "Exit immersive view" : "Enter immersive view"}>{immersive ? <Minimize2 size={17}/> : <Maximize2 size={17}/>}</button>
        </div>
      </header>
      <div className={`twin-panel-toggles ${viewMode === "3d" ? "panel-hidden" : ""}`}>
        <button className="btn-secondary" aria-expanded={showControls} onClick={() => { setShowControls(!showControls); if (window.innerWidth < 768) setShowDetails(false); }}><Layers size={16}/> Layers & scenario</button>
        <button className="btn-secondary" aria-expanded={showDetails} onClick={() => { setShowDetails(!showDetails); if (window.innerWidth < 768) setShowControls(false); }}>Site details</button>
      </div>
      {viewMode === "3d" && (
        <div className="twin-diorama-stage">
          <TwinDiorama
            embedded
            externalMode={
              demoState?.scenario_key === "recovery"
                ? "normal"
                : (demoState?.scenario_key as "normal" | "forecast" | "unexpected" | undefined)
            }
            externalRainfallMmHr={includeRainfall ? rainfallMmHr : 0}
            externalDryDays={includeDryDays ? dryDays : 0}
          />
        </div>
      )}
      {/* Main Grid */}
      <div className={`twin-body ${viewMode === "3d" ? "panel-hidden" : ""}`}>
        <div className="twin-map-wrap">
          <GlassPanel variant="elevated" noPadding className="twin-map-panel">
            <div className="twin-canvas">
              {viewMode === "map" ? (
                <DigitalTwinMap
                  locations={locations}
                  risks={risks}
                  selectedId={selected?.id}
                  onSelectLocation={(loc) => { setSelected(loc); setShowDetails(true); }}
                  basemap={basemap}
                  showNetwork={showNetwork}
                  showLabels={showLabels}
                  resetCamera={resetCamera}
                />
              ) : (
                <div className="topology-canvas w-full h-full flex flex-col justify-center">
                  <svg viewBox="0 0 800 380" className="w-full h-full" role="img" aria-label="Conceptual drainage connectivity"><defs><marker id="flow-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="5" markerHeight="5" orient="auto-start-reverse"><path d="M 0 0 L 10 5 L 0 10 z" fill="#476C65"/></marker></defs>
                    {/* Flow edges */}
                    {locations.flatMap((loc) => {
                      const positions: Record<string, [number, number]> = {"loc-001":[130,75],"loc-002":[130,175],"loc-003":[130,275],"loc-004":[280,325],"junc-001":[410,175],"loc-005":[560,175],"outfall-001":[705,225]};
                      return loc.downstream_connections.map((id) => {
                        const a = positions[loc.id], b = positions[id];
                        if (!a || !b) return null;
                        return <path key={`${loc.id}-${id}`} d={`M ${a[0]} ${a[1]} Q ${a[0]+90} ${b[1]} ${b[0]} ${b[1]}`} fill="none" stroke="#476C65" strokeOpacity={selected?.id === loc.id ? 1 : .42} strokeWidth={selected?.id === loc.id ? 4 : 2} markerEnd="url(#flow-arrow)"/>;
                      });
                    })}

                    {[
                      { id: "loc-001", x: 130, y: 75 },
                      { id: "loc-002", x: 130, y: 175 },
                      { id: "loc-003", x: 130, y: 275 },
                      { id: "loc-004", x: 280, y: 325 },
                      { id: "junc-001", x: 410, y: 175 },
                      { id: "loc-005", x: 560, y: 175 },
                      { id: "outfall-001", x: 705, y: 225 },
                    ].map((pos) => {
                      const loc = locations.find((l) => l.id === pos.id);
                      if (!loc) return null;
                      const r = risks.get(loc.id);
                      const isSel = selected?.id === loc.id;
                      const color = loc.is_monitored
                        ? getRiskColor(r?.risk_category)
                        : loc.is_outfall
                        ? "#A18C65"
                        : "#476C65";

                      return (
                        <g
                          key={loc.id}
                          onClick={() => { setSelected(loc); setShowDetails(true); }}
                          role="button" tabIndex={0} aria-label={`Select ${loc.name}`} onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); setSelected(loc); setShowDetails(true); } }}
                          className="cursor-pointer"
                        >
                          <circle
                            cx={pos.x}
                            cy={pos.y}
                            r={loc.is_monitored ? (isSel ? 18 : 14) : 11}
                            fill={color}
                            fillOpacity={loc.is_monitored ? 0.85 : 0.45}
                            stroke={isSel ? "#202D2B" : color}
                            strokeWidth={isSel ? 3 : 1.5}
                          />
                          <text
                            x={pos.x}
                            y={pos.y + 28}
                            textAnchor="middle"
                            fill="#202D2B"
                            fontSize="11"
                            fontFamily="monospace"
                          >
                            {loc.location_id}
                          </text>
                          <text
                            x={pos.x}
                            y={pos.y + 41}
                            textAnchor="middle"
                            fill="#65736D"
                            fontSize="10"
                          >
                            {loc.is_monitored
                              ? r?.total_risk_score !== undefined && r?.total_risk_score !== null
                                ? `Score ${r.total_risk_score}`
                                : "Monitored"
                              : loc.is_outfall
                              ? "Outfall"
                              : "Junction"}
                          </text>
                        </g>
                      );
                    })}
                  </svg>
                </div>
              )}
            </div>

            <div className="twin-legend">
              <div className="flex flex-wrap items-center gap-4">
                {["low", "moderate", "high", "critical"].map((cat) => (
                  <span key={cat} className="inline-flex items-center gap-1.5 capitalize text-muted-silver">
                    <span
                      className="w-2.5 h-2.5 rounded-full"
                      style={{ backgroundColor: getRiskColor(cat) }}
                    />
                    {cat}
                  </span>
                ))}
                <span className="inline-flex items-center gap-1.5 text-glacier-blue">
                  <span className="w-2.5 h-2.5 rounded-full bg-glacier-blue/70" /> Supporting Junction
                </span>
                <span className="inline-flex items-center gap-1.5 text-glacial-platinum">
                  <span className="w-2.5 h-2.5 rounded-full bg-glacial-platinum/80" /> Coastal Outfall
                </span>
              </div>
            </div>
          </GlassPanel>

          <div className="twin-provenance"><Info size={15}/><span>{showNetwork || viewMode === "topology" ? "Conceptual network · illustrative coordinates, not surveyed drains. Flow shows connectivity only." : "Geographic context only · enable the conceptual overlay to explore demonstration sites."}</span></div>
        </div>
        <aside className={`twin-controls ${showControls ? "" : "panel-hidden"}`}>
          <div className="glass-panel twin-layer-panel">
            <div className="panel-title"><h2>Map layers</h2><button aria-label="Collapse controls" onClick={() => setShowControls(false)}><X size={16}/></button></div>
            <label className="map-search"><Search size={15}/><input aria-label="Search conceptual locations" placeholder="Find a conceptual site" value={search} onChange={(e) => setSearch(e.target.value)}/></label>
            {search && <div className="map-search-results">{locations.filter(l => `${l.name} ${l.location_id}`.toLowerCase().includes(search.toLowerCase())).map(l => <button key={l.id} onClick={() => { setSelected(l); setShowNetwork(true); setShowDetails(true); setSearch(""); }}>{l.name}</button>)}</div>}
            <div className="map-style-picker">{(["satellite", "dark"] as const).map(style => <button key={style} aria-pressed={basemap === style} onClick={() => { setBasemap(style); setViewMode("map"); }}>{style === "satellite" ? "Satellite" : "Cartographic"}</button>)}</div>
            <label className="layer-toggle">Conceptual drain network<input type="checkbox" checked={showNetwork} onChange={e => setShowNetwork(e.target.checked)}/></label>
            <label className="layer-toggle">Site labels<input type="checkbox" checked={showLabels} onChange={e => setShowLabels(e.target.checked)}/></label>
            <button className="reset-camera" onClick={() => setResetCamera(v => v + 1)}><RefreshCw size={14}/> Reset camera</button>
            <p className="text-xs text-muted-silver">{monitoredLocations.length} monitored sites · {supportingNodes.length} supporting nodes. Demonstration data.</p>
          </div>
          <GlassPanel className="space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Sliders className="w-4 h-4 text-ocean-crystal" />
                <h2 className="font-semibold text-ink-primary">Scenario Simulation</h2>
              </div>
              <span className="text-[10px] px-2 py-0.5 rounded-full bg-risk-moderate/15 text-risk-moderate">
                Simulated
              </span>
            </div>

            <div className="space-y-3">
              <div>
                <div className="flex items-center justify-between text-xs mb-1">
                  <label className="flex items-center gap-2 text-muted-silver">
                    <input
                      type="checkbox"
                      checked={includeRainfall}
                      onChange={(e) => setIncludeRainfall(e.target.checked)}
                      className="accent-emerald-aqua"
                    />
                    Forecast Rainfall
                  </label>
                  <span className="font-mono text-soft-ivory tabular-nums">
                    {includeRainfall ? `${rainfallMmHr} mm/hr` : "Missing"}
                  </span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={50}
                  disabled={!includeRainfall}
                  value={rainfallMmHr}
                  onChange={(e) => setRainfallMmHr(Number(e.target.value))}
                  className="w-full accent-emerald-aqua disabled:opacity-40"
                />
              </div>

              <div>
                <div className="flex items-center justify-between text-xs mb-1">
                  <label className="flex items-center gap-2 text-muted-silver">
                    <input
                      type="checkbox"
                      checked={includeDryDays}
                      onChange={(e) => setIncludeDryDays(e.target.checked)}
                      className="accent-emerald-aqua"
                    />
                    Antecedent Dry Days
                  </label>
                  <span className="font-mono text-soft-ivory tabular-nums">
                    {includeDryDays ? `${dryDays} days` : "Missing"}
                  </span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={30}
                  disabled={!includeDryDays}
                  value={dryDays}
                  onChange={(e) => setDryDays(Number(e.target.value))}
                  className="w-full accent-emerald-aqua disabled:opacity-40"
                />
              </div>

              <button
                type="button"
                onClick={recomputeScenario}
                disabled={computing}
                className="btn-primary w-full text-sm py-2.5"
              >
                <RefreshCw className={`w-4 h-4 ${computing ? "animate-spin" : ""}`} />
                {computing ? "Recalculating..." : "Recalculate Catchment Risk"}
              </button>
            </div>
          </GlassPanel>

        </aside>
        <aside className={`twin-details ${showDetails ? "" : "panel-hidden"}`}>
          {selected && (
            <GlassPanel variant="elevated" className="space-y-4"><div className="panel-title"><span className="eyebrow">SELECTED SITE / CONCEPTUAL</span><button onClick={() => setShowDetails(false)} aria-label="Collapse site details"><X size={16}/></button></div>
              <div className="flex items-start justify-between gap-2">
                <div>
                  <span className="font-mono text-xs text-sea-glass">{selected.location_id}</span>
                  <h2 className="text-lg font-semibold text-soft-ivory mt-0.5">{selected.name}</h2>
                </div>
                {selected.is_monitored ? (
                  <RiskStatusBadge
                    category={selectedRisk?.risk_category}
                    score={selectedRisk?.total_risk_score}
                  />
                ) : (
                  <span className="text-xs px-2.5 py-1 rounded-full bg-ocean-crystal/15 text-ocean-crystal uppercase">
                    {selected.node_type}
                  </span>
                )}
              </div>

              <p className="text-sm text-ink-secondary leading-relaxed">{selected.description}</p>
              <div className="site-freshness"><span>Latest inspection</span><strong>{selectedObs[0] ? formatDateTime(selectedObs[0].observation_date) : "No observations available"}</strong></div>
              <p className="text-xs text-glacial-platinum">Risk is an illustrative prioritization score, not a calibrated flood probability.</p>

              <dl className="grid grid-cols-2 gap-2.5 text-xs pt-2 border-t border-white/10">
                <div>
                  <dt className="text-muted-silver">Drain Type</dt>
                  <dd className="text-soft-ivory capitalize">{selected.drainage_type?.replace(/_/g, " ")}</dd>
                </div>
                <div>
                  <dt className="text-muted-silver">Dimensions</dt>
                  <dd className="text-soft-ivory font-mono">
                    {selected.drainage_width_m}m × {selected.drainage_depth_m}m
                  </dd>
                </div>
                <div>
                  <dt className="text-muted-silver">Upstream Nodes</dt>
                  <dd className="text-soft-ivory font-mono">
                    {selected.upstream_connections.length ? selected.upstream_connections.join(", ") : "Headwater"}
                  </dd>
                </div>
                <div>
                  <dt className="text-muted-silver">Downstream</dt>
                  <dd className="text-soft-ivory font-mono">
                    {selected.downstream_connections.length ? selected.downstream_connections.join(", ") : "Receiving Bay"}
                  </dd>
                </div>
              </dl>

              {selectedRisk?.factor_contributions && (
                <div className="space-y-2 pt-3 border-t border-white/10">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-soft-ivory">Risk Factor Contributions</span>
                    <span className="text-muted-silver font-mono">{selectedRisk.scoring_version}</span>
                  </div>
                  {Object.entries(selectedRisk.factor_contributions).map(([key, val]) => (
                    <div key={key} className="space-y-1 text-xs">
                      <div className="flex justify-between">
                        <span className="capitalize text-muted-silver">{key.replace(/_/g, " ")}</span>
                        <span className="font-mono text-soft-ivory">
                          {val.status === "missing" ? "Missing" : `${val.contribution} pts`}
                        </span>
                      </div>
                      <div className="h-1.5 rounded-full bg-white/10 overflow-hidden">
                        <div
                          className="h-full bg-ocean-crystal rounded-full"
                          style={{ width: `${Math.min(100, (val.contribution ?? 0) * 2.5)}%` }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {selectedRisk?.missing_data_warnings && selectedRisk.missing_data_warnings.length > 0 && (
                <div className="p-3 rounded-xl bg-risk-moderate/10 border border-risk-moderate/25 text-xs text-risk-moderate space-y-1">
                  <div className="flex items-center gap-1.5 font-semibold">
                    <AlertTriangle className="w-3.5 h-3.5" /> Missing Input Warnings
                  </div>
                  {selectedRisk.missing_data_warnings.map((w, i) => (
                    <p key={i}>• {w}</p>
                  ))}
                </div>
              )}

              {selectedObs.length > 0 && (
                <div className="pt-3 border-t border-white/10 space-y-2">
                  <span className="text-xs font-semibold text-soft-ivory block">Recent Site Observations</span>
                  {selectedObs.map((o) => (
                    <div key={o.id} className="text-xs p-2.5 rounded-lg bg-obsidian/60 border border-white/5 flex justify-between">
                      <span className="text-muted-silver capitalize">{o.plastic_accumulation?.replace(/_/g, " ") || "Inspection"}</span>
                      <span className="font-mono text-soft-ivory">{formatDateTime(o.observation_date)}</span>
                    </div>
                  ))}
                </div>
              )}
            </GlassPanel>
          )}
        </aside>
      </div>
    </div>
  );
}
