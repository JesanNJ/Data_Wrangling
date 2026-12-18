"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  Activity,
  Bot,
  CheckCircle2,
  Clock,
  Flame,
  MapPin,
  PlusCircle,
  Search,
  Sparkles,
  ThumbsUp,
  X,
} from "lucide-react";
import { api, resolveImageUrl } from "@/lib/api";
import { useAuth } from "@/context/AuthContext";
import {
  ALL_STATUSES,
  CATEGORIES,
  PRIORITIES,
  priorityBadgeClass,
  statusBadgeClass,
  timeAgo,
} from "@/lib/badges";
import type { AnalyticsOverview, Issue } from "@/lib/types";
import { Navbar, type NavTab } from "@/components/Navbar";
import { AuthModal } from "@/components/AuthModal";
import { ReportIssueModal } from "@/components/ReportIssueModal";
import { IssueDetailModal } from "@/components/IssueDetailModal";
import { CivicMap } from "@/components/CivicMap";
import { AdminDashboard } from "@/components/AdminDashboard";
import { AnalyticsView } from "@/components/AnalyticsView";

export default function HomePage() {
  const { user, lastEventTick, toasts, dismissToast, pushToast } = useAuth();

  const [activeTab, setActiveTab] = useState<NavTab>("feed");
  const [issues, setIssues] = useState<Issue[]>([]);
  const [analytics, setAnalytics] = useState<AnalyticsOverview | null>(null);
  const [dbMode, setDbMode] = useState<string | undefined>(undefined);
  const [loading, setLoading] = useState(true);

  // Filters
  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("All");
  const [statusFilter, setStatusFilter] = useState("All");
  const [priorityFilter, setPriorityFilter] = useState("All");

  // Modals
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [reportModalOpen, setReportModalOpen] = useState(false);
  const [selectedIssueId, setSelectedIssueId] = useState<number | null>(null);

  const loadData = useCallback(async () => {
    try {
      const [issueList, ana, health] = await Promise.all([
        api.listIssues(),
        api.analyticsOverview(),
        api.health().catch(() => null),
      ]);
      setIssues(issueList);
      setAnalytics(ana);
      if (health?.db_mode) setDbMode(health.db_mode);
    } catch (err: unknown) {
      pushToast(
        "Backend Connection",
        err instanceof Error ? err.message : "Could not reach FastAPI server on port 8000",
        "warning"
      );
    } finally {
      setLoading(false);
    }
  }, [pushToast]);

  useEffect(() => {
    loadData();
  }, [loadData, lastEventTick, user?.id]);

  const filteredIssues = useMemo(() => {
    return issues.filter((iss) => {
      if (activeTab === "my-reports" && user && iss.reporter_id !== user.id) return false;
      if (categoryFilter !== "All" && iss.category !== categoryFilter) return false;
      if (statusFilter !== "All" && iss.status !== statusFilter) return false;
      if (priorityFilter !== "All" && iss.priority !== priorityFilter) return false;
      if (search.trim()) {
        const q = search.toLowerCase();
        const hay = `${iss.tracking_code} ${iss.title} ${iss.description} ${iss.address} ${iss.neighborhood || ""}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [issues, activeTab, user, categoryFilter, statusFilter, priorityFilter, search]);

  const handleUpvote = async (issueId: number, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    if (!user) {
      setAuthModalOpen(true);
      return;
    }
    try {
      const updated = await api.upvoteIssue(issueId);
      setIssues((prev) => prev.map((i) => (i.id === issueId ? updated : i)));
      pushToast("Endorsement Recorded", `Community confirmation updated for ${updated.tracking_code}.`, "success");
    } catch (err: unknown) {
      pushToast("Error", err instanceof Error ? err.message : "Could not upvote", "warning");
    }
  };

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col">
      <Navbar
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        onOpenReport={() => setReportModalOpen(true)}
        onOpenAuth={() => setAuthModalOpen(true)}
        onOpenIssueById={(id) => setSelectedIssueId(id)}
        dbMode={dbMode}
      />

      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6 space-y-6">
        {/* Hero / Command Summary Bar (shown on Feed & Citizen Portal) */}
        {(activeTab === "feed" || activeTab === "my-reports") && (
          <section className="relative overflow-hidden rounded-3xl border border-slate-800 bg-gradient-to-br from-slate-900 via-slate-900 to-blue-950/50 p-6 shadow-xl">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
              <div className="lg:col-span-7 space-y-3">
                <div className="inline-flex items-center gap-2 rounded-full border border-cyan-500/30 bg-cyan-500/10 px-3 py-1 text-xs font-semibold text-cyan-300">
                  <Sparkles className="h-3.5 w-3.5" />
                  {activeTab === "my-reports" && user
                    ? `Citizen Portal • ${user.full_name}`
                    : "AI-Powered Civic Intelligence & Live Dispatch"}
                </div>
                <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-white">
                  {activeTab === "my-reports"
                    ? "Track Your Submitted Community Reports"
                    : "Report Neighborhood Issues. Watch AI Route & Resolve Them."}
                </h1>
                <p className="text-sm text-slate-300 max-w-2xl">
                  Snap a photo, pin the street location, and let CivicPulse AI classify the hazard, detect duplicate reports nearby, assign urgency, and stream live municipal progress.
                </p>
                <div className="flex flex-wrap gap-2.5 pt-1">
                  <button
                    onClick={() => setReportModalOpen(true)}
                    className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-blue-600 to-cyan-500 px-4 py-2.5 text-xs font-bold text-white shadow-lg shadow-blue-600/25 hover:brightness-110"
                  >
                    <PlusCircle className="h-4 w-4" />
                    Report New Issue
                  </button>
                  <button
                    onClick={() => setActiveTab("map")}
                    className="inline-flex items-center gap-2 rounded-xl border border-slate-700 bg-slate-900/80 px-4 py-2.5 text-xs font-semibold text-slate-200 hover:border-cyan-500/50"
                  >
                    <MapPin className="h-4 w-4 text-cyan-400" />
                    Explore Live Issue Map
                  </button>
                </div>
              </div>

              {/* Quick Live Metrics */}
              <div className="lg:col-span-5 grid grid-cols-2 gap-3">
                <div className="rounded-2xl border border-slate-800 bg-slate-950/70 p-3.5">
                  <div className="flex items-center justify-between text-[11px] text-slate-400">
                    Open Issues <Activity className="h-3.5 w-3.5 text-cyan-400" />
                  </div>
                  <div className="mt-1 text-2xl font-bold text-white">
                    {analytics?.kpis.open_issues ?? "—"}
                  </div>
                  <div className="text-[10px] text-slate-400">Across {issues.length} total tracked</div>
                </div>
                <div className="rounded-2xl border border-slate-800 bg-slate-950/70 p-3.5">
                  <div className="flex items-center justify-between text-[11px] text-slate-400">
                    Resolved <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />
                  </div>
                  <div className="mt-1 text-2xl font-bold text-emerald-400">
                    {analytics ? `${analytics.kpis.resolution_rate}%` : "—"}
                  </div>
                  <div className="text-[10px] text-slate-400">
                    Avg {analytics?.kpis.avg_resolution_hours ?? 0}h turnaround
                  </div>
                </div>
                <div className="rounded-2xl border border-slate-800 bg-slate-950/70 p-3.5">
                  <div className="flex items-center justify-between text-[11px] text-slate-400">
                    AI Confidence <Bot className="h-3.5 w-3.5 text-violet-400" />
                  </div>
                  <div className="mt-1 text-2xl font-bold text-violet-300">
                    {analytics ? `${analytics.kpis.avg_ai_confidence}%` : "—"}
                  </div>
                  <div className="text-[10px] text-slate-400">Auto-triaged & routed</div>
                </div>
                <div className="rounded-2xl border border-slate-800 bg-slate-950/70 p-3.5">
                  <div className="flex items-center justify-between text-[11px] text-slate-400">
                    High/Critical <Flame className="h-3.5 w-3.5 text-rose-400" />
                  </div>
                  <div className="mt-1 text-2xl font-bold text-rose-400">
                    {analytics?.kpis.critical_high_open ?? "—"}
                  </div>
                  <div className="text-[10px] text-slate-400">Prioritized SLA queue</div>
                </div>
              </div>
            </div>
          </section>
        )}

        {/* Search & Filters (Feed / Map / Citizen Portal) */}
        {(activeTab === "feed" || activeTab === "map" || activeTab === "my-reports") && (
          <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-slate-800 bg-slate-900/70 p-3.5">
            <div className="relative flex-1 min-w-[220px]">
              <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-500" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search by tracking ID (e.g. CP-2026-0001), keyword, or street..."
                className="w-full rounded-xl border border-slate-700 bg-slate-950 py-2 pl-9 pr-3 text-xs text-white placeholder:text-slate-500 focus:border-cyan-500 focus:outline-none"
              />
            </div>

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
          </div>
        )}

        {/* TAB 1 & 3: Community Feed / My Reports */}
        {(activeTab === "feed" || activeTab === "my-reports") && (
          <section className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {loading ? (
              Array.from({ length: 6 }).map((_, idx) => (
                <div
                  key={idx}
                  className="h-64 animate-pulse rounded-2xl border border-slate-800 bg-slate-900/50"
                />
              ))
            ) : filteredIssues.length === 0 ? (
              <div className="col-span-full rounded-2xl border border-slate-800 bg-slate-900/50 p-12 text-center">
                <p className="text-sm font-semibold text-white">No issues found matching your view.</p>
                <p className="mt-1 text-xs text-slate-400">
                  Try clearing filters or submit a new community report.
                </p>
              </div>
            ) : (
              filteredIssues.map((issue) => {
                const imgSrc = resolveImageUrl(issue.image_url);
                return (
                  <article
                    key={issue.id}
                    onClick={() => setSelectedIssueId(issue.id)}
                    className="group cursor-pointer flex flex-col justify-between rounded-2xl border border-slate-800 bg-slate-900/75 p-4 transition hover:-translate-y-0.5 hover:border-cyan-500/50 hover:shadow-xl hover:shadow-cyan-950/30"
                  >
                    <div>
                      {imgSrc && (
                        <div className="mb-3 h-40 w-full overflow-hidden rounded-xl border border-slate-800 bg-slate-950">
                          <img
                            src={imgSrc}
                            alt={issue.title}
                            className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
                          />
                        </div>
                      )}

                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-mono text-[11px] font-bold text-cyan-400">
                          {issue.tracking_code}
                        </span>
                        <div className="flex items-center gap-1.5">
                          <span
                            className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold ${priorityBadgeClass(
                              issue.priority
                            )}`}
                          >
                            {issue.priority}
                          </span>
                          <span
                            className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold ${statusBadgeClass(
                              issue.status
                            )}`}
                          >
                            {issue.status}
                          </span>
                        </div>
                      </div>

                      <h3 className="mt-2.5 text-sm font-bold text-white line-clamp-2 group-hover:text-cyan-300 transition">
                        {issue.title}
                      </h3>
                      <p className="mt-1.5 text-xs text-slate-400 line-clamp-2">
                        {issue.description}
                      </p>

                      <div className="mt-3 flex flex-wrap items-center gap-2 text-[11px]">
                        <span className="rounded-lg bg-slate-800 px-2 py-0.5 text-slate-200 font-medium">
                          {issue.category}
                        </span>
                        <span className="text-cyan-400/90">
                          AI {Math.round(issue.ai_confidence * 100)}%
                        </span>
                      </div>
                    </div>

                    <div className="mt-4 flex items-center justify-between border-t border-slate-800/80 pt-3 text-[11px] text-slate-400">
                      <div className="min-w-0 pr-2">
                        <div className="flex items-center gap-1 truncate text-slate-300">
                          <MapPin className="h-3 w-3 shrink-0 text-cyan-400" />
                          <span className="truncate">{issue.address}</span>
                        </div>
                        <div className="mt-0.5 flex items-center gap-1 text-[10px] text-slate-500">
                          <Clock className="h-3 w-3" />
                          {timeAgo(issue.created_at)}
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={(e) => handleUpvote(issue.id, e)}
                        className={`inline-flex shrink-0 items-center gap-1.5 rounded-xl border px-2.5 py-1.5 text-xs font-semibold transition ${
                          issue.user_has_upvoted
                            ? "border-blue-500 bg-blue-600/20 text-blue-300"
                            : "border-slate-700 bg-slate-950 text-slate-300 hover:border-blue-500/50"
                        }`}
                      >
                        <ThumbsUp className="h-3.5 w-3.5" />
                        {issue.upvotes_count}
                      </button>
                    </div>
                  </article>
                );
              })
            )}
          </section>
        )}

        {/* TAB 2: Interactive City Map */}
        {activeTab === "map" && (
          <section className="space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-lg font-bold text-white">Live Community Incident Map</h2>
                <p className="text-xs text-slate-400">
                  Showing {filteredIssues.length} geo-tagged civic issues. Click any pin to inspect photos, AI triage, or upvote.
                </p>
              </div>
            </div>
            <CivicMap
              issues={filteredIssues}
              heightClass="h-[580px]"
              onSelectIssue={(iss) => setSelectedIssueId(iss.id)}
            />
          </section>
        )}

        {/* TAB 4: Admin Command Center */}
        {activeTab === "admin" && user?.role === "admin" && (
          <AdminDashboard
            issues={issues}
            onRefresh={loadData}
            onSelectIssue={(id) => setSelectedIssueId(id)}
          />
        )}

        {/* TAB 5: Analytics */}
        {activeTab === "analytics" && <AnalyticsView analytics={analytics} />}
      </main>

      {/* Real-time Toast Stack */}
      <div className="fixed bottom-4 right-4 z-50 flex w-80 flex-col gap-2">
        {toasts.map((t) => (
          <div
            key={t.id}
            className={`flex items-start justify-between gap-2 rounded-xl border p-3 shadow-2xl backdrop-blur-md ${
              t.tone === "success"
                ? "border-emerald-500/40 bg-slate-900/95 text-emerald-100"
                : t.tone === "warning"
                ? "border-amber-500/40 bg-slate-900/95 text-amber-100"
                : "border-cyan-500/40 bg-slate-900/95 text-slate-100"
            }`}
          >
            <div className="text-xs">
              <div className="font-bold">{t.title}</div>
              <div className="mt-0.5 text-[11px] opacity-85">{t.body}</div>
            </div>
            <button onClick={() => dismissToast(t.id)} className="text-slate-400 hover:text-white">
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        ))}
      </div>

      {/* Modals */}
      <AuthModal open={authModalOpen} onClose={() => setAuthModalOpen(false)} />

      <ReportIssueModal
        open={reportModalOpen}
        onClose={() => setReportModalOpen(false)}
        onCreated={() => loadData()}
        onRequireAuth={() => setAuthModalOpen(true)}
        onUpvoteDuplicate={async (id) => {
          await handleUpvote(id);
        }}
      />

      <IssueDetailModal
        issueId={selectedIssueId}
        onClose={() => setSelectedIssueId(null)}
        onUpdated={loadData}
        onRequireAuth={() => setAuthModalOpen(true)}
      />
    </div>
  );
}
