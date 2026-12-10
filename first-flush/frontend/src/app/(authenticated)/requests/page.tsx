"use client";

import { DataUnavailable } from "@/components/ui/DataUnavailable";
import React, { useCallback, useEffect, useMemo, useState, useRef } from "react";
import { ClipboardList, Plus, Search, UserCheck } from "lucide-react";
import toast from "react-hot-toast";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";
import { useDemo } from "@/components/demo/DemoContext";
import type { MonitoringLocation, RequestItem, UserSummary } from "@/lib/types";
import { formatDateTime, getErrorMessage } from "@/lib/utils";
import {
  GlassDropdown,
  GlassModal,
  GlassPanel,
  PageSkeleton,
} from "@/components/ui/LiquidGlass";

const ALLOWED_NEXT: Record<string, string[]> = {
  draft: ["submitted", "cancelled"],
  submitted: ["under_review", "rejected", "cancelled"],
  under_review: ["approved", "safety_hold", "rejected"],
  approved: ["assigned", "safety_hold", "cancelled"],
  assigned: ["in_progress", "safety_hold", "cancelled"],
  in_progress: ["evidence_pending", "safety_hold", "closed"],
  safety_hold: ["approved", "assigned", "cancelled"],
  evidence_pending: ["verified", "in_progress"],
  verified: ["closed"],
  closed: [],
  rejected: [],
  cancelled: [],
};

