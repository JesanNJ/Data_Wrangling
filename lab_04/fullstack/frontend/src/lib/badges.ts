import type { IssuePriority, IssueStatus } from "./types";

export const CATEGORIES = [
  "Roads & Potholes",
  "Water & Drainage",
  "Streetlight & Electricity",
  "Waste & Sanitation",
  "Public Safety & Hazards",
  "Parks & Infrastructure",
  "Traffic & Signage",
  "Noise & Pollution",
] as const;

export const DEPARTMENTS = [
  "Department of Transportation & Roadways",
  "Water & Stormwater Utilities Authority",
  "Municipal Electrical & Lighting Division",
  "Sanitation & Solid Waste Management",
  "Public Works Emergency & Safety Unit",
  "Parks, Recreation & Civic Facilities",
  "Traffic Engineering & Signal Operations",
  "Environmental Protection & Code Enforcement",
] as const;

export const STATUS_STEPS: IssueStatus[] = [
  "Submitted",
  "Triaged",
  "Assigned",
  "In Progress",
  "Resolved",
];

export const ALL_STATUSES: IssueStatus[] = [
  "Submitted",
  "Triaged",
  "Assigned",
  "In Progress",
  "Resolved",
  "Duplicate",
  "Rejected",
];

export const PRIORITIES: IssuePriority[] = ["Critical", "High", "Medium", "Low"];

export function priorityBadgeClass(priority: string): string {
  switch (priority) {
    case "Critical":
      return "bg-rose-500/15 text-rose-300 border-rose-500/40";
    case "High":
      return "bg-orange-500/15 text-orange-300 border-orange-500/40";
    case "Medium":
      return "bg-amber-500/15 text-amber-300 border-amber-500/40";
    default:
      return "bg-emerald-500/15 text-emerald-300 border-emerald-500/40";
  }
}

export function priorityColorHex(priority: string, status?: string): string {
  if (status === "Resolved") return "#10b981";
  switch (priority) {
    case "Critical":
      return "#f43f5e";
    case "High":
      return "#f97316";
    case "Medium":
      return "#f59e0b";
    default:
      return "#3b82f6";
  }
}

export function statusBadgeClass(status: string): string {
  switch (status) {
    case "Resolved":
      return "bg-emerald-500/15 text-emerald-300 border-emerald-500/40";
    case "In Progress":
      return "bg-blue-500/15 text-blue-300 border-blue-500/40";
    case "Assigned":
      return "bg-indigo-500/15 text-indigo-300 border-indigo-500/40";
    case "Triaged":
      return "bg-violet-500/15 text-violet-300 border-violet-500/40";
    case "Duplicate":
      return "bg-slate-500/20 text-slate-300 border-slate-500/40";
    case "Rejected":
      return "bg-rose-950/60 text-rose-300 border-rose-700/40";
    default:
      return "bg-cyan-500/15 text-cyan-300 border-cyan-500/40";
  }
}

export function timeAgo(iso: string): string {
  const diff = Date.now() - new Date(iso).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  return `${days}d ago`;
}
