"use client";

import { EvidenceUpload, EvidenceComparison } from "@/components/ui/EvidenceUpload";
import { DataUnavailable } from "@/components/ui/DataUnavailable";
import React, { Suspense, useCallback, useEffect, useMemo, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  AlertCircle,
  Camera,
  CheckCircle2,
  Eye,
  Plus,
  Save,
  Search,
  Sparkles,
  X,
} from "lucide-react";
import toast from "react-hot-toast";
import { api, resolveUploadUrl } from "@/lib/api";
import { useDemo } from "@/components/demo/DemoContext";
import type { MonitoringLocation, Observation } from "@/lib/types";
import { formatDateTime, formatWeight, getErrorMessage } from "@/lib/utils";
import { GlassModal, GlassPanel, PageSkeleton } from "@/components/ui/LiquidGlass";

const LITTER_CATEGORIES = [
  "PET bottles",
  "HDPE bags",
  "Packaging film",
  "Food wrappers",
  "Styrofoam",
  "Food containers",
  "Sachets",
  "Cloth/textile",
];

export default function DailyMonitoringPage() {
  return <Suspense fallback={<PageSkeleton />}><DailyMonitoringContent /></Suspense>;
}

async function loadMonitoringData(station: string | null) {
  const locs = await api.getLocations(true);
  const selected = station ? locs.find((loc) => loc.location_id === station) : undefined;
  if (station && !selected) throw new Error("This monitored station is unavailable.");
  const [obs, vision] = await Promise.all([
    api.getObservations({ limit: 50, ...(selected ? { location_id: selected.id } : {}) }),
    api.getVisionStatus().catch(() => ({ available: false })),
  ]);
  return { locs, obs, vision, selected };
}

