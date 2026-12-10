"use client";

import {
  Activity,
  AlertTriangle,
  ArrowRight,
  Box,
  Building2,
  Clock,
  CloudRain,
  GitBranch,
  Layers,
  LocateFixed,
  Map as MapIcon,
  MapPin,
  Mountain,
  Pause,
  Play,
  Recycle,
  RefreshCw,
  Satellite,
  Search,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Trash2,
  X,
} from "lucide-react";
import type { MonitoringLocation } from "@/lib/types";
import {
  LAYER_CATALOG,
  MAP_STYLES,
  type AtlasLayersConfig,
  type LayerKey,
  type MapStyleId,
} from "@/components/atlas/atlas-model";

const LAYER_ICONS: Record<LayerKey, typeof Layers> = {
  basemap: MapIcon,
  satellite: Satellite,
  terrain: Mountain,
  buildings: Building2,
  network: GitBranch,
  stations: MapPin,
  observations: Trash2,
  risk: AlertTriangle,
  riskHalos: Sparkles,
  rainfall: CloudRain,
  rainclock: Clock,
  safety: ShieldAlert,
  recovery: Recycle,
};

const OPERATING_MODES = [
  { id: "normal", label: "Daily Monitoring" },
  { id: "forecast", label: "Forecast-Based Prevention" },
  { id: "unexpected", label: "Unexpected Rainfall Response" },
];

