"use client";
import {
  type CSSProperties,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import {
  Box,
  GitFork,
  Map as MapIcon,
  Maximize2,
  Minimize2,
  SlidersHorizontal,
  X,
  Search,
  LocateFixed,
  RotateCcw,
  Plus,
  Minus,
  Compass,
  Pause,
  Play,
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  RefreshCw,
  Layers,
  ShieldCheck,
} from "lucide-react";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";
import { useDemo } from "@/components/demo/DemoContext";
import { formatDateTime, getErrorMessage } from "@/lib/utils";
import type { MonitoringLocation, RiskAssessment } from "@/lib/types";
import {
  GUIDE,
  riskColor,
  type AtlasView,
  type CameraCommand,
} from "@/components/atlas/atlas-model";
import { useStationEvidence } from "@/components/atlas/useStationEvidence";
import AtlasTopology from "@/components/atlas/AtlasTopology";
import "./atlas.css";
const LoadingView = () => (
  <div className="atlas-empty" role="status">
    <span className="atlas-loading-mark">≋</span>
    <strong>Preparing the coastal atlas</strong>
    <span>Loading the selected view…</span>
  </div>
);
const GeographicMap = dynamic(
  () => import("@/components/atlas/AtlasGeographicMap"),
  { ssr: false, loading: LoadingView },
);
const District = dynamic(() => import("@/components/atlas/AtlasDistrict"), {
  ssr: false,
  loading: LoadingView,
});
const DEFAULT = { rain: 26, dry: 12, mode: "forecast" };
const MODES = [
  { id: "normal", label: "Daily Monitoring" },
  { id: "forecast", label: "Forecast-Based Prevention" },
  { id: "unexpected", label: "Unexpected Rainfall Response" },
];
export default function DigitalTwinPage() {
  const { user } = useAuth();
  const { demoState, scenarioVersion } = useDemo();
  const root = useRef<HTMLDivElement>(null);
  const [locations, setLocations] = useState<MonitoringLocation[]>([]);
  const [risks, setRisks] = useState<Map<string, RiskAssessment>>(new Map());
  const [dataWarnings, setDataWarnings] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [reload, setReload] = useState(0);
  const [selectedId, setSelectedId] = useState<string>();
  const [view, setView] = useState<AtlasView>("map");
  const [visited3d, setVisited3d] = useState(false);
  const [immersive, setImmersive] = useState(true);
  const [fullscreen, setFullscreen] = useState(false);
  const [controls, setControls] = useState(true);
  const [details, setDetails] = useState(false);
  const [basemap, setBasemap] = useState<"satellite" | "cartographic">(
    "cartographic",
  );
  const [network, setNetwork] = useState(true);
  const [labels, setLabels] = useState(true);
  const [riskLayer, setRiskLayer] = useState(true);
  const [flow, setFlow] = useState(true);
  const [paused, setPaused] = useState(false);
  const [search, setSearch] = useState("");
  const [draft, setDraft] = useState(DEFAULT);
  const [applied, setApplied] = useState(DEFAULT);
  const [includeRain, setIncludeRain] = useState(true);
  const [includeDry, setIncludeDry] = useState(true);
  const [appliedInputs, setAppliedInputs] = useState({ rain: true, dry: true });
  const [computing, setComputing] = useState(false);
  const [scenarioMessage, setScenarioMessage] = useState("");
  const [scenarioError, setScenarioError] = useState(false);
  const [command, setCommand] = useState<CameraCommand>({
    action: "fit",
    nonce: 0,
  });
  const [guide, setGuide] = useState<number | null>(null);
  const [guidePaused, setGuidePaused] = useState(false);
  const commandCamera = useCallback(
    (action: CameraCommand["action"]) =>
      setCommand((c) => ({ action, nonce: c.nonce + 1 })),
    [],
  );
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- Synchronize initial client-only viewport after hydration.
    if (window.innerWidth < 900) setControls(false);
    const change = () =>
      setFullscreen(document.fullscreenElement === root.current);
    document.addEventListener("fullscreenchange", change);
    return () => document.removeEventListener("fullscreenchange", change);
  }, []);
  useEffect(() => {
    let active = true;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- A new external demo version begins a fresh data request.
    setLoading(true);
    setLoadError("");
    (async () => {
      try {
        const result = await Promise.allSettled([
          api.getLocations(false),
          api.getLatestRisks(),
        ]);
        if (!active) return;
        if (result[0].status === "rejected") throw result[0].reason;
        const loadedLocations = result[0].value;
        setLocations(loadedLocations);
        setSelectedId(
          (id) => id || loadedLocations.find((l) => l.is_monitored)?.id,
        );
        setRisks(
          new Map(
            result[1].status === "fulfilled"
              ? result[1].value.map((r) => [r.location_id, r])
              : [],
          ),
        );
        setDataWarnings(
          result.flatMap((r, i) =>
            r.status === "rejected"
              ? [`${["Stations", "Risk assessments"][i]} unavailable`]
              : [],
          ),
        );
      } catch (e) {
        if (active) setLoadError(getErrorMessage(e, "Unable to load stations"));
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [scenarioVersion, reload]);
  useEffect(() => {
    if (!demoState) return;
    const value = {
      rain:
        demoState.scenario_key === "unexpected"
          ? demoState.active_rainfall_mm_hr
          : demoState.forecast_peak_mm_hr,
      dry: demoState.dry_days,
      mode:
        demoState.scenario_key === "recovery"
          ? "normal"
          : demoState.scenario_key,
    };
    // eslint-disable-next-line react-hooks/set-state-in-effect -- Synchronize user-selected demo state from the external workspace context.
    setDraft(value);
    setApplied(value);
    setIncludeRain(true);
    setIncludeDry(true);
    setAppliedInputs({ rain: true, dry: true });
    setScenarioMessage("");
  }, [demoState, scenarioVersion]);
  const {
    observations,
    requests,
    recoveries,
    loading: siteLoading,
    warnings: siteWarnings,
  } = useStationEvidence(selectedId, details, `${scenarioVersion}:${reload}`);
  const monitored = useMemo(
    () => locations.filter((l) => l.is_monitored),
    [locations],
  );
  const selected = locations.find((l) => l.id === selectedId);
  const selectedRisk = selectedId ? risks.get(selectedId) : undefined;
  const siteObs = useMemo(
    () =>
      observations
        .filter((o) => o.location_id === selectedId)
        .sort(
          (a, b) =>
            Date.parse(b.observation_date) - Date.parse(a.observation_date),
        ),
    [observations, selectedId],
  );
  const siteRecovery = recoveries?.filter(
    (r) =>
      r.location_id === selectedId &&
      r.weight_is_verified &&
      r.verification_status === "verified" &&
      r.measured_weight_kg != null,
  );
  const pending = requests?.filter(
    (r) =>
      r.location_id === selectedId &&
      !["completed", "cancelled", "rejected", "closed"].includes(r.status),
  );
  const dirty =
    JSON.stringify(draft) !== JSON.stringify(applied) ||
    includeRain !== appliedInputs.rain ||
    includeDry !== appliedInputs.dry;
  const select = useCallback(
    (loc: MonitoringLocation) => {
      setSelectedId(loc.id);
      setDetails(true);
      setNetwork(true);
      commandCamera("selected");
      if (window.innerWidth < 1200) setControls(false);
    },
    [commandCamera],
  );
  const switchView = (next: AtlasView) => {
    setView(next);
    if (next === "3d") setVisited3d(true);
  };
  const stopGuide = useCallback(() => {
    setGuidePaused(true);
  }, []);
  async function recalculate() {
    if (computing) return;
    setComputing(true);
    setScenarioError(false);
    setScenarioMessage(
      "Calculating station risks through the scoring service…",
    );
    const result = await Promise.allSettled(
      monitored.map((l) =>
        api.calculateRisk({
          location_id: l.id,
          rainfall_intensity_mm_hr: includeRain ? draft.rain : null,
          antecedent_dry_days: includeDry ? draft.dry : null,
          scenario_type: "simulated",
        }),
      ),
    );
    const successful = result.flatMap((r) =>
      r.status === "fulfilled" ? [r.value] : [],
    );
    const failures = result.length - successful.length;
    setRisks((previous) => {
      const next = new Map(previous);
      successful.forEach((r) => next.set(r.location_id, r));
      return next;
    });
    if (failures) {
      setScenarioError(true);
      setScenarioMessage(
        `${successful.length} of ${monitored.length} stations recalculated. ${failures} failed; previous results remain visible. Retry to complete this scenario.`,
      );
    } else {
      setApplied({ ...draft });
      setAppliedInputs({ rain: includeRain, dry: includeDry });
      setScenarioMessage(
        `Simulated scenario applied to ${successful.length} monitored stations.`,
      );
    }
    setComputing(false);
  }
  function guideStep(step: number) {
    setGuide(step);
    setGuidePaused(false);
    if (step === 0) {
      switchView("map");
      commandCamera("fit");
      setDetails(false);
    }
    if (step === 1) {
      switchView("topology");
      setNetwork(true);
      setDetails(false);
    }
    if (step === 2) {
      switchView("topology");
      setRiskLayer(true);
      const first = monitored[0];
      if (first) select(first);
    }
    if (step === 3) {
      setControls(true);
      setDetails(false);
    }
    if (step === 4) {
      switchView("topology");
      setFlow(true);
      setPaused(false);
      setDetails(false);
    }
    if (step === 5) {
      setDetails(false);
    }
  }
  async function toggleFullscreen() {
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else if (root.current?.requestFullscreen)
        await root.current.requestFullscreen();
      else setImmersive((v) => !v);
    } catch {
      setScenarioError(true);
      setScenarioMessage(
        "Fullscreen is unavailable in this browser; the atlas remains usable in immersive view.",
      );
    }
  }
  const resetDraft = () => {
    setDraft({ ...applied });
    setIncludeRain(appliedInputs.rain);
    setIncludeDry(appliedInputs.dry);
    setScenarioMessage("Draft restored to the last applied scenario.");
  };
  const timestamp = [...risks.values()]
    .map((r) => r.assessment_date)
    .filter(Boolean)
    .sort()
    .at(-1);
  return (
    <div
      ref={root}
      style={
        {
          "--atlas-flow-duration": `${Math.max(1.4, 4 - applied.rain / 20)}s`,
        } as CSSProperties
      }
      className={`twin-workspace atlas-workspace ${immersive ? "is-immersive" : "is-standard"} ${fullscreen ? "atlas-fullscreen" : ""}`}
    >
      <header className="atlas-header">
        <div>
          <p className="atlas-kicker">MUMBAI / ENVIRONMENTAL INTELLIGENCE</p>
          <h1>Catchment Digital Twin</h1>
          <p className="atlas-subtitle">
            Understand the network. <em>Anticipate the impact.</em>
          </p>
        </div>
        <div className="atlas-header-right">
          <div className="atlas-source">
            <i />
            {view === "map" ? "Geographic Context" : "Conceptual Network"}
            <span>·</span>
            {user?.is_demo ? "Demo Scenario" : "Stored assessments"}
          </div>
          <nav className="atlas-mode-switch" aria-label="Atlas view">
            {(
              [
                { id: "map", label: "Geographic Context", Icon: MapIcon },
                { id: "3d", label: "3D Environment", Icon: Box },
                { id: "topology", label: "Network Topology", Icon: GitFork },
              ] as const
            ).map(({ id, label, Icon }) => (
              <button
                key={id}
                aria-pressed={view === id}
                onClick={() => switchView(id)}
              >
                <Icon size={16} />
                <span>{label}</span>
              </button>
            ))}
          </nav>
        </div>
        <button
          className="atlas-icon"
          onClick={toggleFullscreen}
          aria-label={fullscreen ? "Exit fullscreen" : "Fullscreen"}
        >
          {fullscreen ? <Minimize2 size={19} /> : <Maximize2 size={19} />}
        </button>
      </header>
      <div className="atlas-toolbar">
        <div>
          <button
            aria-expanded={controls}
            onClick={() => {
              setControls((v) => !v);
              if (window.innerWidth < 1200) setDetails(false);
            }}
          >
            <SlidersHorizontal size={15} /> Layers & scenario
          </button>
          <button
            aria-expanded={details}
            disabled={!selected}
            onClick={() => {
              setDetails((v) => !v);
              if (window.innerWidth < 1200) setControls(false);
            }}
          >
            Site details
          </button>
        </div>
        <div className="atlas-camera">
          <button onClick={() => commandCamera("fit")}>
            <LocateFixed size={15} />
            <span>Fit all</span>
          </button>
          <button
            onClick={() => commandCamera("reset")}
            aria-label="Reset camera"
          >
            <RotateCcw size={15} />
            <span>Reset</span>
          </button>
          <button
            onClick={() => commandCamera("selected")}
            disabled={!selected}
          >
            <span>Focus selected</span>
          </button>
          <button
            onClick={() => {
              const l = locations.find((l) => l.node_type === "junction");
              if (l) setSelectedId(l.id);
              commandCamera("junction");
            }}
          >
            Junction
          </button>
          <button
            onClick={() => {
              const l = locations.find((l) => l.is_outfall);
              if (l) setSelectedId(l.id);
              commandCamera("outfall");
            }}
          >
            Outfall
          </button>
          <button
            onClick={() => {
              commandCamera("north");
            }}
            title={
              view === "map" ? "Map is always north-up" : "Reset orientation"
            }
          >
            <Compass size={15} />
            <span>{view === "map" ? "North up" : "Orientation"}</span>
          </button>
          {view === "map" && (
            <>
              <button aria-label="Zoom in" onClick={() => commandCamera("in")}>
                <Plus size={16} />
              </button>
              <button
                aria-label="Zoom out"
                onClick={() => commandCamera("out")}
              >
                <Minus size={16} />
              </button>
            </>
          )}
        </div>
        <div>
          <button onClick={() => guideStep(0)}>
            <Play size={14} /> Guided story
          </button>
          <button
            onClick={() => setImmersive((v) => !v)}
            aria-label={
              immersive ? "Exit immersive view" : "Enter immersive view"
            }
          >
            {immersive ? <Minimize2 size={15} /> : <Maximize2 size={15} />}
          </button>
        </div>
      </div>
      <div
        className={`atlas-body ${controls ? "has-console" : ""} ${details ? "has-details" : ""}`}
      >
        {controls && (
          <aside className="atlas-console twin-controls">
            <div className="atlas-panel-title">
              <h2>Intelligence Console</h2>
              <button
                aria-label="Collapse intelligence console"
                onClick={() => setControls(false)}
              >
                <X size={16} />
              </button>
            </div>
            <section>
              <p className="atlas-kicker">01 / VIEW & LAYERS</p>
              <div className="atlas-basemaps">
                {(["cartographic", "satellite"] as const).map((b) => (
                  <button
                    key={b}
                    aria-pressed={basemap === b}
                    onClick={() => {
                      setBasemap(b);
                      switchView("map");
                    }}
                  >
                    <span className={`atlas-basemap-swatch ${b}`} />
                    {b === "satellite" ? "Satellite" : "Cartographic"}
                  </button>
                ))}
              </div>
              <label className="atlas-search">
                <Search size={15} />
                <input
                  aria-label="Search conceptual locations"
                  placeholder="Find a station…"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                />
              </label>
              {search && (
                <div className="atlas-search-results">
                  {locations
                    .filter((l) =>
                      (l.name + l.location_id)
                        .toLowerCase()
                        .includes(search.toLowerCase()),
                    )
                    .map((l) => (
                      <button
                        key={l.id}
                        onClick={() => {
                          select(l);
                          setSearch("");
                        }}
                      >
                        {l.name}
                      </button>
                    ))}
                  {!locations.some((l) =>
                    (l.name + l.location_id)
                      .toLowerCase()
                      .includes(search.toLowerCase()),
                  ) && <p>No matching stations.</p>}
                </div>
              )}
              <div className="atlas-layer-grid">
                {[
                  {
                    label: "Conceptual drain network",
                    checked: network,
                    set: setNetwork,
                  },
                  { label: "Station labels", checked: labels, set: setLabels },
                  {
                    label: "Risk colors",
                    checked: riskLayer,
                    set: setRiskLayer,
                  },
                  { label: "Flow direction", checked: flow, set: setFlow },
                ].map((t) => (
                  <label key={t.label}>
                    <span>{t.label}</span>
                    <input
                      type="checkbox"
                      role="switch"
                      checked={t.checked}
                      onChange={(e) => t.set(e.target.checked)}
                    />
                  </label>
                ))}
              </div>
              <button
                className="atlas-text-button"
                disabled={!selected?.downstream_connections.length}
                onClick={() => {
                  const next = locations.find(
                    (l) => l.id === selected?.downstream_connections[0],
                  );
                  if (next) select(next);
                }}
              >
                Follow downstream <ArrowRight size={13} />
              </button>
              <button
                className="atlas-text-button"
                onClick={() => setPaused((v) => !v)}
              >
                {paused ? <Play size={13} /> : <Pause size={13} />}{" "}
                {paused ? "Resume animation" : "Pause animation"}
              </button>
            </section>
            <section>
              <p className="atlas-kicker">02 / SCENARIO PARAMETERS</p>
              <label className="atlas-field-label" htmlFor="atlas-mode">
                Operating mode
              </label>
              <select
                id="atlas-mode"
                value={draft.mode}
                disabled={computing}
                onChange={(e) =>
                  setDraft((d) => ({ ...d, mode: e.target.value }))
                }
              >
                {MODES.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.label}
                  </option>
                ))}
              </select>
              <p className="atlas-demo-tag">
                SIMULATED INPUTS · NOT OBSERVED WEATHER
              </p>
              {[
                {
                  key: "rain" as const,
                  label: "Rainfall intensity",
                  unit: "mm/hr",
                  max: 50,
                  enabled: includeRain,
                  set: setIncludeRain,
                },
                {
                  key: "dry" as const,
                  label: "Antecedent dry days",
                  unit: "days",
                  max: 30,
                  enabled: includeDry,
                  set: setIncludeDry,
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
                      min="0"
                      max={f.max}
                      step="1"
                      disabled={!f.enabled || computing}
                      value={draft[f.key]}
                      onChange={(e) =>
                        setDraft((d) => ({
                          ...d,
                          [f.key]: Math.min(
                            f.max,
                            Math.max(0, Number(e.target.value)),
                          ),
                        }))
                      }
                    />
                    <span>{f.enabled ? f.unit : "Missing"}</span>
                  </div>
                  <input
                    type="range"
                    aria-label={f.label}
                    min="0"
                    max={f.max}
                    disabled={!f.enabled || computing}
                    value={draft[f.key]}
                    onChange={(e) =>
                      setDraft((d) => ({
                        ...d,
                        [f.key]: Number(e.target.value),
                      }))
                    }
                  />
                </div>
              ))}
              <button
                className="atlas-primary"
                disabled={computing || !monitored.length}
                onClick={recalculate}
              >
                <RefreshCw
                  size={15}
                  className={computing ? "atlas-spin" : ""}
                />
                {computing
                  ? "Recalculating…"
                  : dirty
                    ? "Apply scenario"
                    : "Recalculate risk"}
              </button>
              <div className="atlas-secondary-actions">
                <button disabled={computing} onClick={resetDraft}>
                  Reset scenario
                </button>
                <button
                  disabled={computing}
                  onClick={() => {
                    setDraft({ ...DEFAULT });
                    setIncludeRain(true);
                    setIncludeDry(true);
                    setScenarioMessage(
                      "Defaults restored to draft. Apply to recalculate risks.",
                    );
                  }}
                >
                  Restore defaults
                </button>
              </div>
              {dirty && (
                <p className="atlas-draft-note">
                  Unapplied changes · views show the last applied scenario.
                </p>
              )}
              {draft.mode === "unexpected" && (
                <p className="atlas-safety">
                  <ShieldCheck size={16} /> Active rainfall changes the plan.
                  Pre-storm clearing requires a safe window; use the response
                  workflow.
                </p>
              )}
            </section>
            <section className="atlas-console-disclosure">
              <Layers size={16} />
              <p>
                Conceptual coordinates. Weighted risk heuristics. Flow direction
                is illustrative, not a hydraulic simulation.
              </p>
            </section>
          </aside>
        )}
        <main
          className="atlas-viewport"
          aria-label="Coastal intelligence atlas"
        >
          {loading ? (
            <LoadingView />
          ) : loadError ? (
            <div className="atlas-empty" role="alert">
              <h2>Station data unavailable</h2>
              <p>{loadError}</p>
              <button onClick={() => setReload((v) => v + 1)}>
                Retry station data
              </button>
            </div>
          ) : (
            <>
              <div className="atlas-view-layer" hidden={view !== "map"}>
                <GeographicMap
                  locations={locations}
                  risks={risks}
                  selectedId={selectedId}
                  onSelectLocation={select}
                  basemap={basemap}
                  showNetwork={network}
                  showLabels={labels}
                  showRisk={riskLayer}
                  flow={flow}
                  paused={paused || (guidePaused && guide !== null)}
                  active={view === "map"}
                  command={command}
                  onManual={stopGuide}
                />
              </div>
              <div className="atlas-view-layer" hidden={view !== "topology"}>
                <AtlasTopology
                  locations={locations}
                  risks={risks}
                  selectedId={selectedId}
                  onSelect={select}
                  flow={flow}
                  paused={paused || (guidePaused && guide !== null)}
                  showRisk={riskLayer}
                  labels={labels}
                  network={network}
                />
              </div>
              {visited3d && (
                <div className="atlas-view-layer" hidden={view !== "3d"}>
                  <District
                    risks={risks}
                    selectedId={selectedId}
                    onSelect={(id) => {
                      const l = locations.find((l) => l.id === id);
                      if (l) select(l);
                    }}
                    rainfall={appliedInputs.rain ? applied.rain : 0}
                    flow={flow}
                    paused={paused}
                    active={view === "3d"}
                    labels={labels}
                    showRisk={riskLayer}
                    network={network}
                    command={command}
                    onManual={stopGuide}
                  />
                </div>
              )}
            </>
          )}
          {guide !== null && (
            <div className="atlas-guide" aria-label="Guided presenter">
              <div>
                <span className="atlas-kicker">
                  GUIDED STORY / {guide + 1} OF 6{" "}
                  {guidePaused ? "· PAUSED" : "· MANUAL"}
                </span>
                <button
                  aria-label="Exit guided story"
                  onClick={() => setGuide(null)}
                >
                  <X size={16} />
                </button>
              </div>
              <h2>{GUIDE[guide].title}</h2>
              <p>{GUIDE[guide].body}</p>
              <div className="atlas-guide-actions">
                <button
                  disabled={guide === 0}
                  aria-label="Previous stage"
                  onClick={() => guideStep(guide - 1)}
                >
                  <ChevronLeft size={16} />
                </button>
                <button onClick={() => setGuidePaused((v) => !v)}>
                  {guidePaused ? "Resume" : "Pause"}
                </button>
                <button onClick={() => guideStep(0)}>Restart</button>
                {guide < 5 ? (
                  <button
                    disabled={guidePaused}
                    onClick={() => guideStep(guide + 1)}
                  >
                    Next <ChevronRight size={16} />
                  </button>
                ) : (
                  <Link href="/rainclock">
                    Open RainClock <ArrowRight size={16} />
                  </Link>
                )}
              </div>
            </div>
          )}
        </main>
        {details && selected && (
          <aside className="atlas-details twin-details">
            <div className="atlas-panel-title">
              <span className="atlas-kicker">STATION INTELLIGENCE</span>
              <button
                aria-label="Collapse site details"
                onClick={() => setDetails(false)}
              >
                <X size={16} />
              </button>
            </div>
            <p className="atlas-station-id">
              {selected.location_id} / CONCEPTUAL
            </p>
            <h2>{selected.name}</h2>
            <p>{selected.description}</p>
            <div
              className="atlas-risk-summary"
              style={{ borderColor: riskColor(selectedRisk?.risk_category) }}
            >
              <strong>
                {selectedRisk?.total_risk_score ?? "—"}
                <small>/100</small>
              </strong>
              <div>
                <span style={{ color: riskColor(selectedRisk?.risk_category) }}>
                  {selected.is_monitored
                    ? selectedRisk?.risk_category || "Unassessed"
                    : selected.node_type}
                </span>
                <small>
                  {selectedRisk?.scenario_type || "No risk assessment"}
                </small>
              </div>
            </div>
            <p className="atlas-small">
              Illustrative prioritization score, not a calibrated flood
              probability.
            </p>
            {siteLoading && <p role="status">Loading station evidence…</p>}
            {siteWarnings.length > 0 && (
              <p className="atlas-warning" role="status">
                {siteWarnings.join(" · ")}{" "}
                <button onClick={() => setReload((v) => v + 1)}>
                  Retry station evidence
                </button>
              </p>
            )}
            <dl className="atlas-facts">
              <div>
                <dt>Latest inspection</dt>
                <dd>
                  {siteObs[0]
                    ? formatDateTime(siteObs[0].observation_date)
                    : siteLoading
                      ? "Loading…"
                      : siteWarnings.some((w) => w.startsWith("Inspection"))
                        ? "Unavailable"
                        : "No inspection available"}
                </dd>
              </div>
              <div>
                <dt>Drain condition</dt>
                <dd>
                  {siteObs[0]?.drainage_condition?.replaceAll("_", " ") ||
                    "Not recorded"}
                </dd>
              </div>
              <div>
                <dt>Land use</dt>
                <dd>
                  {selected.land_use?.replaceAll("_", " ") || "Not recorded"}
                </dd>
              </div>
              <div>
                <dt>Historical plastic score</dt>
                <dd>{selectedRisk?.historical_plastic_score ?? "Missing"}</dd>
              </div>
              <div>
                <dt>Assessment rainfall</dt>
                <dd>
                  {selectedRisk?.rainfall_intensity_mm_hr != null
                    ? `${selectedRisk.rainfall_intensity_mm_hr} mm/hr`
                    : "Missing"}
                </dd>
              </div>
              <div>
                <dt>Factor completeness</dt>
                <dd>
                  {selectedRisk?.factor_contributions
                    ? `${Object.values(selectedRisk.factor_contributions).filter((f) => f.status === "available").length} / ${Object.keys(selectedRisk.factor_contributions).length}`
                    : "Unavailable"}
                </dd>
              </div>
              <div>
                <dt>Pending requests (loaded)</dt>
                <dd>{pending?.length ?? "Unavailable"}</dd>
              </div>
              <div>
                <dt>Verified measured recovery</dt>
                <dd>
                  {siteRecovery?.length
                    ? `${siteRecovery.reduce((n, r) => n + (r.measured_weight_kg || 0), 0).toFixed(1)} kg`
                    : recoveries
                      ? "No verified measurement"
                      : "Unavailable"}
                </dd>
              </div>
            </dl>
            {selectedRisk?.factor_contributions && (
              <section>
                <h3>Explainable risk factors</h3>
                {Object.entries(selectedRisk.factor_contributions).map(
                  ([name, f]) => (
                    <div className="atlas-factor" key={name}>
                      <div>
                        <span>{name.replaceAll("_", " ")}</span>
                        <strong>
                          {f.status === "missing"
                            ? "Missing"
                            : `${f.contribution ?? "—"} pts`}
                        </strong>
                      </div>
                      <meter
                        min="0"
                        max="30"
                        value={f.contribution ?? 0}
                        aria-label={name.replaceAll("_", " ")}
                      />
                    </div>
                  ),
                )}
              </section>
            )}
            {selectedRisk?.missing_data_warnings?.map((w) => (
              <p className="atlas-warning" key={w}>
                {w}
              </p>
            ))}
            {siteObs.length > 0 && (
              <details>
                <summary>Recent inspection history ({siteObs.length})</summary>
                {siteObs.slice(0, 8).map((o) => (
                  <p className="atlas-history" key={o.id}>
                    {formatDateTime(o.observation_date)}
                    <span>
                      {o.drainage_condition?.replaceAll("_", " ") ||
                        "Condition not recorded"}
                    </span>
                  </p>
                ))}
              </details>
            )}
            <div className="atlas-station-actions">
              {user?.role !== "analyst" && (
                <Link
                  href={`/daily-monitoring?station=${encodeURIComponent(selected.location_id)}`}
                >
                  Record inspection <ArrowRight size={14} />
                </Link>
              )}
              <Link href="/forecast-intelligence">
                View forecast <ArrowRight size={14} />
              </Link>
              <Link href="/rainclock">
                Open RainClock <ArrowRight size={14} />
              </Link>
              {user?.role !== "analyst" && (
                <Link href="/requests">
                  Create intervention <ArrowRight size={14} />
                </Link>
              )}
              <Link href="/recovery">
                View recovery ledger <ArrowRight size={14} />
              </Link>
            </div>
            <p className="atlas-small">
              Dispatch requires human approval. Only verified scale measurements
              count as recovered kilograms.
            </p>
          </aside>
        )}
      </div>
      {(scenarioMessage || dataWarnings.length > 0) && (
        <div
          className={`atlas-notice ${scenarioError ? "is-error" : ""}`}
          role="status"
        >
          {scenarioMessage || dataWarnings.join(" · ")}
          {dataWarnings.length > 0 && (
            <button onClick={() => setReload((v) => v + 1)}>Retry data</button>
          )}
        </div>
      )}
      <footer className="atlas-status">
        <div>
          <strong>{monitored.length}</strong> monitored <span>·</span>
          <strong>{locations.length - monitored.length}</strong> supporting{" "}
          <span className="atlas-status-divider" />
          <span>{MODES.find((m) => m.id === applied.mode)?.label}</span>
          <span>·</span>
          <strong>
            {appliedInputs.rain ? `${applied.rain} mm/hr` : "Rainfall missing"}
          </strong>
          <span className="atlas-source-label">SIMULATED INPUTS</span>
        </div>
        <div className="atlas-risk-legend">
          {["low", "moderate", "high", "critical"].map((r) => (
            <span key={r}>
              <i style={{ background: riskColor(r) }} />
              {r}
            </span>
          ))}
        </div>
        <span className="atlas-assessment-time">
          {timestamp
            ? `Assessed ${formatDateTime(timestamp)}`
            : "No assessment timestamp"}
        </span>
      </footer>
    </div>
  );
}
