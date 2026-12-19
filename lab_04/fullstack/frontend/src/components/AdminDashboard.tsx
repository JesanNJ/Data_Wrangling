"use client";

import React, { useMemo, useState } from "react";
import {
  AlertOctagon,
  CheckCircle2,
  Eye,
  Filter,
  Search,
  ShieldCheck,
  Trash2,
} from "lucide-react";
import { api } from "@/lib/api";
import { useAuth } from "@/context/AuthContext";
import {
  ALL_STATUSES,
  CATEGORIES,
  DEPARTMENTS,
  PRIORITIES,
  priorityBadgeClass,
  statusBadgeClass,
  timeAgo,
} from "@/lib/badges";
import type { Issue } from "@/lib/types";

interface AdminDashboardProps {
  issues: Issue[];
  onRefresh: () => void;
  onSelectIssue: (issueId: number) => void;
}

export function AdminDashboard({ issues, onRefresh, onSelectIssue }: AdminDashboardProps) {
  const { pushToast } = useAuth();
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("All");
  const [priorityFilter, setPriorityFilter] = useState("All");
  const [categoryFilter, setCategoryFilter] = useState("All");
  const [busyId, setBusyId] = useState<number | null>(null);

  const filtered = useMemo(() => {
    return issues.filter((iss) => {
      if (statusFilter !== "All" && iss.status !== statusFilter) return false;
      if (priorityFilter !== "All" && iss.priority !== priorityFilter) return false;
      if (categoryFilter !== "All" && iss.category !== categoryFilter) return false;
      if (search.trim()) {
        const q = search.toLowerCase();
        const hay = `${iss.tracking_code} ${iss.title} ${iss.address} ${iss.category}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [issues, search, statusFilter, priorityFilter, categoryFilter]);

  const criticalOpen = issues.filter(
    (i) => i.priority === "Critical" && i.status !== "Resolved"
  ).length;
  const pendingTriage = issues.filter((i) => i.status === "Submitted").length;
  const activeWork = issues.filter((i) =>
    ["Triaged", "Assigned", "In Progress"].includes(i.status)
  ).length;
  const resolvedCount = issues.filter((i) => i.status === "Resolved").length;

  const quickPatch = async (
    id: number,
    patch: { status?: string; priority?: string; assigned_department?: string }
  ) => {
    setBusyId(id);
    try {
      await api.updateIssueAdmin(id, patch);
      pushToast("Updated Issue", "Changes saved and citizen notified in real time.", "success");
      onRefresh();
    } catch (err: unknown) {
      pushToast("Error", err instanceof Error ? err.message : "Update failed", "warning");
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async (issue: Issue) => {
    setBusyId(issue.id);
    try {
      await api.deleteIssueAdmin(issue.id);
      pushToast("Deleted", `Removed ${issue.tracking_code}`, "info");
      onRefresh();
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 rounded-2xl border border-violet-500/30 bg-gradient-to-r from-violet-950/60 via-slate-900 to-slate-900 p-5">
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-violet-600/25 border border-violet-500/40 text-violet-300">
            <ShieldCheck className="h-6 w-6" />
          </div>
          <div>
            <h1 className="text-lg font-bold text-white">Municipal Operations Command</h1>
            <p className="text-xs text-slate-300">
              AI-assisted triage queue, department dispatch, SLA alerts, and live status orchestration
            </p>
          </div>
        </div>
        {criticalOpen > 0 && (
          <div className="flex items-center gap-2 rounded-xl border border-rose-500/40 bg-rose-500/15 px-3.5 py-2 text-xs font-semibold text-rose-200">
            <AlertOctagon className="h-4 w-4 text-rose-400 animate-pulse" />
            {criticalOpen} Critical Issue{criticalOpen > 1 ? "s" : ""} Requiring Immediate Dispatch
          </div>
        )}
      </div>

      {/* Admin KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-4">
          <p className="text-xs text-slate-400">Pending AI Triage</p>
          <p className="mt-1 text-2xl font-bold text-cyan-300">{pendingTriage}</p>
        </div>
        <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-4">
          <p className="text-xs text-slate-400">Active Field Crews</p>
          <p className="mt-1 text-2xl font-bold text-blue-300">{activeWork}</p>
        </div>
        <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-4">
          <p className="text-xs text-slate-400">Critical Unresolved</p>
          <p className="mt-1 text-2xl font-bold text-rose-400">{criticalOpen}</p>
        </div>
        <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-4">
          <p className="text-xs text-slate-400">Resolved Total</p>
          <p className="mt-1 flex items-center gap-1.5 text-2xl font-bold text-emerald-400">
            {resolvedCount}
            <CheckCircle2 className="h-5 w-5" />
          </p>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-slate-800 bg-slate-900/70 p-3.5">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-500" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search tracking code, title, or street..."
            className="w-full rounded-xl border border-slate-700 bg-slate-950 py-2 pl-9 pr-3 text-xs text-white focus:border-violet-500 focus:outline-none"
          />
        </div>
        <div className="flex items-center gap-1.5 text-xs text-slate-400">
          <Filter className="h-3.5 w-3.5" />
        </div>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white"
        >
          <option value="All">All Statuses</option>
          {ALL_STATUSES.map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </select>
        <select
          value={priorityFilter}
          onChange={(e) => setPriorityFilter(e.target.value)}
          className="rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white"
        >
          <option value="All">All Priorities</option>
          {PRIORITIES.map((p) => (
            <option key={p} value={p}>
              {p}
            </option>
          ))}
        </select>
        <select
          value={categoryFilter}
          onChange={(e) => setCategoryFilter(e.target.value)}
          className="rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white"
        >
          <option value="All">All Categories</option>
          {CATEGORIES.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>
      </div>

      {/* Triage Table */}
      <div className="overflow-x-auto rounded-2xl border border-slate-800 bg-slate-900/70">
        <table className="w-full text-left text-xs">
          <thead className="border-b border-slate-800 bg-slate-950/80 text-[11px] uppercase tracking-wider text-slate-400">
            <tr>
              <th className="px-4 py-3">Issue & Location</th>
              <th className="px-4 py-3">AI Category</th>
              <th className="px-4 py-3">Priority</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3">Department</th>
              <th className="px-4 py-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800/80">
            {filtered.map((iss) => (
              <tr key={iss.id} className="hover:bg-slate-800/30 transition">
                <td className="px-4 py-3 max-w-xs">
                  <div className="flex items-center gap-2">
                    <span className="font-mono font-bold text-cyan-400">{iss.tracking_code}</span>
                    <span className="text-[10px] text-slate-500">{timeAgo(iss.created_at)}</span>
                  </div>
                  <div className="mt-0.5 font-semibold text-white line-clamp-1">{iss.title}</div>
                  <div className="text-[11px] text-slate-400 truncate">
                    {iss.address} • 👍 {iss.upvotes_count}
                  </div>
                </td>
                <td className="px-4 py-3">
                  <div className="font-medium text-slate-200">{iss.category}</div>
                  <div className="text-[10px] text-cyan-400">
                    {Math.round(iss.ai_confidence * 100)}% AI match
                  </div>
                </td>
                <td className="px-4 py-3">
                  <select
                    disabled={busyId === iss.id}
                    value={iss.priority}
                    onChange={(e) => quickPatch(iss.id, { priority: e.target.value })}
                    className={`rounded-lg border px-2 py-1 text-[11px] font-semibold bg-slate-950 ${priorityBadgeClass(
                      iss.priority
                    )}`}
                  >
                    {PRIORITIES.map((p) => (
                      <option key={p} value={p} className="bg-slate-950 text-white">
                        {p}
                      </option>
                    ))}
                  </select>
                </td>
                <td className="px-4 py-3">
                  <select
                    disabled={busyId === iss.id}
                    value={iss.status}
                    onChange={(e) => quickPatch(iss.id, { status: e.target.value })}
                    className={`rounded-lg border px-2 py-1 text-[11px] font-semibold bg-slate-950 ${statusBadgeClass(
                      iss.status
                    )}`}
                  >
                    {ALL_STATUSES.map((s) => (
                      <option key={s} value={s} className="bg-slate-950 text-white">
                        {s}
                      </option>
                    ))}
                  </select>
                </td>
                <td className="px-4 py-3 max-w-[200px]">
                  <select
                    disabled={busyId === iss.id}
                    value={iss.assigned_department || iss.suggested_department}
                    onChange={(e) => quickPatch(iss.id, { assigned_department: e.target.value })}
                    className="w-full rounded-lg border border-slate-700 bg-slate-950 px-2 py-1 text-[11px] text-slate-200"
                  >
                    {DEPARTMENTS.map((d) => (
                      <option key={d} value={d}>
                        {d}
                      </option>
                    ))}
                  </select>
                </td>
                <td className="px-4 py-3 text-right whitespace-nowrap">
                  <button
                    onClick={() => onSelectIssue(iss.id)}
                    title="Inspect & Comment"
                    className="mr-1.5 inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-800 px-2.5 py-1.5 text-[11px] font-semibold text-white hover:border-cyan-500/50"
                  >
                    <Eye className="h-3.5 w-3.5 text-cyan-400" />
                    Inspect
                  </button>
                  <button
                    onClick={() => handleDelete(iss)}
                    disabled={busyId === iss.id}
                    title="Delete Issue"
                    className="inline-flex items-center rounded-lg border border-rose-500/30 bg-rose-500/10 p-1.5 text-rose-300 hover:bg-rose-500/20"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </td>
              </tr>
            ))}
            {filtered.length === 0 && (
              <tr>
                <td colSpan={6} className="px-4 py-10 text-center text-slate-400">
                  No complaints match the selected filters.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
