"use client";

import React from "react";
import {
  Activity,
  Bot,
  Building2,
  CheckCircle2,
  Clock,
  CopyCheck,
  Flame,
  MapPin,
} from "lucide-react";
import type { AnalyticsOverview } from "@/lib/types";
import { priorityBadgeClass } from "@/lib/badges";

interface AnalyticsViewProps {
  analytics: AnalyticsOverview | null;
}

export function AnalyticsView({ analytics }: AnalyticsViewProps) {
  if (!analytics) {
    return (
      <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-12 text-center text-sm text-slate-400">
        Loading civic analytics...
      </div>
    );
  }

  const { kpis, by_category, by_priority, by_neighborhood, by_department, trend } = analytics;
  const maxTrend = Math.max(1, ...trend.map((t) => Math.max(t.submitted, t.resolved)));
  const maxCategory = Math.max(1, ...by_category.map((c) => c.count));

  return (
    <div className="space-y-6">
      {/* KPI Grid */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3">
        <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-4">
          <div className="flex items-center justify-between text-xs text-slate-400">
            Total Reports
            <Activity className="h-4 w-4 text-blue-400" />
          </div>
          <p className="mt-2 text-2xl font-bold text-white">{kpis.total_issues}</p>
        </div>

        <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-4">
          <div className="flex items-center justify-between text-xs text-slate-400">
            Resolution Rate
            <CheckCircle2 className="h-4 w-4 text-emerald-400" />
          </div>
          <p className="mt-2 text-2xl font-bold text-emerald-400">{kpis.resolution_rate}%</p>
        </div>

        <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-4">
          <div className="flex items-center justify-between text-xs text-slate-400">
            Avg Resolution
            <Clock className="h-4 w-4 text-cyan-400" />
          </div>
          <p className="mt-2 text-2xl font-bold text-cyan-300">{kpis.avg_resolution_hours}h</p>
        </div>

        <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-4">
          <div className="flex items-center justify-between text-xs text-slate-400">
            AI Accuracy
            <Bot className="h-4 w-4 text-violet-400" />
          </div>
          <p className="mt-2 text-2xl font-bold text-violet-300">{kpis.avg_ai_confidence}%</p>
        </div>

        <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-4">
          <div className="flex items-center justify-between text-xs text-slate-400">
            Duplicates Caught
            <CopyCheck className="h-4 w-4 text-amber-400" />
          </div>
          <p className="mt-2 text-2xl font-bold text-amber-300">{kpis.duplicates_detected}</p>
        </div>

        <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-4">
          <div className="flex items-center justify-between text-xs text-slate-400">
            Critical/High Open
            <Flame className="h-4 w-4 text-rose-400" />
          </div>
          <p className="mt-2 text-2xl font-bold text-rose-400">{kpis.critical_high_open}</p>
        </div>
      </div>

      {/* Charts Row */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* 10-day Submitted vs Resolved */}
        <div className="lg:col-span-7 rounded-2xl border border-slate-800 bg-slate-900/70 p-5">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-sm font-bold text-white">10-Day Submission vs Resolution Pulse</h3>
              <p className="text-xs text-slate-400">Daily civic issue intake compared to completed repairs</p>
            </div>
            <div className="flex items-center gap-3 text-[11px]">
              <span className="flex items-center gap-1.5 text-cyan-300">
                <span className="h-2.5 w-2.5 rounded-sm bg-cyan-500" /> Submitted
              </span>
              <span className="flex items-center gap-1.5 text-emerald-300">
                <span className="h-2.5 w-2.5 rounded-sm bg-emerald-500" /> Resolved
              </span>
            </div>
          </div>

          <div className="flex items-end justify-between gap-2 h-52 pt-4 border-b border-slate-800 pb-2">
            {trend.map((item) => {
              const subPct = Math.round((item.submitted / maxTrend) * 100);
              const resPct = Math.round((item.resolved / maxTrend) * 100);
              return (
                <div key={item.date} className="flex-1 flex flex-col items-center gap-2 h-full justify-end">
                  <div className="flex items-end gap-1 w-full justify-center h-40">
                    <div
                      title={`${item.date}: ${item.submitted} submitted`}
                      className="w-2.5 sm:w-3.5 rounded-t-md bg-gradient-to-t from-blue-600 to-cyan-400 transition-all"
                      style={{ height: `${Math.max(4, subPct)}%` }}
                    />
                    <div
                      title={`${item.date}: ${item.resolved} resolved`}
                      className="w-2.5 sm:w-3.5 rounded-t-md bg-gradient-to-t from-emerald-600 to-emerald-400 transition-all"
                      style={{ height: `${Math.max(4, resPct)}%` }}
                    />
                  </div>
                  <span className="text-[10px] text-slate-400 whitespace-nowrap">{item.date}</span>
                </div>
              );
            })}
          </div>
        </div>

        {/* Category Distribution */}
        <div className="lg:col-span-5 rounded-2xl border border-slate-800 bg-slate-900/70 p-5">
          <h3 className="text-sm font-bold text-white">Issues by AI Category</h3>
          <p className="text-xs text-slate-400 mb-4">Automated NLP + visual classification volume</p>
          <div className="space-y-3">
            {by_category.map((cat) => {
              const pct = Math.round((cat.count / maxCategory) * 100);
              return (
                <div key={cat.name} className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-slate-200 font-medium">{cat.name}</span>
                    <span className="font-mono text-cyan-300 font-semibold">{cat.count}</span>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-slate-800">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-blue-500 to-cyan-400"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Bottom Row: Priority, Hotspots, Department Performance */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-4 rounded-2xl border border-slate-800 bg-slate-900/70 p-5 space-y-4">
          <h3 className="text-sm font-bold text-white">Priority Distribution</h3>
          <div className="grid grid-cols-2 gap-2.5">
            {by_priority.map((p) => (
              <div
                key={p.name}
                className={`rounded-xl border p-3 ${priorityBadgeClass(p.name)}`}
              >
                <div className="text-xs font-medium">{p.name}</div>
                <div className="mt-1 text-2xl font-bold">{p.count}</div>
              </div>
            ))}
          </div>

          <div className="pt-2 border-t border-slate-800">
            <h4 className="mb-2.5 flex items-center gap-1.5 text-xs font-semibold text-slate-300">
              <MapPin className="h-3.5 w-3.5 text-cyan-400" /> Top Neighborhood Hotspots
            </h4>
            <div className="space-y-2">
              {by_neighborhood.map((nb) => (
                <div key={nb.name} className="flex items-center justify-between text-xs">
                  <span className="text-slate-300 truncate">{nb.name}</span>
                  <span className="rounded-md bg-slate-800 px-2 py-0.5 font-mono text-slate-200">
                    {nb.count}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>

        <div className="lg:col-span-8 rounded-2xl border border-slate-800 bg-slate-900/70 p-5">
          <h3 className="mb-1 flex items-center gap-1.5 text-sm font-bold text-white">
            <Building2 className="h-4 w-4 text-blue-400" />
            Municipal Department Workload & SLA Performance
          </h3>
          <p className="mb-4 text-xs text-slate-400">
            Routed issues, active backlog, and completion rate across city agencies
          </p>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-800 text-[11px] uppercase text-slate-400">
                <tr>
                  <th className="py-2 pr-3">Department</th>
                  <th className="py-2 px-3">Total</th>
                  <th className="py-2 px-3">Open</th>
                  <th className="py-2 px-3">Resolved</th>
                  <th className="py-2 pl-3">Completion</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70">
                {by_department.map((dept) => {
                  const pct = dept.total > 0 ? Math.round((dept.resolved / dept.total) * 100) : 0;
                  return (
                    <tr key={dept.department}>
                      <td className="py-2.5 pr-3 font-medium text-slate-200">{dept.department}</td>
                      <td className="py-2.5 px-3 font-mono text-slate-300">{dept.total}</td>
                      <td className="py-2.5 px-3 font-mono text-amber-300">{dept.open}</td>
                      <td className="py-2.5 px-3 font-mono text-emerald-400">{dept.resolved}</td>
                      <td className="py-2.5 pl-3">
                        <div className="flex items-center gap-2">
                          <div className="h-1.5 w-20 rounded-full bg-slate-800 overflow-hidden">
                            <div
                              className="h-full rounded-full bg-emerald-400"
                              style={{ width: `${pct}%` }}
                            />
                          </div>
                          <span className="font-mono text-[11px] text-slate-300">{pct}%</span>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}
