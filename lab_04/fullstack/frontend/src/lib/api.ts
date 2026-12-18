import type {
  AIAnalyzeResponse,
  AnalyticsOverview,
  AppNotification,
  Issue,
  IssueComment,
  IssueDetail,
  TokenResponse,
  User,
} from "./types";

export const API_BASE = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";

export function resolveImageUrl(path?: string | null): string | null {
  if (!path) return null;
  if (path.startsWith("http://") || path.startsWith("https://")) return path;
  return `${API_BASE}${path.startsWith("/") ? "" : "/"}${path}`;
}

function getAuthHeader(): Record<string, string> {
  if (typeof window === "undefined") return {};
  const token = localStorage.getItem("civicpulse_token");
  return token ? { Authorization: `Bearer ${token}` } : {};
}

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const headers: Record<string, string> = {
    ...getAuthHeader(),
    ...(options.headers as Record<string, string> | undefined),
  };

  if (!(options.body instanceof FormData) && !headers["Content-Type"]) {
    headers["Content-Type"] = "application/json";
  }

  const res = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers,
    cache: "no-store",
  });

  if (!res.ok) {
    let message = `Request failed (${res.status})`;
    try {
      const err = await res.json();
      if (err?.detail) {
        message = typeof err.detail === "string" ? err.detail : JSON.stringify(err.detail);
      }
    } catch {
      // ignore json parse errors
    }
    throw new Error(message);
  }

  if (res.status === 204) return undefined as T;
  return res.json();
}

export const api = {
  health: () =>
    request<{ status: string; app: string; db_mode: string; database_connected: boolean }>("/api/health"),

  register: (payload: {
    full_name: string;
    email: string;
    password: string;
    phone?: string;
    neighborhood?: string;
    role?: "citizen" | "admin";
    admin_passcode?: string;
  }) =>
    request<TokenResponse>("/api/auth/register", {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  login: (email: string, password: string) =>
    request<TokenResponse>("/api/auth/login", {
      method: "POST",
      body: JSON.stringify({ email, password }),
    }),

  me: () => request<User>("/api/auth/me"),

  listIssues: (params?: {
    status?: string;
    category?: string;
    priority?: string;
    search?: string;
    mine_only?: boolean;
  }) => {
    const qs = new URLSearchParams();
    if (params?.status && params.status !== "All") qs.set("status", params.status);
    if (params?.category && params.category !== "All") qs.set("category", params.category);
    if (params?.priority && params.priority !== "All") qs.set("priority", params.priority);
    if (params?.search) qs.set("search", params.search);
    if (params?.mine_only) qs.set("mine_only", "true");
    const suffix = qs.toString() ? `?${qs.toString()}` : "";
    return request<Issue[]>(`/api/issues${suffix}`);
  },

  getIssue: (id: number) => request<IssueDetail>(`/api/issues/${id}`),

  createIssue: (formData: FormData) =>
    request<IssueDetail>("/api/issues", {
      method: "POST",
      body: formData,
    }),

  upvoteIssue: (id: number) =>
    request<Issue>(`/api/issues/${id}/upvote`, {
      method: "POST",
    }),

  addComment: (id: number, content: string) =>
    request<IssueComment>(`/api/issues/${id}/comments`, {
      method: "POST",
      body: JSON.stringify({ content }),
    }),

  updateIssueAdmin: (
    id: number,
    payload: {
      status?: string;
      priority?: string;
      assigned_department?: string;
      category?: string;
      admin_notes?: string;
      duplicate_of_id?: number;
    }
  ) =>
    request<IssueDetail>(`/api/issues/${id}`, {
      method: "PATCH",
      body: JSON.stringify(payload),
    }),

  deleteIssueAdmin: (id: number) =>
    request<void>(`/api/issues/${id}`, {
      method: "DELETE",
    }),

  analyzeAI: (payload: {
    title: string;
    description: string;
    latitude?: number;
    longitude?: number;
    category_hint?: string;
  }) =>
    request<AIAnalyzeResponse>("/api/ai/analyze", {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  listCategories: () =>
    request<{ categories: { name: string; department: string }[] }>("/api/ai/categories"),

  analyticsOverview: () => request<AnalyticsOverview>("/api/analytics/overview"),

  listNotifications: () => request<AppNotification[]>("/api/notifications"),

  markNotificationRead: (id: number) =>
    request<AppNotification>(`/api/notifications/${id}/read`, { method: "POST" }),

  markAllNotificationsRead: () =>
    request<{ status: string }>("/api/notifications/read-all", { method: "POST" }),
};