export default function AtlasLayersPanel({
  activeView = "map",
  onTopologyFit,
  onClose,
  styleId,
  onSelectStyle,
  onSwitchViewToMap,
  onSwitchViewTo3D,
  layers,
  onToggleLayer,
  onLayerOpacity,
  search,
  onSearchChange,
  locations,
  selected,
  onSelectLocation,
  flow,
  onToggleFlow,
  paused,
  onTogglePaused,
  flowSpeed,
  onFlowSpeed,
  traceUpstream,
  onToggleTraceUpstream,
  onTraceDebrisToOutfall,
  draft,
  onDraftChange,
  includeRain,
  onIncludeRainChange,
  includeDry,
  onIncludeDryChange,
  computing,
  dirty,
  onRecalculate,
  onResetDraft,
  onRestoreDefaults,
  safetyLockoutActive,
  rainclockAvailable,
  recoveryCount,
  observationsCount,
  offlineMode,
}: {
  activeView?: "map" | "3d" | "topology";
  onTopologyFit?: () => void;
  onClose: () => void;
  styleId: MapStyleId;
  onSelectStyle: (id: MapStyleId) => void;
  onSwitchViewToMap: () => void;
  onSwitchViewTo3D: () => void;
  layers: AtlasLayersConfig;
  onToggleLayer: (key: LayerKey, visible: boolean) => void;
  onLayerOpacity: (key: LayerKey, opacity: number) => void;
  search: string;
  onSearchChange: (q: string) => void;
  locations: MonitoringLocation[];
  selected?: MonitoringLocation;
  onSelectLocation: (loc: MonitoringLocation) => void;
  flow: boolean;
  onToggleFlow: (v: boolean) => void;
  paused: boolean;
  onTogglePaused: () => void;
  flowSpeed: 0.5 | 1 | 2;
  onFlowSpeed: (s: 0.5 | 1 | 2) => void;
  traceUpstream: boolean;
  onToggleTraceUpstream: (v: boolean) => void;
  onTraceDebrisToOutfall: () => void;
  draft: { rain: number; dry: number; mode: string };
  onDraftChange: React.Dispatch<React.SetStateAction<{ rain: number; dry: number; mode: string }>>;
  includeRain: boolean;
  onIncludeRainChange: (v: boolean) => void;
  includeDry: boolean;
  onIncludeDryChange: (v: boolean) => void;
  computing: boolean;
  dirty: boolean;
  onRecalculate: () => void;
  onResetDraft: () => void;
  onRestoreDefaults: () => void;
  safetyLockoutActive: boolean;
  rainclockAvailable: boolean;
  recoveryCount: number;
  observationsCount: number;
  offlineMode: boolean;
}) {
  const getAvailability = (key: LayerKey): string => {
    if (offlineMode && (key === "basemap" || key === "satellite" || key === "terrain" || key === "buildings")) {
      return key === "basemap" ? "Schematic" : "Offline";
    }
    if (key === "rainclock") return rainclockAvailable ? "Active" : "Pending";
    if (key === "safety") return safetyLockoutActive ? "Lockout" : "Standby";
    if (key === "recovery") return `${recoveryCount} batches`;
    if (key === "observations") return `${observationsCount} logs`;
    return "Active";
  };

  return (
    <aside className="atlas-console twin-controls" aria-label="Intelligence Layers & Scenario Console">
      <div className="atlas-panel-title">
        <h2>Intelligence Console</h2>
        <button aria-label="Collapse intelligence console" onClick={onClose}>
          <X size={16} />
        </button>
      </div>

      {/* 01 / Context-Aware Workspace Modes & Search */}
      <section>
        <p className="atlas-kicker">
          {activeView === "map"
            ? "01 / MAP STYLES & SEARCH"
            : activeView === "3d"
              ? "01 / 3D ENVIRONMENT & SEARCH"
              : "01 / NETWORK TOPOLOGY & SEARCH"}
        </p>

        {activeView === "map" ? (
          <div className="atlas-style-grid" role="group" aria-label="Map styles">
            {MAP_STYLES.map((st) => (
              <button
                key={st.id}
                type="button"
                aria-pressed={styleId === st.id}
                onClick={() => {
                  onSelectStyle(st.id);
                  onSwitchViewToMap();
                }}
                title={st.description}
              >
                <span className={`atlas-basemap-swatch ${st.id}`} />
                <span>{st.shortLabel}</span>
              </button>
            ))}
            <button
              type="button"
              onClick={onSwitchViewTo3D}
              title="Switch to dedicated Three.js conceptual catchment model"
            >
              <Box size={13} aria-hidden="true" />
              <span>3D Twin</span>
            </button>
          </div>
        ) : activeView === "3d" ? (
          <div className="atlas-layer-grid" role="group" aria-label="3D environment view modes">
            <button
              type="button"
              className="atlas-quick-btn"
              aria-pressed={!layers.risk.visible}
              onClick={() => onToggleLayer("risk", false)}
            >
              <Sparkles size={13} aria-hidden="true" />
              <span>Environmental View</span>
            </button>
            <button
              type="button"
              className="atlas-quick-btn"
              aria-pressed={layers.risk.visible}
              onClick={() => onToggleLayer("risk", true)}
            >
              <AlertTriangle size={13} aria-hidden="true" />
              <span>Risk Intelligence</span>
            </button>
          </div>
        ) : (
          <div className="atlas-layer-grid" role="group" aria-label="Topology focus modes">
            <button
              type="button"
              className="atlas-quick-btn"
              onClick={() => onTopologyFit?.()}
            >
              <LocateFixed size={13} aria-hidden="true" />
              <span>Fit Network</span>
            </button>
            <button
              type="button"
              className="atlas-quick-btn"
              aria-pressed={traceUpstream}
              onClick={() => onToggleTraceUpstream(!traceUpstream)}
            >
              <GitBranch size={13} aria-hidden="true" />
              <span>Upstream Trace</span>
            </button>
          </div>
        )}

        <label className="atlas-search">
          <Search size={15} aria-hidden="true" />
          <input
            aria-label="Search conceptual locations"
            placeholder="Find a station or node…"
            value={search}
            onChange={(e) => onSearchChange(e.target.value)}
          />
        </label>
        {search && (
          <div className="atlas-search-results">
            {locations
              .filter((l) =>
                (l.name + l.location_id).toLowerCase().includes(search.toLowerCase()),
              )
              .map((l) => (
                <button
                  key={l.id}
                  type="button"
                  onClick={() => {
                    onSelectLocation(l);
                    onSearchChange("");
                  }}
                >
                  {l.name}
                </button>
              ))}
            {!locations.some((l) =>
              (l.name + l.location_id).toLowerCase().includes(search.toLowerCase()),
            ) && <p>No matching stations.</p>}
          </div>
        )}
      </section>

      {/* 02 / Intelligence Layers */}
      <section>
        <p className="atlas-kicker">02 / INTELLIGENCE LAYERS</p>
        <div className="atlas-layer-grid">
          {[
            {
              key: "network" as const,
              label: "Conceptual drain network",
              checked: layers.network.visible,
              set: (v: boolean) => onToggleLayer("network", v),
            },
            {
              key: "stations" as const,
              label: "Station labels",
              checked: layers.stations.visible,
              set: (v: boolean) => onToggleLayer("stations", v),
            },
            {
              key: "risk" as const,
              label: "Risk colors",
              checked: layers.risk.visible,
              set: (v: boolean) => onToggleLayer("risk", v),
            },
            {
              key: "flow" as const,
              label: "Flow direction",
              checked: flow,
              set: onToggleFlow,
            },
          ].map((quick) => (
            <label key={quick.label} className="atlas-quick-switch">
              <span>{quick.label}</span>
              <input
                type="checkbox"
                role="switch"
                checked={quick.checked}
                onChange={(e) => quick.set(e.target.checked)}
              />
            </label>
          ))}
        </div>

        <details className="atlas-layers-accordion" open={activeView === "map"}>
          <summary>
            <Layers size={14} aria-hidden="true" />
            {activeView === "map"
              ? `All ${LAYER_CATALOG.length} Geospatial & Operational Layers`
              : "Operational Overlay Layers"}
          </summary>
          <div className="atlas-layers-list">
            {LAYER_CATALOG.filter((meta) =>
              activeView === "map"
                ? true
                : !["basemap", "satellite", "terrain", "buildings"].includes(meta.key),
            ).map((meta) => {
              const Icon = LAYER_ICONS[meta.key];
              const state = layers[meta.key];
              return (
                <div className="atlas-layer-card" key={meta.key}>
                  <div className="atlas-layer-head">
                    <label>
                      <Icon size={13} aria-hidden="true" />
                      <span>{meta.label}</span>
                      <input
                        type="checkbox"
                        role="switch"
                        aria-label={`Layer ${meta.label}`}
                        checked={state.visible}
                        onChange={(e) => onToggleLayer(meta.key, e.target.checked)}
                      />
                    </label>
                  </div>
                  <div className="atlas-layer-meta">
                    <span className="atlas-provenance-tag">{meta.provenance}</span>
                    <span className="atlas-status-tag">{getAvailability(meta.key)}</span>
                  </div>
                  {meta.hasOpacity && state.visible && (
                    <div className="atlas-opacity-row">
                      <span>Opacity</span>
                      <input
                        type="range"
                        aria-label={`${meta.label} opacity`}
                        min={0.15}
                        max={1}
                        step={0.05}
                        value={state.opacity}
                        style={
                          {
                            "--control-value": String(state.opacity),
                            "--attr-min": "0.15",
                            "--attr-max": "1",
                          } as React.CSSProperties
                        }
                        onChange={(e) => onLayerOpacity(meta.key, Number(e.target.value))}
                      />
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </details>

        <div className="atlas-trace-controls">
          <button
            type="button"
            className="atlas-text-button"
            disabled={!selected?.downstream_connections.length}
            onClick={() => {
              const next = locations.find(
                (l) => l.id === selected?.downstream_connections[0],
              );
              if (next) onSelectLocation(next);
            }}
          >
            Follow downstream <ArrowRight size={13} aria-hidden="true" />
          </button>

          <button
            type="button"
            className="atlas-text-button"
            disabled={!selected}
            onClick={onTraceDebrisToOutfall}
          >
            <Activity size={13} aria-hidden="true" /> Guided path to outfall
          </button>

          <label className="atlas-quick-switch">
            <span>Highlight upstream tributaries</span>
            <input
              type="checkbox"
              role="switch"
              checked={traceUpstream}
              onChange={(e) => onToggleTraceUpstream(e.target.checked)}
            />
          </label>

          <div className="atlas-speed-row">
            <button
              type="button"
              className="atlas-text-button"
              onClick={onTogglePaused}
            >
              {paused ? <Play size={13} aria-hidden="true" /> : <Pause size={13} aria-hidden="true" />}{" "}
              {paused ? "Resume animation" : "Pause animation"}
            </button>
            <div className="atlas-speed-pills" role="group" aria-label="Flow animation speed">
              {([0.5, 1, 2] as const).map((spd) => (
                <button
                  key={spd}
                  type="button"
                  aria-pressed={flowSpeed === spd}
                  onClick={() => onFlowSpeed(spd)}
                >
                  {spd}×
                </button>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* 03 / Scenario Parameters */}
      <section>
        <p className="atlas-kicker">03 / SCENARIO PARAMETERS</p>
        <label className="atlas-field-label" htmlFor="atlas-mode">
          Operating mode
        </label>
        <select
          id="atlas-mode"
          value={draft.mode}
          disabled={computing}
          onChange={(e) => onDraftChange((d) => ({ ...d, mode: e.target.value }))}
        >
          {OPERATING_MODES.map((m) => (
            <option key={m.id} value={m.id}>
              {m.label}
            </option>
          ))}
        </select>
        <p className="atlas-demo-tag">
          MAP WHAT-IF INPUTS · OPERATIONAL LOCKS ENFORCED ON SERVER
        </p>

        {[
          {
            key: "rain" as const,
            label: "Rainfall intensity",
            unit: "mm/hr",
            max: 50,
            enabled: includeRain,
            set: onIncludeRainChange,
          },
          {
            key: "dry" as const,
            label: "Antecedent dry days",
            unit: "days",
            max: 30,
            enabled: includeDry,
            set: onIncludeDryChange,
          },
        ].map((f) => (
          <div className="atlas-parameter" key={f.key}>
            <label>
              <input
                type="checkbox"
                checked={f.enabled}
                disabled={computing}
                onChange={(e) => f.set(e.target.checked)}
              />
              {f.label}
            </label>
            <div className="atlas-parameter-value">
              <input
                type="number"
                aria-label={`${f.label} value`}
                min={0}
                max={f.max}
                step={1}
                disabled={!f.enabled || computing}
                value={draft[f.key]}
                onChange={(e) =>
                  onDraftChange((d) => ({
                    ...d,
                    [f.key]: Math.min(f.max, Math.max(0, Number(e.target.value))),
                  }))
                }
              />
              <span>{f.enabled ? f.unit : "Missing"}</span>
            </div>
            <input
              type="range"
              aria-label={f.label}
              min={0}
              max={f.max}
              disabled={!f.enabled || computing}
              value={draft[f.key]}
              style={
                {
                  "--control-value": String(draft[f.key]),
                  "--attr-min": "0",
                  "--attr-max": String(f.max),
                } as React.CSSProperties
              }
              onChange={(e) =>
                onDraftChange((d) => ({
                  ...d,
                  [f.key]: Number(e.target.value),
                }))
              }
            />
          </div>
        ))}

        <button
          className="atlas-primary"
          disabled={computing || !locations.some((l) => l.is_monitored)}
          onClick={onRecalculate}
        >
          <RefreshCw
            size={15}
            className={computing ? "atlas-spin" : ""}
            aria-hidden="true"
          />
          {computing
            ? "Recalculating…"
            : dirty
              ? "Apply scenario"
              : "Recalculate risk"}
        </button>

        <div className="atlas-secondary-actions">
          <button disabled={computing} onClick={onResetDraft}>
            Reset scenario
          </button>
          <button disabled={computing} onClick={onRestoreDefaults}>
            Restore defaults
          </button>
        </div>

        {dirty && (
          <p className="atlas-draft-note">
            Unapplied changes · views show last applied scenario.
          </p>
        )}

        {(draft.mode === "unexpected" || safetyLockoutActive) && (
          <p className="atlas-safety">
            <ShieldCheck size={16} aria-hidden="true" />{" "}
            {safetyLockoutActive
              ? "Operational Safety Lockout active. Map sliders never bypass mandatory Supervisor Safety Clearance."
              : "Active rainfall restricts pre-storm drain entry; dispatch requires safe windows & approval."}
          </p>
        )}
      </section>

      <section className="atlas-console-disclosure">
        <Layers size={16} aria-hidden="true" />
        <p>
          Conceptual coordinates. Weighted risk heuristics (30/20/20/15/15). Flow
          illustration is not a validated hydraulic simulation.
        </p>
      </section>
    </aside>
  );
}
