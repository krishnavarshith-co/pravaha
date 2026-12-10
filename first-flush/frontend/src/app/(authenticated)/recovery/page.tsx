"use client";

import { PravahaBrand } from "@/components/brand/PravahaBrand";
import { DataUnavailable } from "@/components/ui/DataUnavailable";
import React, { useCallback, useEffect, useState, useRef } from "react";
import Image from "next/image";
import QRCode from "qrcode";
import {
  CheckCircle2,
  FileCheck2,
  Plus,
  QrCode,
  Recycle,
  ShieldCheck,
  Upload,
} from "lucide-react";
import toast from "react-hot-toast";
import { api, resolveUploadUrl } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";
import { useDemo } from "@/components/demo/DemoContext";
import type { MonitoringLocation, RecoveryRecord } from "@/lib/types";
import { formatDateTime, formatWeight, getErrorMessage } from "@/lib/utils";
import { GlassMetricCard, GlassModal, GlassPanel, PageSkeleton } from "@/components/ui/LiquidGlass";

export default function RecoveryPage() {
  const { user } = useAuth();
  const { isDemoSession, demoState, scenarioVersion } = useDemo();
  const [records, setRecords] = useState<RecoveryRecord[]>([]);
  const [locations, setLocations] = useState<MonitoringLocation[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [busy, setBusy] = useState(false);
  const actionLock = useRef(false);

  const [createOpen, setCreateOpen] = useState(false);
  const [selectedRec, setSelectedRec] = useState<RecoveryRecord | null>(null);
  const [qrDataUrl, setQrDataUrl] = useState<string>("");
  const [receiptRef, setReceiptRef] = useState("");
  const [transferDest, setTransferDest] = useState("");
  const [evidenceFile, setEvidenceFile] = useState<File | null>(null);

  const [newForm, setNewForm] = useState({
    location_id: "",
    measured_weight_kg: "",
    material_categories: "PET bottles, HDPE bags",
    transfer_destination: "",
    notes: "",
  });

  const load = useCallback(async () => {
    const [recs, locs] = await Promise.all([api.getRecoveryRecords(), api.getLocations(true)]);
    setRecords(recs);
    setLocations(locs);
    if (locs.length) {
      setNewForm((f) => (f.location_id ? f : { ...f, location_id: locs[0].id }));
    }
  }, []);

  useEffect(() => {
    let active = true;
    Promise.all([api.getRecoveryRecords(), api.getLocations(true)])
      .then(([recs, locs]) => {
        if (!active) return;
        setRecords(recs);
        setLocations(locs);
        if (locs.length) {
          setNewForm((f) => (f.location_id ? f : { ...f, location_id: locs[0].id }));
        }
      })
      .catch((err: unknown) => {
        if (active) { setLoadError(getErrorMessage(err, "Failed to load recovery records")); toast.error(getErrorMessage(err, "Failed to load recovery records")); }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [scenarioVersion]);

  useEffect(() => {
    if (!selectedRec) return;
    let active = true;
    const payload =
      selectedRec.qr_code_data ||
      JSON.stringify({ id: selectedRec.id, number: selectedRec.recovery_number });
    QRCode.toDataURL(payload, {
      width: 160,
      margin: 1,
      color: { dark: "#304C49", light: "#FDFCF9" },
    })
      .then((url) => {
        if (active) setQrDataUrl(url);
      })
      .catch(() => {
        if (active) setQrDataUrl("");
      });
    return () => {
      active = false;
    };
  }, [selectedRec]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    const weight = Number(newForm.measured_weight_kg);
    if (!newForm.location_id || Number.isNaN(weight) || weight <= 0) {
      toast.error("Please enter a valid positive measured weight in kg.");
      return;
    }
    if (actionLock.current) return;
    actionLock.current = true; setBusy(true);
    try {
      const created = await api.createRecovery({
        location_id: newForm.location_id,
        collection_date: new Date().toISOString(),
        material_categories: newForm.material_categories
          .split(",")
          .map((s) => s.trim())
          .filter(Boolean),
        measured_weight_kg: weight,
        transfer_destination: newForm.transfer_destination || "Pending Assignment",
        notes: newForm.notes,
      });
      toast.success(`Created ${created.recovery_number} (Pending photo verification)`);
      setCreateOpen(false);
      setNewForm((f) => ({ ...f, measured_weight_kg: "", transfer_destination: "", notes: "" }));
      await load();
    } catch (err: unknown) {
      toast.error(getErrorMessage(err, "Creation failed"));
    } finally { actionLock.current = false; setBusy(false); }
  };

  const handleUploadEvidence = async () => {
    if (!selectedRec || !evidenceFile) return;
    if (actionLock.current) return;
    actionLock.current = true; setBusy(true);
    try {
      await api.uploadRecoveryEvidence(selectedRec.id, evidenceFile);
      toast.success("Photographic evidence attached");
      setEvidenceFile(null);
      const recs = await api.getRecoveryRecords();
      setRecords(recs);
      setSelectedRec(recs.find((r) => r.id === selectedRec.id) || null);
    } catch (err: unknown) {
      toast.error(getErrorMessage(err, "Evidence upload failed"));
    } finally { actionLock.current = false; setBusy(false); }
  };

  const handleVerify = async (recId: string) => {
    if (actionLock.current) return;
    actionLock.current = true; setBusy(true);
    try {
      const updated = await api.verifyRecovery(recId);
      toast.success("Recovery record verified");
      setSelectedRec(updated);
      await load();
    } catch (err: unknown) {
      toast.error(getErrorMessage(err, "Verification failed"));
    } finally { actionLock.current = false; setBusy(false); }
  };

  const handlePartnerAccept = async (recId: string) => {
    if (!receiptRef.trim()) {
      toast.error("Enter a valid transfer receipt reference.");
      return;
    }
    if (actionLock.current) return;
    actionLock.current = true; setBusy(true);
    try {
      const updated = await api.partnerAcceptRecovery(recId, {
        transfer_destination: transferDest || selectedRec?.transfer_destination,
        receipt_reference: receiptRef.trim(),
      });
      toast.success("Partner acceptance recorded");
      setSelectedRec(updated);
      await load();
    } catch (err: unknown) {
      toast.error(getErrorMessage(err, "Partner acceptance failed"));
    } finally { actionLock.current = false; setBusy(false); }
  };

  if (loading) return <PageSkeleton />;
  if (loadError) return <DataUnavailable message={loadError}/>;

  const locMap = new Map(locations.map((l) => [l.id, l]));
  const canVerify = user?.role === "admin" || user?.role === "analyst";

  return (
    <div className="p-4 md:p-6 lg:p-8 max-w-7xl mx-auto space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <p className="eyebrow mb-3">TRACEABILITY / VERIFIED RECOVERY</p>
          <h1 className="text-2xl md:text-3xl font-semibold tracking-tight text-soft-ivory">
            Evidence-Verified Plastic Recovery Ledger
          </h1>
          <p className="text-sm text-muted-silver mt-1">
            Strictly separates predicted risk, completed cleanup, measured kilograms, and partner acceptance receipts.
          </p>
        </div>
        <button type="button" onClick={() => setCreateOpen(true)} className="btn-primary text-sm">
          <Plus className="w-4 h-4" /> Log Recovery Batch
        </button>
      </div>

      {/* Recovery Summary Metrics & 3-Stage Custody Pipeline */}
      {(() => {
        const totalCollectedKg = records.reduce((sum, r) => sum + (r.measured_weight_kg || 0), 0);
        const verifiedRecords = records.filter((r) => r.verification_status === "verified" && r.weight_is_verified);
        const verifiedKg = verifiedRecords.reduce((sum, r) => sum + (r.measured_weight_kg || 0), 0);
        const partnerRecords = records.filter((r) => r.partner_accepted);
        const partnerKg = partnerRecords.reduce((sum, r) => sum + (r.measured_weight_kg || 0), 0);
        return (
          <>
            <GlassPanel className="py-3 px-4 flex flex-wrap items-center justify-between gap-3 text-xs bg-[#F2F1EB]/70" data-testid="recovery-custody-pipeline">
              <div className="flex flex-wrap items-center gap-2 font-mono">
                <span className="px-2.5 py-1 rounded-md bg-[#FDFCF9] border border-[#D9DFD7] text-[#182D29]">
                  1. Collected: <strong>{records.length}</strong> batch ({formatWeight(totalCollectedKg)})
                </span>
                <span className="text-[#52645E]">→</span>
                <span className="px-2.5 py-1 rounded-md bg-[#FDFCF9] border border-[#B8CBC3] text-[#19463F]">
                  2. Verified: <strong>{verifiedRecords.length}</strong> batch ({formatWeight(verifiedKg)})
                </span>
                <span className="text-[#52645E]">→</span>
                <span className="px-2.5 py-1 rounded-md bg-[#FDFCF9] border border-[#19463F]/30 text-[#19463F]">
                  3. Partner Accepted: <strong>{partnerRecords.length}</strong> batch ({formatWeight(partnerKg)})
                </span>
              </div>
              <span className="text-[#52645E]">
                Unverified kilograms are strictly isolated from verified totals
              </span>
            </GlassPanel>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <GlassMetricCard
                title={isDemoSession ? "Sample Collected Weight" : "Measured Collected Weight"}
                value={formatWeight(totalCollectedKg)}
                subtitle={`${records.length} logged batch(es) · Pending proof stays unverified`}
                provenance={isDemoSession ? "simulated" : "observed"}
              />
              <GlassMetricCard
                title={isDemoSession ? "Sample Verified Recovery" : "Verified Recovery"}
                value={formatWeight(verifiedKg)}
                subtitle={
                  isDemoSession
                    ? "Simulated recovery — not counted as real environmental impact"
                    : "Requires photo proof + positive weight + Analyst approval"
                }
                provenance={isDemoSession ? "simulated" : "persisted"}
              />
              <GlassMetricCard
                title="Partner Handoff Accepted"
                value={`${partnerRecords.length} / ${records.length}`}
                subtitle="Requires verified batch + partner receipt reference"
                provenance={isDemoSession ? "simulated" : "persisted"}
              />
            </div>
          </>
        );
      })()}

      {/* Records List */}
      <GlassPanel>
        <div className="table-wrapper" tabIndex={0} role="region" aria-label="Plastic recovery ledger table">
          <table role="table" className="responsive-ledger w-full text-sm text-left border-collapse">
            <thead>
              <tr className="border-b border-white/10 text-xs uppercase tracking-wider text-muted-silver">
                <th className="py-3 pr-4">Recovery ID</th>
                <th className="py-3 pr-4">Location & Date</th>
                <th className="py-3 pr-4">Measured Weight</th>
                <th className="py-3 pr-4">Evidence Verification</th>
                <th className="py-3 pr-4">Partner Acceptance</th>
                <th className="py-3 text-right">Inspect / Verify</th>
              </tr>
            </thead>
            <tbody>
              {records.map((rec) => {
                const loc = locMap.get(rec.location_id);
                return (
                  <tr key={rec.id} className="border-b border-white/5 hover:bg-white/[0.02]">
                    <td data-label="Recovery ID" className="py-3.5 pr-4 font-mono text-xs text-sea-glass whitespace-nowrap">
                      {rec.recovery_number}
                    </td>
                    <td data-label="Location & Date" className="py-3.5 pr-4">
                      <span className="font-medium text-soft-ivory block">{loc?.name || rec.location_id}</span>
                      <span className="text-xs text-muted-silver font-mono">{formatDateTime(rec.collection_date)}</span>
                    </td>
                    <td data-label="Measured Weight" className="py-3.5 pr-4 font-mono tabular-nums text-soft-ivory">
                      {formatWeight(rec.measured_weight_kg)}
                      {rec.weight_is_verified && (
                        <span className="block text-[10px] text-emerald-aqua">Verified Scale Record</span>
                      )}
                    </td>
                    <td data-label="Evidence Verification" className="py-3.5 pr-4">
                      <span
                        className={`text-xs uppercase px-2.5 py-0.5 rounded-full ${
                          rec.verification_status === "verified"
                            ? "bg-emerald-aqua/15 text-emerald-aqua"
                            : "bg-champagne/15 text-champagne"
                        }`}
                      >
                        {rec.verification_status} ({rec.photo_evidence_urls?.length || 0} photos)
                      </span>
                    </td>
                    <td data-label="Partner Acceptance" className="py-3.5 pr-4 text-xs">
                      {rec.partner_accepted ? (
                        <span className="text-emerald-aqua flex items-center gap-1">
                          <CheckCircle2 className="w-3.5 h-3.5" /> {rec.receipt_reference}
                        </span>
                      ) : (
                        <span className="text-muted-silver">Pending Handoff</span>
                      )}
                    </td>
                    <td data-label="Inspect / Verify" className="py-3.5 text-right">
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedRec(rec);
                          setTransferDest(rec.transfer_destination || "");
                          setReceiptRef(rec.receipt_reference || "");
                        }}
                        className="text-xs font-medium text-emerald-aqua hover:underline cursor-pointer"
                      >
                        Open Record & QR
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        {records.length === 0 && (
          <div className="text-center py-10 text-sm text-muted-silver">
            <Recycle className="w-6 h-6 mx-auto mb-2 opacity-40" />
            No recovery batches logged yet.
          </div>
        )}
      </GlassPanel>

      {/* Create Recovery Modal */}
      <GlassModal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Log Measured Plastic Recovery"
        subtitle="Record remains Unverified until photographic evidence is attached and approved."
      >
        <form onSubmit={handleCreate} className="space-y-4 text-sm">
          <div>
            <label htmlFor="rec-loc" className="block text-xs text-muted-silver mb-1">Monitoring Station *</label>
            <select
              id="rec-loc"
              value={newForm.location_id}
              onChange={(e) => setNewForm((f) => ({ ...f, location_id: e.target.value }))}
              className="glass-input w-full px-3 py-2.5"
            >
              {locations.map((l) => (
                <option key={l.id} value={l.id} className="bg-deep-ocean">
                  {l.location_id} — {l.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="rec-weight" className="block text-xs text-muted-silver mb-1">Actual Measured Weight (kg) *</label>
            <input
              id="rec-weight"
              type="number"
              step="0.01"
              min="0.01"
              required
              value={newForm.measured_weight_kg}
              onChange={(e) => setNewForm((f) => ({ ...f, measured_weight_kg: e.target.value }))}
              placeholder="e.g., 12.40"
              className="glass-input w-full px-3.5 py-2.5"
            />
          </div>
          <div>
            <label htmlFor="rec-cats" className="block text-xs text-muted-silver mb-1">Material Categories (comma separated)</label>
            <input
              id="rec-cats"
              type="text"
              value={newForm.material_categories}
              onChange={(e) => setNewForm((f) => ({ ...f, material_categories: e.target.value }))}
              className="glass-input w-full px-3.5 py-2.5"
            />
          </div>
          <div>
            <label htmlFor="rec-dest" className="block text-xs text-muted-silver mb-1">Intended Transfer Destination</label>
            <input
              id="rec-dest"
              type="text"
              value={newForm.transfer_destination}
              onChange={(e) => setNewForm((f) => ({ ...f, transfer_destination: e.target.value }))}
              placeholder="e.g., Municipal Material Recovery Facility (MRF)"
              className="glass-input w-full px-3.5 py-2.5"
            />
          </div>
          <div className="flex justify-end gap-3 pt-2">
            <button type="button" onClick={() => setCreateOpen(false)} className="btn-secondary text-sm">Cancel</button>
            <button type="submit" disabled={busy} className="btn-primary text-sm">Save Recovery Batch</button>
          </div>
        </form>
      </GlassModal>

      {/* Inspect / Verify / QR Modal */}
      <GlassModal
        open={!!selectedRec}
        onClose={() => setSelectedRec(null)}
        title={selectedRec?.recovery_number || "Recovery Verification"}
        subtitle={`Measured Weight: ${formatWeight(selectedRec?.measured_weight_kg)}`}
      >
        {selectedRec && (
          <div className="recovery-passport space-y-5 text-sm">
            <div className="passport-heading"><PravahaBrand/><span className="eyebrow">Recovery passport</span></div>
            <dl className="passport-facts">
              <div><dt>Collection location</dt><dd>{locations.find(l=>l.id===selectedRec.location_id)?.name || selectedRec.location_id}</dd></div>
              <div><dt>Collection timestamp</dt><dd>{formatDateTime(selectedRec.collection_date)}</dd></div>
              <div><dt>Measured plastic weight</dt><dd className="font-mono text-xl text-champagne">{formatWeight(selectedRec.measured_weight_kg)}</dd></div>
              <div><dt>Linked intervention</dt><dd>{selectedRec.request_id || "Not linked"}</dd></div>
              <div><dt>Recovery partner / destination</dt><dd>{selectedRec.transfer_destination || "Not recorded"}</dd></div>
              <div><dt>Handoff receipt</dt><dd>{selectedRec.receipt_reference || "Awaiting evidence"}</dd></div>
            </dl>
            <p className="text-xs text-muted-silver">
              This structured QR encodes local signed recovery passport metadata (`{selectedRec.recovery_number}`) for workflow inspection — it does not connect to an external public verification registry.
            </p>
            <div className="flex flex-col sm:flex-row gap-4 items-center p-4 rounded-xl bg-obsidian/60 border border-white/10">
              {qrDataUrl && (
                <Image
                  src={qrDataUrl}
                  alt={`QR Code for ${selectedRec.recovery_number}`}
                  width={112}
                  height={112}
                  unoptimized
                  className="w-28 h-28 rounded-lg border border-emerald-aqua/30 shrink-0"
                />
              )}
              <div className="space-y-1.5 text-xs">
                <p className="font-semibold text-soft-ivory flex items-center gap-1.5">
                  <QrCode className="w-4 h-4 text-emerald-aqua" /> Traceability Payload
                </p>
                <p className="text-muted-silver">Categories: {(selectedRec.material_categories || []).join(", ")}</p>
                <p className="text-muted-silver">Verification: <strong className="text-soft-ivory uppercase">{selectedRec.verification_status}</strong></p>
                <p className="text-muted-silver">Partner Accepted: <strong className="text-soft-ivory">{selectedRec.partner_accepted ? `Yes (${selectedRec.receipt_reference})` : "No"}</strong></p>
              </div>
            </div>

            {/* Evidence Upload */}
            <div className="space-y-2">
              <span className="text-xs font-semibold uppercase tracking-wider text-muted-silver block">
                1. Photographic Evidence ({selectedRec.photo_evidence_urls?.length || 0} attached)
              </span>
              {selectedRec.photo_evidence_urls?.length > 0 && (
                <div className="grid grid-cols-3 gap-2">
                  {selectedRec.photo_evidence_urls.map((url, idx) => (
                    <Image
                      key={idx}
                      src={resolveUploadUrl(url) || ""}
                      alt={`Recovery evidence ${idx + 1}`}
                      width={320}
                      height={192}
                      unoptimized
                      className="h-24 w-full object-cover rounded-lg border border-white/10"
                    />
                  ))}
                </div>
              )}
              <div className="flex flex-wrap gap-2 items-center">
                <label className="flex-1 flex items-center gap-2 px-3 py-2 rounded-xl bg-obsidian/60 border border-dashed border-white/20 text-xs cursor-pointer">
                  <Upload className="w-4 h-4 text-emerald-aqua" />
                  <span className="truncate">{evidenceFile ? evidenceFile.name : "Select scale/material photo…"}</span>
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    className="sr-only"
                    onChange={(e) => setEvidenceFile(e.target.files?.[0] || null)}
                  />
                </label>
                <button
                  type="button"
                  disabled={busy || !evidenceFile}
                  onClick={handleUploadEvidence}
                  className="btn-secondary text-xs py-2 px-3 min-h-[38px]"
                >
                  Upload Photo
                </button>
                {isDemoSession && (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={async () => {
                      if (actionLock.current) return;
                      actionLock.current = true;
                      setBusy(true);
                      try {
                        const res = await fetch("/assets/demo/scale-ticket-sample.png");
                        const blob = await res.blob();
                        const sampleFile = new File([blob], "demo-scale-ticket.png", { type: "image/png" });
                        await api.uploadRecoveryEvidence(selectedRec.id, sampleFile);
                        toast.success("Sample demonstration scale ticket attached");
                        const recs = await api.getRecoveryRecords();
                        setRecords(recs);
                        setSelectedRec(recs.find((r) => r.id === selectedRec.id) || null);
                      } catch (err: unknown) {
                        toast.error(getErrorMessage(err, "Unable to attach sample scale ticket"));
                      } finally {
                        actionLock.current = false;
                        setBusy(false);
                      }
                    }}
                    className="btn-secondary text-xs py-2 px-3 min-h-[38px]"
                    data-testid="attach-demo-scale-photo-btn"
                  >
                    Attach Sample Scale Photo
                  </button>
                )}
              </div>
              {isDemoSession && selectedRec.photo_evidence_urls?.length > 0 && (
                <p className="text-[11px] font-mono text-champagne">
                  Demonstration evidence — not actual project field evidence
                </p>
              )}
            </div>

            {/* Step 2: Verify */}
            {selectedRec.verification_status !== "verified" && (
              <div className="p-3.5 rounded-xl bg-obsidian/55 border border-white/10 space-y-2">
                <span className="text-xs font-semibold text-soft-ivory flex items-center gap-1.5">
                  <ShieldCheck className="w-4 h-4 text-emerald-aqua" /> 2. Evidence Verification Gate
                </span>
                <p className="text-xs text-muted-silver">
                  Requires at least one uploaded photo and a positive measured weight. Restricted to Admin / Analyst roles.
                </p>
                <button
                  type="button"
                  disabled={busy || !canVerify}
                  onClick={() => handleVerify(selectedRec.id)}
                  className="btn-primary text-xs py-2 px-4 min-h-[38px]"
                >
                  {canVerify ? "Verify Record" : "Admin/Analyst Role Required"}
                </button>
              </div>
            )}

            {/* Step 3: Partner Acceptance */}
            {selectedRec.verification_status === "verified" && !selectedRec.partner_accepted && (
              <div className="p-3.5 rounded-xl bg-obsidian/55 border border-white/10 space-y-3">
                <span className="text-xs font-semibold text-soft-ivory flex items-center gap-1.5">
                  <FileCheck2 className="w-4 h-4 text-champagne" /> 3. Recovery Partner Acceptance
                </span>
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="text"
                    value={transferDest}
                    onChange={(e) => setTransferDest(e.target.value)}
                    aria-label="Transfer destination"
                    placeholder="Transfer destination"
                    className="glass-input px-3 py-2 text-xs min-h-[38px]"
                  />
                  <input
                    type="text"
                    value={receiptRef}
                    onChange={(e) => setReceiptRef(e.target.value)}
                    aria-label="Handoff receipt reference"
                    placeholder="Receipt reference (e.g. MRF-2026-01)"
                    className="glass-input px-3 py-2 text-xs min-h-[38px]"
                  />
                </div>
                <button
                  type="button"
                  disabled={busy || !canVerify}
                  onClick={() => handlePartnerAccept(selectedRec.id)}
                  className="btn-primary text-xs py-2 px-4 min-h-[38px]"
                >
                  Confirm Partner Acceptance
                </button>
              </div>
            )}

            {/* Audit History */}
            {isDemoSession && demoState?.audit_logs && (
              <div className="pt-3 border-t border-white/10 space-y-2">
                <span className="text-xs font-semibold uppercase tracking-wider text-muted-silver block">
                  Batch & Session Audit Trail
                </span>
                <div className="space-y-1.5 max-h-36 overflow-y-auto text-[11px]">
                  {demoState.audit_logs
                    .filter(
                      (a) =>
                        a.entity_id === selectedRec.id ||
                        a.action.includes("recovery") ||
                        a.entity_type === "recovery"
                    )
                    .slice(0, 6)
                    .map((a) => (
                      <div
                        key={a.id}
                        className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg bg-obsidian/45 border border-white/5"
                      >
                        <span className="font-mono text-soft-ivory">{a.action.replace(/_/g, " ")}</span>
                        <span className="font-mono text-muted-silver">{formatDateTime(a.timestamp)}</span>
                      </div>
                    ))}
                </div>
              </div>
            )}
          </div>
        )}
      </GlassModal>
    </div>
  );
}
