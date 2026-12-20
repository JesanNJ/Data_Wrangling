"use client";

import React, { useEffect, useState } from "react";
import {
  Bot,
  Building2,
  CheckCircle2,
  Clock,
  MapPin,
  MessageSquare,
  Send,
  ShieldCheck,
  ThumbsUp,
  X,
} from "lucide-react";
import { api, resolveImageUrl } from "@/lib/api";
import { useAuth } from "@/context/AuthContext";
import {
  ALL_STATUSES,
  DEPARTMENTS,
  PRIORITIES,
  priorityBadgeClass,
  STATUS_STEPS,
  statusBadgeClass,
  timeAgo,
} from "@/lib/badges";
import type { IssueDetail } from "@/lib/types";

interface IssueDetailModalProps {
  issueId: number | null;
  onClose: () => void;
  onUpdated: () => void;
  onRequireAuth: () => void;
}

export function IssueDetailModal({
  issueId,
  onClose,
  onUpdated,
  onRequireAuth,
}: IssueDetailModalProps) {
  const { user, pushToast } = useAuth();
  const [issue, setIssue] = useState<IssueDetail | null>(null);
  const [loading, setLoading] = useState(false);
  const [commentText, setCommentText] = useState("");
  const [postingComment, setPostingComment] = useState(false);

  // Admin inline form states
  const [adminStatus, setAdminStatus] = useState("");
  const [adminPriority, setAdminPriority] = useState("");
  const [adminDept, setAdminDept] = useState("");
  const [adminNotes, setAdminNotes] = useState("");
  const [savingAdmin, setSavingAdmin] = useState(false);

  useEffect(() => {
    if (!issueId) {
      setIssue(null);
      return;
    }
    let active = true;
    const load = async () => {
      setLoading(true);
      try {
        const data = await api.getIssue(issueId);
        if (!active) return;
        setIssue(data);
        setAdminStatus(data.status);
        setAdminPriority(data.priority);
        setAdminDept(data.assigned_department || data.suggested_department);
        setAdminNotes(data.admin_notes || "");
      } catch (err: unknown) {
        pushToast("Error", err instanceof Error ? err.message : "Could not load issue", "warning");
      } finally {
        if (active) setLoading(false);
      }
    };
    load();
    return () => {
      active = false;
    };
  }, [issueId, pushToast]);

  if (!issueId) return null;

  const handleUpvote = async () => {
    if (!user) {
      onRequireAuth();
      return;
    }
    if (!issue) return;
    const updated = await api.upvoteIssue(issue.id);
    setIssue({
      ...issue,
      upvotes_count: updated.upvotes_count,
      user_has_upvoted: updated.user_has_upvoted,
      priority: updated.priority,
      priority_score: updated.priority_score,
    });
    onUpdated();
  };

  const handleAddComment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      onRequireAuth();
      return;
    }
    if (!issue || !commentText.trim()) return;
    setPostingComment(true);
    try {
      await api.addComment(issue.id, commentText.trim());
      setCommentText("");
      const refreshed = await api.getIssue(issue.id);
      setIssue(refreshed);
      onUpdated();
    } finally {
      setPostingComment(false);
    }
  };

  const handleAdminSave = async () => {
    if (!issue) return;
    setSavingAdmin(true);
    try {
      const updated = await api.updateIssueAdmin(issue.id, {
        status: adminStatus,
        priority: adminPriority,
        assigned_department: adminDept,
        admin_notes: adminNotes,
      });
      setIssue(updated);
      pushToast("Issue Updated", `${updated.tracking_code} saved as ${updated.status}.`, "success");
      onUpdated();
    } catch (err: unknown) {
      pushToast("Update Failed", err instanceof Error ? err.message : "Error saving changes", "warning");
    } finally {
      setSavingAdmin(false);
    }
  };

  const activeStepIdx = issue ? STATUS_STEPS.indexOf(issue.status) : -1;
  const imgSrc = resolveImageUrl(issue?.image_url);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/85 p-3 sm:p-5 backdrop-blur-sm overflow-y-auto">
      <div className="my-auto w-full max-w-4xl rounded-2xl border border-slate-800 bg-slate-900 shadow-2xl overflow-hidden">
        {/* Top Bar */}
        <div className="flex items-center justify-between border-b border-slate-800 bg-slate-950/70 px-6 py-4">
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-lg bg-cyan-500/15 border border-cyan-500/30 px-2.5 py-1 font-mono text-xs font-bold text-cyan-300">
              {issue?.tracking_code || "Loading..."}
            </span>
            {issue && (
              <>
                <span className={`rounded-lg border px-2.5 py-1 text-xs font-semibold ${statusBadgeClass(issue.status)}`}>
                  {issue.status}
                </span>
                <span className={`rounded-lg border px-2.5 py-1 text-xs font-semibold ${priorityBadgeClass(issue.priority)}`}>
                  {issue.priority} ({issue.priority_score}/100)
                </span>
              </>
            )}
          </div>
          <button
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {loading || !issue ? (
          <div className="p-12 text-center text-sm text-slate-400">Loading complaint intelligence...</div>
        ) : (
          <div className="max-h-[82vh] overflow-y-auto p-6 space-y-6">
            {/* Header & Photo */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
              <div className="lg:col-span-7 space-y-3">
                <h2 className="text-xl font-bold text-white leading-snug">{issue.title}</h2>
                <p className="text-sm leading-relaxed text-slate-300">{issue.description}</p>

                <div className="flex flex-wrap items-center gap-4 text-xs text-slate-400 pt-1">
                  <span className="flex items-center gap-1.5">
                    <MapPin className="h-3.5 w-3.5 text-cyan-400" />
                    {issue.address}
                    {issue.neighborhood ? ` (${issue.neighborhood})` : ""}
                  </span>
                  <span className="flex items-center gap-1.5">
                    <Building2 className="h-3.5 w-3.5 text-blue-400" />
                    {issue.assigned_department || issue.suggested_department}
                  </span>
                  <span className="flex items-center gap-1.5">
                    <Clock className="h-3.5 w-3.5 text-slate-400" />
                    Reported {timeAgo(issue.created_at)} by {issue.reporter_name}
                  </span>
                </div>

                {/* Upvote CTA */}
                <div className="flex flex-wrap items-center gap-3 pt-2">
                  <button
                    onClick={handleUpvote}
                    className={`inline-flex items-center gap-2 rounded-xl border px-4 py-2 text-xs font-semibold transition ${
                      issue.user_has_upvoted
                        ? "border-blue-500 bg-blue-600/20 text-blue-200"
                        : "border-slate-700 bg-slate-800 text-slate-200 hover:border-blue-500/50"
                    }`}
                  >
                    <ThumbsUp className="h-4 w-4" />
                    {issue.user_has_upvoted ? "Confirmed by You" : "Confirm / Upvote"} ({issue.upvotes_count})
                  </button>
                  {issue.duplicate_reports_count > 0 && (
                    <span className="rounded-xl border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-xs text-amber-300">
                      +{issue.duplicate_reports_count} merged duplicate report(s)
                    </span>
                  )}
                </div>
              </div>

              {/* Photo / AI Card */}
              <div className="lg:col-span-5 space-y-3">
                {imgSrc && (
                  <div className="overflow-hidden rounded-xl border border-slate-800 bg-slate-950">
                    <img src={imgSrc} alt={issue.title} className="h-48 w-full object-cover" />
                    {issue.image_analysis && (
                      <div className="flex items-center justify-between border-t border-slate-800 px-3 py-1.5 text-[10px] text-slate-400">
                        <span>Resolution: {issue.image_analysis.resolution}</span>
                        <span>Tone: {issue.image_analysis.dominant_tone}</span>
                        <span>
                          Light: {issue.image_analysis.is_low_light ? "Low-Light" : "Daylight"}
                        </span>
                      </div>
                    )}
                  </div>
                )}

                <div className="rounded-xl border border-cyan-500/20 bg-slate-950 p-3.5">
                  <div className="flex items-center justify-between text-xs font-semibold text-cyan-300">
                    <span className="flex items-center gap-1.5">
                      <Bot className="h-4 w-4" /> AI Classification
                    </span>
                    <span>{Math.round(issue.ai_confidence * 100)}% confidence</span>
                  </div>
                  <p className="mt-1.5 text-xs font-semibold text-white">{issue.category}</p>
                  {issue.ai_reasoning && (
                    <p className="mt-1 text-[11px] leading-relaxed text-slate-400">
                      {issue.ai_reasoning}
                    </p>
                  )}
                  {issue.ai_tags.length > 0 && (
                    <div className="mt-2 flex flex-wrap gap-1">
                      {issue.ai_tags.map((t) => (
                        <span key={t} className="rounded bg-slate-800 px-2 py-0.5 text-[10px] text-slate-300">
                          #{t}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* Progress Stepper */}
            <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-4">
              <h3 className="mb-3 text-xs font-semibold uppercase tracking-wider text-slate-400">
                Resolution Lifecycle
              </h3>
              <div className="grid grid-cols-5 gap-2">
                {STATUS_STEPS.map((step, idx) => {
                  const completed = activeStepIdx >= idx;
                  return (
                    <div key={step} className="flex flex-col items-center text-center">
                      <div
                        className={`flex h-7 w-7 items-center justify-center rounded-full border text-xs font-bold ${
                          completed
                            ? "border-emerald-400 bg-emerald-500/20 text-emerald-300"
                            : "border-slate-700 bg-slate-900 text-slate-500"
                        }`}
                      >
                        {completed ? <CheckCircle2 className="h-4 w-4" /> : idx + 1}
                      </div>
                      <span
                        className={`mt-1.5 text-[11px] font-medium ${
                          completed ? "text-white" : "text-slate-500"
                        }`}
                      >
                        {step}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Admin Action Bar */}
            {user?.role === "admin" && (
              <div className="rounded-xl border border-violet-500/30 bg-violet-500/5 p-4 space-y-3">
                <div className="flex items-center gap-2 text-xs font-bold text-violet-300">
                  <ShieldCheck className="h-4 w-4" />
                  Administrator Triage & Dispatch Controls
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="mb-1 block text-[11px] text-slate-400">Status</label>
                    <select
                      value={adminStatus}
                      onChange={(e) => setAdminStatus(e.target.value)}
                      className="w-full rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-2 text-xs text-white"
                    >
                      {ALL_STATUSES.map((s) => (
                        <option key={s} value={s}>
                          {s}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] text-slate-400">Priority</label>
                    <select
                      value={adminPriority}
                      onChange={(e) => setAdminPriority(e.target.value)}
                      className="w-full rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-2 text-xs text-white"
                    >
                      {PRIORITIES.map((p) => (
                        <option key={p} value={p}>
                          {p}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] text-slate-400">Assigned Department</label>
                    <select
                      value={adminDept}
                      onChange={(e) => setAdminDept(e.target.value)}
                      className="w-full rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-2 text-xs text-white"
                    >
                      {DEPARTMENTS.map((d) => (
                        <option key={d} value={d}>
                          {d}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
                <div className="flex flex-col sm:flex-row gap-2">
                  <input
                    type="text"
                    value={adminNotes}
                    onChange={(e) => setAdminNotes(e.target.value)}
                    placeholder="Official dispatch note or resolution summary..."
                    className="flex-1 rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white"
                  />
                  <button
                    onClick={handleAdminSave}
                    disabled={savingAdmin}
                    className="rounded-lg bg-violet-600 px-4 py-2 text-xs font-semibold text-white hover:bg-violet-500 disabled:opacity-50"
                  >
                    {savingAdmin ? "Saving..." : "Apply Update"}
                  </button>
                </div>
              </div>
            )}

            {/* Timeline & Comments Split */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
              {/* Audit Timeline */}
              <div className="rounded-xl border border-slate-800 bg-slate-950/60 p-4">
                <h3 className="mb-3 text-xs font-semibold uppercase tracking-wider text-slate-400">
                  Activity & Audit Timeline
                </h3>
                <div className="space-y-3 max-h-64 overflow-y-auto pr-1">
                  {issue.timeline.map((ev) => (
                    <div key={ev.id} className="relative pl-4 border-l border-slate-800">
                      <span className="absolute -left-[5px] top-1.5 h-2 w-2 rounded-full bg-cyan-400" />
                      <div className="flex items-center justify-between text-[11px]">
                        <span className="font-semibold text-white">
                          {ev.actor_name}{" "}
                          <span className="text-[10px] font-normal text-cyan-400">
                            ({ev.actor_role})
                          </span>
                        </span>
                        <span className="text-slate-500">{timeAgo(ev.created_at)}</span>
                      </div>
                      {ev.new_value && (
                        <div className="mt-0.5 text-[11px] text-emerald-300">
                          {ev.old_value ? `${ev.old_value} → ` : ""}
                          {ev.new_value}
                        </div>
                      )}
                      {ev.note && <p className="mt-0.5 text-[11px] text-slate-400">{ev.note}</p>}
                    </div>
                  ))}
                </div>
              </div>

              {/* Comments Thread */}
              <div className="rounded-xl border border-slate-800 bg-slate-950/60 p-4 flex flex-col">
                <h3 className="mb-3 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-slate-400">
                  <MessageSquare className="h-3.5 w-3.5" />
                  Community & Official Updates ({issue.comments.length})
                </h3>
                <div className="flex-1 space-y-2.5 max-h-52 overflow-y-auto pr-1">
                  {issue.comments.length === 0 ? (
                    <p className="py-6 text-center text-xs text-slate-500">
                      No comments yet. Share an update or ask a question.
                    </p>
                  ) : (
                    issue.comments.map((c) => (
                      <div
                        key={c.id}
                        className={`rounded-xl border p-2.5 ${
                          c.is_official
                            ? "border-violet-500/30 bg-violet-500/10"
                            : "border-slate-800 bg-slate-900"
                        }`}
                      >
                        <div className="flex items-center justify-between text-[11px]">
                          <span className="font-semibold text-white">
                            {c.author_name}
                            {c.is_official && (
                              <span className="ml-1.5 rounded bg-violet-500/30 px-1.5 py-0.5 text-[9px] font-bold text-violet-200">
                                OFFICIAL
                              </span>
                            )}
                          </span>
                          <span className="text-slate-500">{timeAgo(c.created_at)}</span>
                        </div>
                        <p className="mt-1 text-xs text-slate-200">{c.content}</p>
                      </div>
                    ))
                  )}
                </div>

                <form onSubmit={handleAddComment} className="mt-3 flex gap-2">
                  <input
                    type="text"
                    value={commentText}
                    onChange={(e) => setCommentText(e.target.value)}
                    placeholder={user ? "Write a status note or comment..." : "Sign in to comment..."}
                    className="flex-1 rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-xs text-white placeholder:text-slate-500 focus:border-cyan-500 focus:outline-none"
                  />
                  <button
                    type="submit"
                    disabled={postingComment}
                    className="inline-flex items-center gap-1 rounded-xl bg-blue-600 px-3 py-2 text-xs font-semibold text-white hover:bg-blue-500 disabled:opacity-50"
                  >
                    <Send className="h-3.5 w-3.5" />
                  </button>
                </form>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