function DailyMonitoringContent() {
  const { isDemoSession, scenarioVersion } = useDemo();
  const station = useSearchParams().get("station");
  const [locations, setLocations] = useState<MonitoringLocation[]>([]);
  const [observations, setObservations] = useState<Observation[]>([]);
  const [visionStatus, setVisionStatus] = useState<{ available: boolean; reason?: string } | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [saveStage, setSaveStage] = useState("");

  const [beforeFile, setBeforeFile] = useState<File | null>(null);
  const [afterFile, setAfterFile] = useState<File | null>(null);
  const [inspectObs, setInspectObs] = useState<Observation | null>(null);
  const [aiRunning, setAiRunning] = useState(false);
  const [reviewNotes, setReviewNotes] = useState("");
  const [reviewCount, setReviewCount] = useState("");
  const [searchObs, setSearchObs] = useState("");
  const [stationFilter, setStationFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");
  const [dateFilter, setDateFilter] = useState<"all" | "24h" | "7d">("all");

  const [form, setForm] = useState({
    location_id: "",
    observation_date: new Date().toISOString().slice(0, 16),
    drainage_condition: "partially_blocked",
    blockage_percentage: "35",
    water_level: "moderate",
    surrounding_cleanliness: "moderate",
    plastic_accumulation: "moderate",
    litter_categories: [] as string[],
    cleaning_performed: false,
    cleaning_method: "manual_removal",
    cleaning_duration_min: "45",
    measured_weight_kg: "",
    notes: "",
  });

  const loadAll = useCallback(async () => {
    const { locs, obs, vision: vStat } = await loadMonitoringData(station);
    setLocations(locs);
    setObservations(obs);
    setVisionStatus(vStat);
    if (locs.length > 0) {
      setForm((prev) => (prev.location_id ? prev : { ...prev, location_id: locs[0].id }));
    }
  }, [station]);

  useEffect(() => {
    let active = true;
    loadMonitoringData(station)
      .then(({ locs, obs, vision: vStat, selected }) => {
        if (!active) return;
        setLocations(locs);
        setObservations(obs);
        setVisionStatus(vStat);
        if (locs.length > 0) {
          setForm((prev) => ({ ...prev, location_id: selected?.id || prev.location_id || locs[0].id }));
        }
      })
      .catch((err: unknown) => {
        if (active) { setLoadError(getErrorMessage(err, "Failed to load observations")); toast.error(getErrorMessage(err, "Failed to load observations")); }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [station, scenarioVersion]);

  const resetForm = () => {
    setEditingId(null);
    setBeforeFile(null);
    setAfterFile(null);
    setForm({
      location_id: locations[0]?.id || "",
      observation_date: new Date().toISOString().slice(0, 16),
      drainage_condition: "partially_blocked",
      blockage_percentage: "35",
      water_level: "moderate",
      surrounding_cleanliness: "moderate",
      plastic_accumulation: "moderate",
      litter_categories: [],
      cleaning_performed: false,
      cleaning_method: "manual_removal",
      cleaning_duration_min: "45",
      measured_weight_kg: "",
      notes: "",
    });
  };

  const handleEdit = (obs: Observation) => {
    setEditingId(obs.id);
    setShowForm(true);
    setBeforeFile(null);
    setAfterFile(null);
    setForm({
      location_id: obs.location_id,
      observation_date: obs.observation_date.slice(0, 16),
      drainage_condition: obs.drainage_condition || "partially_blocked",
      blockage_percentage: obs.blockage_percentage !== null && obs.blockage_percentage !== undefined ? String(obs.blockage_percentage) : "",
      water_level: obs.water_level || "moderate",
      surrounding_cleanliness: obs.surrounding_cleanliness || "moderate",
      plastic_accumulation: obs.plastic_accumulation || "moderate",
      litter_categories: obs.litter_categories || [],
      cleaning_performed: obs.cleaning_performed,
      cleaning_method: obs.cleaning_method || "manual_removal",
      cleaning_duration_min: obs.cleaning_duration_min ? String(obs.cleaning_duration_min) : "",
      measured_weight_kg: obs.measured_weight_kg !== null && obs.measured_weight_kg !== undefined ? String(obs.measured_weight_kg) : "",
      notes: obs.notes || "",
    });
  };

  const handleSave = async (targetStatus: "draft" | "submitted") => {
    if (submitting) return;
    if (!form.location_id) {
      toast.error("Please select a monitoring location.");
      return;
    }

    let weightVal: number | null = null;
    if (form.measured_weight_kg.trim() !== "") {
      weightVal = Number(form.measured_weight_kg);
      if (Number.isNaN(weightVal) || weightVal < 0) {
        toast.error("Measured weight must be a valid non-negative number.");
        return;
      }
    }

    setSubmitting(true);
    setSaveStage("Saving inspection record…");
    try {
      const payload = {
        location_id: form.location_id,
        observation_date: new Date(form.observation_date).toISOString(),
        drainage_condition: form.drainage_condition,
        blockage_percentage: form.blockage_percentage !== "" ? Number(form.blockage_percentage) : null,
        water_level: form.water_level,
        surrounding_cleanliness: form.surrounding_cleanliness,
        plastic_accumulation: form.plastic_accumulation,
        litter_categories: form.litter_categories,
        cleaning_performed: form.cleaning_performed,
        cleaning_method: form.cleaning_performed ? form.cleaning_method : null,
        cleaning_duration_min: form.cleaning_performed && form.cleaning_duration_min ? Number(form.cleaning_duration_min) : null,
        measured_weight_kg: weightVal,
        weight_is_measured: weightVal !== null,
        notes: form.notes || null,
        status: targetStatus,
      };

      const saved = editingId
        ? await api.updateObservation(editingId, payload)
        : await api.createObservation(payload);

      setEditingId(saved.id); // Retry a failed upload against the same persisted record.
      if (beforeFile) {
        setSaveStage("Uploading before-cleaning evidence…");
        await api.uploadObservationPhoto(saved.id, "before", beforeFile);
        setBeforeFile(null);
      }
      if (afterFile) {
        setSaveStage("Uploading after-cleaning evidence…");
        await api.uploadObservationPhoto(saved.id, "after", afterFile);
        setAfterFile(null);
      }

      toast.success(targetStatus === "draft" ? "Observation draft saved" : "Observation submitted & persisted");
      setShowForm(false);
      resetForm();
      await loadAll();
    } catch (err: unknown) {
      toast.error(getErrorMessage(err, "Failed to save observation"));
    } finally {
      setSubmitting(false);
      setSaveStage("");
    }
  };

  const runVisionAnalysis = async (obs: Observation) => {
    setAiRunning(true);
    try {
      const res = await api.analyzeObservationPhoto(obs.id, "before");
      if (!res.available) {
        toast(res.message || "AI vision model not configured — manual review ready.");
      } else {
        toast.success("AI screening complete; ready for operator review");
      }
      await loadAll();
      const updated = (await api.getObservations({ limit: 50 })).find((o) => o.id === obs.id);
      if (updated) setInspectObs(updated);
    } catch (err: unknown) {
      toast.error(getErrorMessage(err, "Vision analysis unavailable"));
    } finally {
      setAiRunning(false);
    }
  };

  const saveManualReview = async () => {
    if (!inspectObs) return;
    try {
      const updated = await api.saveObservationAIReview(inspectObs.id, {
        reviewed_categories: inspectObs.litter_categories || [],
        corrected_count_estimate: reviewCount ? Number(reviewCount) : null,
        manual_review_notes: reviewNotes,
        approved: true,
      });
      setInspectObs(updated);
      toast.success("Operator verification saved");
      await loadAll();
    } catch (err: unknown) {
      toast.error(getErrorMessage(err, "Could not save review"));
    }
  };

  const locMap = useMemo(() => new Map(locations.map((l) => [l.id, l])), [locations]);

  const filteredObservations = useMemo(() => {
    const q = searchObs.trim().toLowerCase();
    const referenceMs = observations.reduce((latest, o) => {
      const t = new Date(o.observation_date).getTime();
      return Number.isFinite(t) && t > latest ? t : latest;
    }, 0);

    return observations.filter((obs) => {
      const loc = locMap.get(obs.location_id);
      if (stationFilter !== "all" && obs.location_id !== stationFilter) return false;
      if (statusFilter !== "all" && obs.status !== statusFilter) return false;
      if (dateFilter !== "all" && referenceMs > 0) {
        const obsMs = new Date(obs.observation_date).getTime();
        const maxAge = dateFilter === "24h" ? 24 * 3600 * 1000 : 7 * 24 * 3600 * 1000;
        if (referenceMs - obsMs > maxAge) return false;
      }
      if (!q) return true;
      return (
        (loc?.name || "").toLowerCase().includes(q) ||
        (loc?.location_id || "").toLowerCase().includes(q) ||
        (obs.notes || "").toLowerCase().includes(q) ||
        (obs.drainage_condition || "").toLowerCase().includes(q) ||
        (obs.plastic_accumulation || "").toLowerCase().includes(q)
      );
    });
  }, [observations, locMap, stationFilter, statusFilter, dateFilter, searchObs]);

  if (loading) return <PageSkeleton />;
  if (loadError) return <DataUnavailable message={loadError}/>;

  return (
    <div className="p-4 md:p-6 lg:p-8 max-w-7xl mx-auto space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <p className="eyebrow mb-3">FIELD OPERATIONS / OBSERVE & RECORD</p>
          <h1 className="text-2xl md:text-3xl font-semibold tracking-tight text-soft-ivory">
            Daily Monitoring & Field Inspection
          </h1>
          <p className="text-sm text-muted-silver mt-1">
            Record drainage conditions, upload before/after evidence, and log scale-measured plastic weights.
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            if (showForm) {
              setShowForm(false);
              resetForm();
            } else {
              resetForm();
              setShowForm(true);
            }
          }}
          className="btn-primary text-sm"
        >
          {showForm ? <X className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
          {showForm ? "Cancel" : "New Field Inspection"}
        </button>
      </div>

      {/* Form Panel */}
      {showForm && (
        <GlassPanel variant="elevated" className="space-y-5">
          <div className="flex items-center justify-between border-b border-white/10 pb-3">
            <h2 className="text-lg font-semibold text-soft-ivory">
              {editingId ? "Edit Inspection Record" : "New Field Inspection Record"}
            </h2>
            <span className="text-xs text-muted-silver">
              Measured weights require physical scale entry
            </span>
          </div>

          <div className="grid md:grid-cols-3 gap-4">
            <div>
              <label htmlFor="obs-location" className="block text-xs text-muted-silver mb-1.5">
                Monitoring Location *
              </label>
              <select
                id="obs-location"
                value={form.location_id}
                onChange={(e) => setForm((f) => ({ ...f, location_id: e.target.value }))}
                className="glass-input w-full px-3 py-2.5 text-sm"
              >
                {locations.map((l) => (
                  <option key={l.id} value={l.id} className="bg-deep-ocean">
                    {l.location_id} — {l.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="obs-date" className="block text-xs text-muted-silver mb-1.5">
                Inspection Date & Time *
              </label>
              <input
                id="obs-date"
                type="datetime-local"
                value={form.observation_date}
                onChange={(e) => setForm((f) => ({ ...f, observation_date: e.target.value }))}
                className="glass-input w-full px-3 py-2.5 text-sm"
              />
            </div>

            <div>
              <label htmlFor="obs-blockage" className="block text-xs text-muted-silver mb-1.5">
                Estimated Blockage (%)
              </label>
              <input
                id="obs-blockage"
                type="number"
                min={0}
                max={100}
                value={form.blockage_percentage}
                onChange={(e) => setForm((f) => ({ ...f, blockage_percentage: e.target.value }))}
                className="glass-input w-full px-3 py-2.5 text-sm"
              />
            </div>

            <div>
              <label htmlFor="obs-drain-cond" className="block text-xs text-muted-silver mb-1.5">
                Drainage Condition
              </label>
              <select
                id="obs-drain-cond"
                value={form.drainage_condition}
                onChange={(e) => setForm((f) => ({ ...f, drainage_condition: e.target.value }))}
                className="glass-input w-full px-3 py-2.5 text-sm"
              >
                <option value="clear" className="bg-deep-ocean">Clear</option>
                <option value="mostly_clear" className="bg-deep-ocean">Mostly Clear</option>
                <option value="partially_blocked" className="bg-deep-ocean">Partially Blocked</option>
                <option value="mostly_blocked" className="bg-deep-ocean">Mostly Blocked</option>
                <option value="fully_blocked" className="bg-deep-ocean">Fully Blocked</option>
              </select>
            </div>

            <div>
              <label htmlFor="obs-water" className="block text-xs text-muted-silver mb-1.5">
                Water Level
              </label>
              <select
                id="obs-water"
                value={form.water_level}
                onChange={(e) => setForm((f) => ({ ...f, water_level: e.target.value }))}
                className="glass-input w-full px-3 py-2.5 text-sm"
              >
                <option value="dry" className="bg-deep-ocean">Dry</option>
                <option value="low" className="bg-deep-ocean">Low</option>
                <option value="moderate" className="bg-deep-ocean">Moderate</option>
                <option value="high" className="bg-deep-ocean">High</option>
              </select>
            </div>

            <div>
              <label htmlFor="obs-plastic" className="block text-xs text-muted-silver mb-1.5">
                Visible Plastic Accumulation
              </label>
              <select
                id="obs-plastic"
                value={form.plastic_accumulation}
                onChange={(e) => setForm((f) => ({ ...f, plastic_accumulation: e.target.value }))}
                className="glass-input w-full px-3 py-2.5 text-sm"
              >
                <option value="none" className="bg-deep-ocean">None</option>
                <option value="minimal" className="bg-deep-ocean">Minimal</option>
                <option value="light" className="bg-deep-ocean">Light</option>
                <option value="moderate" className="bg-deep-ocean">Moderate</option>
                <option value="heavy" className="bg-deep-ocean">Heavy</option>
                <option value="very_heavy" className="bg-deep-ocean">Very Heavy</option>
              </select>
            </div>
          </div>

          <div>
            <span className="block text-xs text-muted-silver mb-2">Suspected Litter Categories</span>
            <div className="flex flex-wrap gap-2">
              {LITTER_CATEGORIES.map((cat) => {
                const selected = form.litter_categories.includes(cat);
                return (
                  <button
                    key={cat}
                    type="button"
                    onClick={() =>
                      setForm((f) => ({
                        ...f,
                        litter_categories: selected
                          ? f.litter_categories.filter((c) => c !== cat)
                          : [...f.litter_categories, cat],
                      }))
                    }
                    className={`px-3 py-1.5 rounded-lg text-xs border cursor-pointer transition-colors ${
                      selected
                        ? "bg-emerald-aqua/20 text-emerald-aqua border-emerald-aqua/40"
                        : "bg-white/5 text-muted-silver border-white/10 hover:text-soft-ivory"
                    }`}
                  >
                    {cat}
                  </button>
                );
              })}
            </div>
          </div>

          <section aria-label="Inspection evidence" className="grid md:grid-cols-2 gap-5 border-t border-white/10 pt-5">
            <EvidenceUpload id="before-photo" label="Before-Cleaning Photograph" file={beforeFile} onChange={setBeforeFile} disabled={submitting}/>
            <EvidenceUpload id="after-photo" label="After-Cleaning Photograph" file={afterFile} onChange={setAfterFile} disabled={submitting}/>
            {isDemoSession && (
              <div className="md:col-span-2 flex flex-wrap items-center justify-between gap-3 p-3 rounded-xl bg-obsidian/55 border border-white/10 text-xs">
                <span className="text-muted-silver">
                  Offline stage helper: preload bundled sample plates (labeled as demonstration evidence, not real field photography).
                </span>
                <button
                  type="button"
                  onClick={async () => {
                    try {
                      const [bRes, aRes] = await Promise.all([
                        fetch("/assets/demo/worli-before.png"),
                        fetch("/assets/demo/worli-after.png"),
                      ]);
                      const [bBlob, aBlob] = await Promise.all([bRes.blob(), aRes.blob()]);
                      setBeforeFile(new File([bBlob], "demo-before-sample.png", { type: "image/png" }));
                      setAfterFile(new File([aBlob], "demo-after-sample.png", { type: "image/png" }));
                      toast.success("Sample demonstration photos staged for upload");
                    } catch {
                      toast.error("Unable to load bundled demo plates");
                    }
                  }}
                  className="btn-secondary text-xs py-1.5 px-3 min-h-[34px]"
                >
                  Attach Sample Demo Photos
                </button>
              </div>
            )}
          </section>
          {/* Cleaning & Measured Weight */}
          <div className="space-y-4 pt-2 border-t border-white/10">
            <label className="inline-flex items-center gap-2.5 text-sm cursor-pointer">
              <input
                type="checkbox"
                checked={form.cleaning_performed}
                onChange={(e) => setForm((f) => ({ ...f, cleaning_performed: e.target.checked }))}
                className="accent-emerald-aqua w-4 h-4"
              />
              <span>Cleaning activity performed during this visit</span>
            </label>

            {form.cleaning_performed && (
              <div className="grid md:grid-cols-3 gap-4">
                <div>
                  <label htmlFor="clean-method" className="block text-xs text-muted-silver mb-1.5">
                    Cleaning Method
                  </label>
                  <select
                    id="clean-method"
                    value={form.cleaning_method}
                    onChange={(e) => setForm((f) => ({ ...f, cleaning_method: e.target.value }))}
                    className="glass-input w-full px-3 py-2.5 text-sm"
                  >
                    <option value="manual_removal" className="bg-deep-ocean">Manual Removal</option>
                    <option value="manual_with_net" className="bg-deep-ocean">Manual with Screen Net</option>
                    <option value="mechanical_assist" className="bg-deep-ocean">Mechanical Assist</option>
                  </select>
                </div>
                <div>
                  <label htmlFor="clean-dur" className="block text-xs text-muted-silver mb-1.5">
                    Duration (minutes)
                  </label>
                  <input
                    id="clean-dur"
                    type="number"
                    min={0}
                    value={form.cleaning_duration_min}
                    onChange={(e) => setForm((f) => ({ ...f, cleaning_duration_min: e.target.value }))}
                    className="glass-input w-full px-3 py-2.5 text-sm"
                  />
                </div>
                <div>
                  <label htmlFor="measured-weight" className="block text-xs text-muted-silver mb-1.5">
                    Actual Measured Weight (kg)
                  </label>
                  <input
                    id="measured-weight"
                    type="number"
                    step="0.01"
                    value={form.measured_weight_kg}
                    onChange={(e) => setForm((f) => ({ ...f, measured_weight_kg: e.target.value }))}
                    placeholder="Leave blank if unweighed"
                    className="glass-input w-full px-3 py-2.5 text-sm"
                  />
                </div>
              </div>
            )}
          </div>

          <div>
            <label htmlFor="obs-notes" className="block text-xs text-muted-silver mb-1.5">
              Inspector Notes
            </label>
            <textarea
              id="obs-notes"
              rows={2}
              value={form.notes}
              onChange={(e) => setForm((f) => ({ ...f, notes: e.target.value }))}
              placeholder="Channel observations, access conditions, or scale verification details..."
              className="glass-input w-full px-3 py-2.5 text-sm"
            />
          </div>

          <p role="status" className="text-sm text-sea-glass">{saveStage}</p>
          <div className="flex flex-wrap justify-end gap-3">
            <button
              type="button"
              disabled={submitting}
              onClick={() => handleSave("draft")}
              className="btn-secondary text-sm"
            >
              <Save className="w-4 h-4" /> Save Draft
            </button>
            <button
              type="button"
              disabled={submitting}
              onClick={() => handleSave("submitted")}
              className="btn-primary text-sm"
            >
              <CheckCircle2 className="w-4 h-4" /> Submit Observation
            </button>
          </div>
        </GlassPanel>
      )}

      {/* AI Vision Availability Notice */}
      <GlassPanel className="py-3.5 px-5 flex flex-wrap items-center justify-between gap-3 text-xs">
        <div className="flex items-center gap-2.5">
          <Sparkles className="w-4 h-4 text-sea-glass shrink-0" />
          <span className="text-muted-silver">
            AI Vision Photo Screening:{" "}
            <strong className="text-soft-ivory">
              {visionStatus?.available ? "Model Active" : "Unavailable (No API Key Configured)"}
            </strong>{" "}
            — Manual inspection & operator corrections remain fully active.
          </span>
        </div>
      </GlassPanel>

      {/* Observations Table */}
      <GlassPanel className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-semibold text-soft-ivory">Persisted Inspection Ledger</h2>
            <p className="text-xs text-muted-silver">
              Showing {filteredObservations.length} of {observations.length} session inspection record(s)
            </p>
          </div>
          {station && (
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <p>Records for <strong className="font-mono text-sea-glass">{station}</strong></p>
              <Link href="/daily-monitoring" className="text-[#19463F] underline">Show all stations</Link>
            </div>
          )}
        </div>

        {/* Ledger Filter Bar */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
          <label className="relative flex items-center">
            <Search className="w-3.5 h-3.5 text-muted-silver absolute left-3 pointer-events-none" aria-hidden="true" />
            <input
              type="search"
              value={searchObs}
              onChange={(e) => setSearchObs(e.target.value)}
              placeholder="Search site, condition, notes…"
              aria-label="Search inspections"
              data-testid="daily-search-input"
              className="glass-input w-full pl-9 pr-3 py-2 text-xs"
            />
          </label>
          <select
            aria-label="Filter by station"
            value={stationFilter}
            onChange={(e) => setStationFilter(e.target.value)}
            data-testid="daily-station-filter"
            className="glass-input px-3 py-2 text-xs"
          >
            <option value="all">All Monitored Stations</option>
            {locations.map((loc) => (
              <option key={loc.id} value={loc.id}>
                {loc.location_id} ({loc.location_id.replace("MUM-", "")})
              </option>
            ))}
          </select>
          <select
            aria-label="Filter by inspection status"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            data-testid="daily-status-filter"
            className="glass-input px-3 py-2 text-xs"
          >
            <option value="all">All Statuses</option>
            <option value="submitted">Submitted Only</option>
            <option value="draft">Drafts Only</option>
          </select>
          <select
            aria-label="Filter by date range"
            value={dateFilter}
            onChange={(e) => setDateFilter(e.target.value as "all" | "24h" | "7d")}
            data-testid="daily-date-filter"
            className="glass-input px-3 py-2 text-xs"
          >
            <option value="all">All Dates</option>
            <option value="24h">Latest 24 Hours</option>
            <option value="7d">Latest 7 Days</option>
          </select>
        </div>

        <div className="table-wrapper table-sticky-container" tabIndex={0} role="region" aria-label="Inspection records">
          <table role="table" className="responsive-ledger w-full text-sm text-left border-collapse">
            <thead>
              <tr className="border-b border-white/10 text-xs uppercase tracking-wider text-muted-silver">
                <th className="py-3 px-2 pr-4">Date</th>
                <th className="py-3 pr-4">Station</th>
                <th className="py-3 pr-4">Condition</th>
                <th className="py-3 pr-4">Accumulation</th>
                <th className="py-3 pr-4">Measured Weight</th>
                <th className="py-3 pr-4">Photos / AI</th>
                <th className="py-3 pr-4">Status</th>
                <th className="py-3 pr-2 text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {filteredObservations.map((obs) => {
                const loc = locMap.get(obs.location_id);
                return (
                  <tr key={obs.id} className="border-b border-white/5 hover:bg-white/[0.02]">
                    <td data-label="Date" className="py-3.5 pr-4 text-xs font-mono text-soft-ivory whitespace-nowrap">
                      {formatDateTime(obs.observation_date)}
                    </td>
                    <td data-label="Station" className="py-3.5 pr-4">
                      <span className="font-medium text-soft-ivory block">{loc?.name || obs.location_id}</span>
                      <span className="font-mono text-xs text-muted-silver">{loc?.location_id}</span>
                    </td>
                    <td data-label="Condition" className="py-3.5 pr-4 capitalize text-muted-silver">
                      {obs.drainage_condition?.replace(/_/g, " ") || "—"}
                    </td>
                    <td data-label="Accumulation" className="py-3.5 pr-4 capitalize text-muted-silver">
                      {obs.plastic_accumulation?.replace(/_/g, " ") || "—"}
                    </td>
                    <td data-label="Measured Weight" className="py-3.5 pr-4 font-mono tabular-nums">
                      {obs.weight_is_measured ? (
                        <span className="text-emerald-aqua">{formatWeight(obs.measured_weight_kg)}</span>
                      ) : (
                        <span className="text-muted-silver/60">Unmeasured</span>
                      )}
                    </td>
                    <td data-label="Photos / AI" className="py-3.5 pr-4 text-xs">
                      {obs.before_photo_url || obs.after_photo_url ? (
                        <div className="flex flex-wrap items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => {
                              setInspectObs(obs);
                              setReviewNotes(obs.ai_operator_corrections?.manual_review_notes || "");
                              setReviewCount(
                                obs.ai_operator_corrections?.corrected_count_estimate
                                  ? String(obs.ai_operator_corrections.corrected_count_estimate)
                                  : ""
                              );
                            }}
                            className="inline-flex items-center gap-1 text-[#19463F] font-medium hover:underline cursor-pointer"
                          >
                            <Camera className="w-3.5 h-3.5" /> Inspect Photos
                          </button>
                          <span className="inline-flex items-center gap-1 font-mono text-[10px] px-1.5 py-0.5 rounded bg-[#F2F1EB] border border-[#D9DFD7] text-[#52645E]">
                            {obs.before_photo_url ? "Before" : ""}
                            {obs.before_photo_url && obs.after_photo_url ? " · " : ""}
                            {obs.after_photo_url ? "After" : ""}
                          </span>
                          {obs.ai_analysis && (
                            <span className="inline-flex items-center px-1.5 py-0.5 rounded bg-[#19463F]/10 text-[#19463F] font-mono text-[10px]">
                              AI Screened
                            </span>
                          )}
                        </div>
                      ) : (
                        <span className="text-muted-silver/50">No photo</span>
                      )}
                    </td>
                    <td data-label="Status" className="py-3.5 pr-4">
                      <span
                        className={`text-xs uppercase px-2.5 py-0.5 rounded-full ${
                          obs.status === "submitted"
                            ? "bg-emerald-aqua/15 text-emerald-aqua"
                            : "bg-white/10 text-muted-silver"
                        }`}
                      >
                        {obs.status}
                      </span>
                    </td>
                    <td data-label="Actions" className="py-3.5 text-right">
                      <button
                        type="button"
                        onClick={() => handleEdit(obs)}
                        className="text-xs text-emerald-aqua hover:underline cursor-pointer"
                      >
                        Edit
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {observations.length === 0 && (
          <div className="text-center py-10 text-sm text-muted-silver">
            <Eye className="w-6 h-6 mx-auto mb-2 opacity-40" />
            No observations logged yet.
          </div>
        )}
      </GlassPanel>

      {/* Photo & AI Review Modal */}
      <GlassModal
        open={!!inspectObs}
        onClose={() => setInspectObs(null)}
        title="Field Evidence & AI Photo Review"
        subtitle="AI screening assists operators — polymer ID & weights require manual measurement."
      >
        {inspectObs && (
          <div className="space-y-4 text-sm">
            {inspectObs.before_photo_url && inspectObs.after_photo_url && <EvidenceComparison before={resolveUploadUrl(inspectObs.before_photo_url)!} after={resolveUploadUrl(inspectObs.after_photo_url)!}/>}
            <div className="grid grid-cols-2 gap-3">
                {inspectObs.before_photo_url && (
                <div className="space-y-1">
                  <span className="text-xs text-muted-silver block">Before Cleaning</span>
                  <Image
                    src={resolveUploadUrl(inspectObs.before_photo_url) || ""}
                    alt="Before cleaning field evidence"
                    width={480}
                    height={288}
                    unoptimized
                    className="w-full h-36 object-cover rounded-xl border border-white/10"
                  />
                  {inspectObs.before_photo_url.startsWith("/assets/demo/") && (
                    <span className="block text-[10px] font-mono text-champagne">
                      Demonstration evidence — not actual project field evidence
                    </span>
                  )}
                </div>
              )}
              {inspectObs.after_photo_url && (
                <div className="space-y-1">
                  <span className="text-xs text-muted-silver block">After Cleaning</span>
                  <Image
                    src={resolveUploadUrl(inspectObs.after_photo_url) || ""}
                    alt="After cleaning field evidence"
                    width={480}
                    height={288}
                    unoptimized
                    className="w-full h-36 object-cover rounded-xl border border-white/10"
                  />
                  {inspectObs.after_photo_url.startsWith("/assets/demo/") && (
                    <span className="block text-[10px] font-mono text-champagne">
                      Demonstration evidence — not actual project field evidence
                    </span>
                  )}
                </div>
              )}
            </div>

            {inspectObs.before_photo_url && (
              <div className="p-3.5 rounded-xl bg-obsidian/60 border border-white/10 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-soft-ivory">AI Screening Status</span>
                  <button
                    type="button"
                    disabled={aiRunning}
                    onClick={() => runVisionAnalysis(inspectObs)}
                    className="btn-secondary text-xs py-1.5 px-3 min-h-[34px]"
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    {aiRunning ? "Running..." : "Run Vision Inspection"}
                  </button>
                </div>

                {inspectObs.ai_analysis ? (
                  <div className="text-xs text-muted-silver space-y-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-[#19463F] font-medium">
                      <span>Model: {inspectObs.ai_model_version || "Gemini Vision"}</span>
                      <span className="font-mono text-[11px] text-[#52645E]">
                        {formatDateTime(inspectObs.ai_inference_timestamp)}
                      </span>
                    </div>
                    <div className="grid sm:grid-cols-2 gap-2">
                      {Object.entries(inspectObs.ai_analysis)
                        .filter(([, val]) => typeof val === "string" || typeof val === "number" || typeof val === "boolean")
                        .slice(0, 6)
                        .map(([key, val]) => (
                          <div key={key} className="p-2.5 rounded-lg bg-[#FAF9F6] border border-[#D9DFD7]">
                            <span className="block font-mono text-[10px] uppercase text-[#52645E]">
                              {key.replace(/_/g, " ")}
                            </span>
                            <strong className="text-[#182D29] text-xs break-words">{String(val)}</strong>
                          </div>
                        ))}
                    </div>
                    {Array.isArray((inspectObs.ai_analysis as Record<string, unknown>).detected_categories) && (
                      <div className="flex flex-wrap gap-1.5">
                        {((inspectObs.ai_analysis as Record<string, unknown>).detected_categories as string[]).map((cat) => (
                          <span key={cat} className="px-2 py-0.5 rounded-full bg-[#19463F]/10 border border-[#19463F]/20 text-[11px] font-medium text-[#19463F]">
                            {cat}
                          </span>
                        ))}
                      </div>
                    )}
                    <p className="text-[11px] text-[#52645E] italic">
                      AI estimates assist operator review and never auto-set scale-measured weight.
                    </p>
                    <details className="pt-1">
                      <summary className="cursor-pointer font-mono text-[11px] text-[#52645E] hover:text-[#182D29]">
                        View raw AI output (JSON)
                      </summary>
                      <pre className="mt-2 whitespace-pre-wrap font-mono text-[11px] bg-[#F2F1EB] border border-[#D9DFD7] p-2.5 rounded-lg overflow-x-auto">
                        {JSON.stringify(inspectObs.ai_analysis, null, 2)}
                      </pre>
                    </details>
                  </div>
                ) : (
                  <p className="text-xs text-champagne flex items-center gap-1.5">
                    <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                    {visionStatus?.available
                      ? "Ready to screen uploaded photo."
                      : "Vision model unavailable (no external API key configured). Complete manual verification below."}
                  </p>
                )}
              </div>
            )}

            <div className="space-y-3 pt-2 border-t border-white/10">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-soft-ivory">
                Operator Verification & Override
              </h3>
              <div>
                <label className="block text-xs text-muted-silver mb-1">
                  Manual Visible Item Count Estimate (items — never auto-converted to kg)
                </label>
                <input
                  type="number"
                  min={0}
                  value={reviewCount}
                  onChange={(e) => setReviewCount(e.target.value)}
                  className="glass-input w-full px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs text-muted-silver mb-1">
                  Operator Review Notes
                </label>
                <textarea
                  rows={2}
                  value={reviewNotes}
                  onChange={(e) => setReviewNotes(e.target.value)}
                  className="glass-input w-full px-3 py-2 text-sm"
                />
              </div>
              <button type="button" onClick={saveManualReview} className="btn-primary w-full text-sm">
                Save Operator Verification
              </button>
            </div>
          </div>
        )}
      </GlassModal>
    </div>
  );
}