export default function RequestsPage() {
  const { user } = useAuth();
  const { demoState, scenarioVersion } = useDemo();
  const [requests, setRequests] = useState<RequestItem[]>([]);
  const [locations, setLocations] = useState<MonitoringLocation[]>([]);
  const [users, setUsers] = useState<UserSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");

  const [statusFilter, setStatusFilter] = useState("all");
  const [typeFilter, setTypeFilter] = useState("all");
  const [searchQ, setSearchQ] = useState("");

  const [createOpen, setCreateOpen] = useState(false);
  const [activeReq, setActiveReq] = useState<RequestItem | null>(null);
  const [newForm, setNewForm] = useState({
    location_id: "",
    request_type: "inspection",
    title: "",
    description: "",
    priority: "medium",
  });
  const [submitting, setSubmitting] = useState(false);
  const [view, setView] = useState<"table" | "board">("table");
  const [mutating, setMutating] = useState(false);
  const mutationLock = useRef(false);
  const [confirmTransition, setConfirmTransition] = useState<{ id:string; status:string } | null>(null);

  const loadAll = useCallback(async () => {
    const [reqList, locs, usrList] = await Promise.all([
      api.getRequests(),
      api.getLocations(true),
      api.getUsers().catch(() => [] as UserSummary[]),
    ]);
    setRequests(reqList);
    setLocations(locs);
    setUsers(usrList);
    if (locs.length) {
      setNewForm((f) => (f.location_id ? f : { ...f, location_id: locs[0].id }));
    }
  }, []);

  useEffect(() => {
    let active = true;
    Promise.all([api.getRequests(), api.getLocations(true), api.getUsers().catch(() => [] as UserSummary[])])
      .then(([reqList, locs, usrList]) => {
        if (!active) return;
        setRequests(reqList);
        setLocations(locs);
        setUsers(usrList);
        if (locs.length) {
          setNewForm((f) => (f.location_id ? f : { ...f, location_id: locs[0].id }));
        }
      })
      .catch((err: unknown) => {
        if (active) { setLoadError(getErrorMessage(err, "Failed to load requests")); toast.error(getErrorMessage(err, "Failed to load requests")); }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [scenarioVersion]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (mutationLock.current) return;
    if (!newForm.location_id || !newForm.title.trim()) {
      toast.error("Please select a location and enter a title.");
      return;
    }
    mutationLock.current = true;
    setSubmitting(true);
    try {
      await api.createRequest(newForm);
      toast.success("Request created in Draft status");
      setCreateOpen(false);
      setNewForm((f) => ({ ...f, title: "", description: "" }));
      await loadAll();
    } catch (err: unknown) {
      toast.error(getErrorMessage(err, "Failed to create request"));
    } finally {
      mutationLock.current = false;
      setSubmitting(false);
    }
  };

  const handleTransition = async (reqId: string, nextStatus: string) => {
    if (mutationLock.current) return;
    mutationLock.current = true; setMutating(true);
    try {
      const updated = await api.updateRequest(reqId, { status: nextStatus });
      toast.success(`Status updated to ${nextStatus.replace(/_/g, " ")}`);
      setActiveReq(updated);
      await loadAll();
    } catch (err: unknown) {
      toast.error(getErrorMessage(err, "Permission or transition error"));
    } finally { mutationLock.current = false; setMutating(false); setConfirmTransition(null); }
  };

  const handleAssign = async (reqId: string, userId: string) => {
    if (!userId || mutationLock.current) return;
    mutationLock.current = true; setMutating(true);
    try {
      const updated = await api.updateRequest(reqId, { assigned_to: userId });
      toast.success("Assigned user persisted");
      setActiveReq(updated);
      await loadAll();
    } catch (err: unknown) {
      toast.error(getErrorMessage(err, "Assignment failed"));
    } finally { mutationLock.current = false; setMutating(false); }
  };

  const filtered = useMemo(() => {
    const q = searchQ.trim().toLowerCase();
    return requests.filter((r) => {
      if (statusFilter !== "all" && r.status !== statusFilter) return false;
      if (typeFilter !== "all" && r.request_type !== typeFilter) return false;
      if (
        q &&
        !(r.title || "").toLowerCase().includes(q) &&
        !(r.request_number || "").toLowerCase().includes(q) &&
        !(r.description || "").toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [requests, statusFilter, typeFilter, searchQ]);

  if (loading) return <PageSkeleton />;
  if (loadError) return <DataUnavailable message={loadError}/>;

  const locMap = new Map(locations.map((l) => [l.id, l]));
  const userMap = new Map(users.map((u) => [u.id, u]));
  const canApproveOrVerify = user?.role === "admin" || user?.role === "analyst";

  return (
    <div className="p-4 md:p-6 lg:p-8 max-w-7xl mx-auto space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <p className="eyebrow mb-3">OPERATIONS / REQUESTS & TASKS</p>
          <h1 className="text-2xl md:text-3xl font-semibold tracking-tight text-soft-ivory">
            Requests & Intervention Workflow
          </h1>
          <p className="text-sm text-muted-silver mt-1">
            Role-governed lifecycle from Draft through Verification and Closure.
          </p>
        </div>
        <button type="button" onClick={() => setCreateOpen(true)} className="btn-primary text-sm">
          <Plus className="w-4 h-4" /> Create Request
        </button>
      </div>

      {/* Filters */}
      {/* 8-Stage Status Hierarchy Bar */}
      <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-2" data-testid="request-status-hierarchy">
        {[
          { key: "draft", label: "Draft", match: ["draft"] },
          { key: "submitted", label: "Submitted", match: ["submitted", "under_review"] },
          { key: "approved", label: "Approved", match: ["approved"] },
          { key: "assigned", label: "Assigned", match: ["assigned"] },
          { key: "in_progress", label: "In Progress", match: ["in_progress"] },
          { key: "safety_hold", label: "Safety Hold", match: ["safety_hold"], warn: true },
          { key: "verified", label: "Verification", match: ["evidence_pending", "verified"] },
          { key: "closed", label: "Closed", match: ["closed"] },
        ].map((stage) => {
          const count = requests.filter((r) => stage.match.includes(r.status)).length;
          const active = statusFilter === stage.key;
          return (
            <button
              key={stage.key}
              type="button"
              onClick={() => setStatusFilter(active ? "all" : stage.key)}
              aria-pressed={active}
              className={`p-2.5 rounded-xl border text-left transition-colors cursor-pointer ${
                active
                  ? "bg-[#19463F] border-[#19463F] text-[#FAF9F6]"
                  : stage.warn && count > 0
                    ? "bg-[#B64C49]/10 border-[#B64C49]/35 text-[#9A3735]"
                    : "bg-[#FDFCF9] border-[#D9DFD7] text-[#182D29] hover:bg-[#F2F1EB]"
              }`}
            >
              <span className="block font-mono text-[10px] uppercase opacity-80 truncate">
                {stage.label}
              </span>
              <strong className="font-mono text-lg font-semibold tabular-nums">{count}</strong>
            </button>
          );
        })}
      </div>

      {/* Filters */}
      <GlassPanel className="flex flex-col md:flex-row gap-3 items-stretch md:items-end justify-between">
        <div className="flex-1">
          <search>
            <label htmlFor="req-search" className="block text-xs text-muted-silver mb-1">
              Search Requests
            </label>
            <div className="relative">
              <Search className="w-4 h-4 text-muted-silver absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                id="req-search"
                type="search"
                value={searchQ}
                onChange={(e) => setSearchQ(e.target.value)}
                placeholder="Search by REQ number, title, notes..."
                className="glass-input w-full pl-9 pr-3 py-2 text-sm min-h-[42px]"
              />
            </div>
          </search>
        </div>
        <GlassDropdown
          label="Status"
          value={statusFilter}
          onChange={setStatusFilter}
          options={[
            { value: "all", label: "All Statuses" },
            { value: "draft", label: "Draft" },
            { value: "submitted", label: "Submitted" },
            { value: "under_review", label: "Under Review" },
            { value: "approved", label: "Approved" },
            { value: "assigned", label: "Assigned" },
            { value: "in_progress", label: "In Progress" },
            { value: "safety_hold", label: "Safety Hold" },
            { value: "evidence_pending", label: "Evidence Pending" },
            { value: "verified", label: "Verified" },
            { value: "closed", label: "Closed" },
            { value: "rejected", label: "Rejected" },
            { value: "cancelled", label: "Cancelled" },
          ]}
        />
        <GlassDropdown
          label="Request Type"
          value={typeFilter}
          onChange={setTypeFilter}
          options={[
            { value: "all", label: "All Types" },
            { value: "inspection", label: "Inspection" },
            { value: "preventive_cleaning", label: "Preventive Cleaning" },
            { value: "post_rainfall_inspection", label: "Post-Rainfall Inspection" },
            { value: "evidence_verification", label: "Evidence Verification" },
            { value: "material_handoff", label: "Material Handoff" },
          ]}
        />
      </GlassPanel>

      <div className="flex justify-between items-center gap-4"><span className="text-sm text-muted-silver">{filtered.length} requests in this view</span><div className="flex gap-2" role="group" aria-label="Request view"><button className="btn-secondary" aria-pressed={view==="table"} onClick={()=>setView("table")}>Table</button><button className="btn-secondary" aria-pressed={view==="board"} onClick={()=>setView("board")}>Workflow board</button></div></div>
      {view === "board" && <div className="request-board">{[
        {title:"Intake",states:["draft","submitted","under_review"]},
        {title:"In the field",states:["approved","assigned","in_progress"]},
        {title:"Safety hold",states:["safety_hold"]},
        {title:"Evidence & closure",states:["evidence_pending","verified","closed"]},
        {title:"Deferred",states:["rejected","cancelled"]}
      ].map(column=><section key={column.title}><h2>{column.title}<span>{filtered.filter(req=>column.states.includes(req.status)).length}</span></h2>{filtered.filter(req=>column.states.includes(req.status)).map(req=><button className="request-board-card" key={req.id} onClick={()=>setActiveReq(req)}><span className="font-mono text-xs text-muted-silver">{req.request_number}</span><strong>{req.title}</strong><p>{locMap.get(req.location_id)?.name || req.location_id}</p><div><span>{req.status.replace(/_/g," ")}</span><span className={req.priority === "critical" ? "text-risk-critical" : req.priority === "high" ? "text-risk-high" : "text-muted-silver"}>{req.priority}</span></div></button>)}{!filtered.some(req=>column.states.includes(req.status))&&<p className="text-sm text-muted-silver py-6">No requests in this stage.</p>}</section>)}</div>}
      {/* Requests Table */}
      <GlassPanel className={view === "board" ? "hidden" : ""}>
        <div className="table-wrapper table-sticky-container" tabIndex={0} role="region" aria-label="Operational requests table">
          <table role="table" className="responsive-ledger w-full text-sm text-left border-collapse">
            <thead>
              <tr className="border-b border-white/10 text-xs uppercase tracking-wider text-muted-silver">
                <th className="py-3 pr-4">ID</th>
                <th className="py-3 pr-4">Title & Location</th>
                <th className="py-3 pr-4">Type</th>
                <th className="py-3 pr-4">Priority</th>
                <th className="py-3 pr-4">Assignee</th>
                <th className="py-3 pr-4">Status</th>
                <th className="py-3 text-right">Manage</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((req) => {
                const loc = locMap.get(req.location_id);
                const assignee = req.assigned_to ? userMap.get(req.assigned_to) : null;
                return (
                  <tr key={req.id} className="border-b border-white/5 hover:bg-white/[0.02]">
                    <td data-label="ID" className="py-3.5 pr-4 font-mono text-xs text-sea-glass whitespace-nowrap">
                      {req.request_number}
                    </td>
                    <td data-label="Title & Location" className="py-3.5 pr-4">
                      <span className="font-medium text-soft-ivory block">{req.title}</span>
                      <span className="text-xs text-muted-silver">{loc?.name || req.location_id}</span>
                    </td>
                    <td data-label="Type" className="py-3.5 pr-4 text-xs capitalize text-muted-silver">
                      {req.request_type.replace(/_/g, " ")}
                    </td>
                    <td data-label="Priority" className="py-3.5 pr-4">
                      <span
                        className={`text-xs capitalize font-medium ${
                          req.priority === "critical"
                            ? "text-risk-critical"
                            : req.priority === "high"
                            ? "text-risk-high"
                            : "text-muted-silver"
                        }`}
                      >
                        {req.priority}
                      </span>
                    </td>
                    <td data-label="Assignee" className="py-3.5 pr-4 text-xs text-muted-silver">
                      {assignee?.full_name || "Unassigned"}
                    </td>
                    <td data-label="Status" className="py-3.5 pr-4">
                      <span
                        className={`text-xs uppercase px-2.5 py-0.5 rounded-full whitespace-nowrap ${
                          req.status === "safety_hold"
                            ? "bg-risk-critical/15 border border-risk-critical/40 text-risk-critical font-semibold"
                            : "bg-emerald-aqua/10 border border-emerald-aqua/20 text-emerald-aqua"
                        }`}
                      >
                        {req.status.replace(/_/g, " ")}
                      </span>
                    </td>
                    <td data-label="Manage" className="py-3.5 text-right">
                      <button
                        type="button"
                        onClick={() => setActiveReq(req)}
                        className="text-xs font-medium text-emerald-aqua hover:underline cursor-pointer"
                      >
                        Workflow & Audit
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {filtered.length === 0 && (
          <div className="text-center py-10 text-sm text-muted-silver">
            <ClipboardList className="w-6 h-6 mx-auto mb-2 opacity-40" />
            No requests match current filters.
          </div>
        )}
      </GlassPanel>

      {/* Create Request Modal */}
      <GlassModal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Create Operational Request"
        subtitle="Creates a persisted Draft request with audit logging."
      >
        <form onSubmit={handleCreate} className="space-y-4 text-sm">
          <div>
            <label htmlFor="new-req-loc" className="block text-xs text-muted-silver mb-1">Location *</label>
            <select
              id="new-req-loc"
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
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="new-req-type" className="block text-xs text-muted-silver mb-1">Request Type *</label>
              <select
                id="new-req-type"
                value={newForm.request_type}
                onChange={(e) => setNewForm((f) => ({ ...f, request_type: e.target.value }))}
                className="glass-input w-full px-3 py-2.5"
              >
                <option value="inspection" className="bg-deep-ocean">Inspection</option>
                <option value="preventive_cleaning" className="bg-deep-ocean">Preventive Cleaning</option>
                <option value="post_rainfall_inspection" className="bg-deep-ocean">Post-Rainfall Inspection</option>
                <option value="evidence_verification" className="bg-deep-ocean">Evidence Verification</option>
                <option value="material_handoff" className="bg-deep-ocean">Material Handoff</option>
              </select>
            </div>
            <div>
              <label htmlFor="new-req-pri" className="block text-xs text-muted-silver mb-1">Priority</label>
              <select
                id="new-req-pri"
                value={newForm.priority}
                onChange={(e) => setNewForm((f) => ({ ...f, priority: e.target.value }))}
                className="glass-input w-full px-3 py-2.5"
              >
                <option value="low" className="bg-deep-ocean">Low</option>
                <option value="medium" className="bg-deep-ocean">Medium</option>
                <option value="high" className="bg-deep-ocean">High</option>
                <option value="critical" className="bg-deep-ocean">Critical</option>
              </select>
            </div>
          </div>
          <div>
            <label htmlFor="new-req-title" className="block text-xs text-muted-silver mb-1">Request Title *</label>
            <input
              id="new-req-title"
              type="text"
              required
              value={newForm.title}
              onChange={(e) => setNewForm((f) => ({ ...f, title: e.target.value }))}
              placeholder="e.g., Clear grate debris prior to evening rain"
              className="glass-input w-full px-3.5 py-2.5"
            />
          </div>
          <div>
            <label htmlFor="new-req-desc" className="block text-xs text-muted-silver mb-1">Description</label>
            <textarea
              id="new-req-desc"
              rows={3}
              value={newForm.description}
              onChange={(e) => setNewForm((f) => ({ ...f, description: e.target.value }))}
              className="glass-input w-full px-3.5 py-2.5"
            />
          </div>
          <div className="flex justify-end gap-3 pt-2">
            <button type="button" onClick={() => setCreateOpen(false)} className="btn-secondary text-sm">
              Cancel
            </button>
            <button type="submit" disabled={submitting} className="btn-primary text-sm">
              {submitting ? "Creating..." : "Create Draft"}
            </button>
          </div>
        </form>
      </GlassModal>

      {/* Workflow & Audit Detail Modal */}
      <GlassModal
        className="detail-drawer"
        open={!!activeReq}
        onClose={() => setActiveReq(null)}
        title={activeReq?.request_number || "Request Workflow"}
        subtitle={activeReq?.title || undefined}
      >
        {activeReq && (
          <div className="space-y-5 text-sm">
            <p className="text-muted-silver">{activeReq.description || "No description provided."}</p>

            {/* Assignment */}
            <div className="p-3.5 rounded-xl bg-obsidian/60 border border-white/10 space-y-2">
              <label htmlFor="assign-select" className="text-xs font-semibold text-soft-ivory flex items-center gap-1.5">
                <UserCheck className="w-3.5 h-3.5 text-emerald-aqua" /> Assigned User
              </label>
              <select
                id="assign-select"
                disabled={mutating}
                value={activeReq.assigned_to || ""}
                onChange={(e) => handleAssign(activeReq.id, e.target.value)}
                className="glass-input w-full px-3 py-2 text-xs min-h-[40px]"
              >
                <option value="" className="bg-deep-ocean">Unassigned</option>
                {users.map((u) => (
                  <option key={u.id} value={u.id} className="bg-deep-ocean">
                    {u.full_name} ({u.role.replace(/_/g, " ")})
                  </option>
                ))}
              </select>
            </div>

            {/* Transitions */}
            <div className="space-y-2">
              <span className="text-xs font-semibold uppercase tracking-wider text-muted-silver block">
                Valid Next State Transitions (Current: {activeReq.status.replace(/_/g, " ")})
              </span>
              {Boolean(demoState?.safety_lockout_active) &&
                (activeReq.status === "safety_hold" || activeReq.request_type === "preventive_cleaning") && (
                  <p className="text-xs text-risk-critical bg-risk-critical/10 border border-risk-critical/30 rounded-lg px-3 py-2">
                    Safety lockout active: active-drain preventive cleaning execution and resuming from{" "}
                    <code>safety_hold</code> remain locked until Supervisor Safety Clearance.
                  </p>
                )}
              <div className="flex flex-wrap gap-2">
                {(ALLOWED_NEXT[activeReq.status] || []).map((next) => {
                  const needsPriv = ["approved", "rejected", "verified"].includes(next) || activeReq.status === "safety_hold";
                  const lockoutBlocked =
                    Boolean(demoState?.safety_lockout_active) &&
                    ((activeReq.status === "safety_hold" && next !== "cancelled") ||
                      (activeReq.request_type === "preventive_cleaning" &&
                        ["approved", "assigned", "in_progress", "evidence_pending", "verified", "closed"].includes(next)));
                  const blocked = (needsPriv && !canApproveOrVerify) || lockoutBlocked;
                  return (
                    <button
                      key={next}
                      type="button"
                      disabled={blocked || mutating}
                      onClick={() => ["cancelled","rejected"].includes(next) ? setConfirmTransition({id:activeReq.id,status:next}) : handleTransition(activeReq.id, next)}
                      className="btn-secondary text-xs py-2 px-3 min-h-[36px] capitalize"
                      title={
                        lockoutBlocked
                          ? "Blocked during active rainfall safety lockout — complete Supervisor Clearance first"
                          : needsPriv && !canApproveOrVerify
                            ? "Requires Admin or Analyst role"
                            : undefined
                      }
                    >
                      Move to {next.replace(/_/g, " ")}
                      {blocked && " (Locked)"}
                    </button>
                  );
                })}
                {(ALLOWED_NEXT[activeReq.status] || []).length === 0 && (
                  <span className="text-xs text-muted-silver">Terminal workflow state reached.</span>
                )}
              </div>
            </div>

            {/* Audit Trail */}
            <div className="space-y-2 pt-3 border-t border-white/10">
              <span className="text-xs font-semibold uppercase tracking-wider text-muted-silver block">
                Activity Audit Trail
              </span>
              <div className="audit-timeline space-y-2 max-h-72 overflow-y-auto">
                {(activeReq.activity_history || []).map((ev, idx) => (
                  <div key={idx} className="text-xs p-2.5 rounded-lg bg-obsidian/50 border border-white/5 flex justify-between gap-3">
                    <div>
                      <span className="font-medium text-soft-ivory capitalize">
                        {ev.action.replace(/_/g, " ")}
                      </span>
                      {ev.by && <span className="text-muted-silver"> · by {ev.by}</span>}
                    </div>
                    <span className="font-mono text-muted-silver/80 shrink-0">{formatDateTime(ev.at)}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </GlassModal>
      <GlassModal open={!!confirmTransition} onClose={()=>setConfirmTransition(null)} title="Confirm request decision" subtitle="This changes the persisted workflow and records your decision in the audit history."><p className="text-muted-silver mb-6">Mark {activeReq?.request_number} as {confirmTransition?.status}?</p><div className="flex justify-end gap-3"><button className="btn-secondary" disabled={mutating} onClick={()=>setConfirmTransition(null)}>Keep request</button><button className="btn-destructive" disabled={mutating} onClick={()=>confirmTransition && handleTransition(confirmTransition.id,confirmTransition.status)}>{mutating?"Updating…":"Confirm decision"}</button></div></GlassModal>
    </div>
  );
}
