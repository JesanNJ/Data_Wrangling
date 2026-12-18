"use client";

import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import { api, API_BASE } from "@/lib/api";
import type { AppNotification, User } from "@/lib/types";

export interface ToastMessage {
  id: string;
  title: string;
  body: string;
  tone: "info" | "success" | "warning";
}

interface AuthContextValue {
  user: User | null;
  loading: boolean;
  notifications: AppNotification[];
  unreadCount: number;
  liveConnected: boolean;
  lastEventTick: number;
  toasts: ToastMessage[];
  login: (email: string, password: string) => Promise<User>;
  register: (payload: {
    full_name: string;
    email: string;
    password: string;
    phone?: string;
    neighborhood?: string;
    role?: "citizen" | "admin";
    admin_passcode?: string;
  }) => Promise<User>;
  logout: () => void;
  refreshNotifications: () => Promise<void>;
  markNotificationRead: (id: number) => Promise<void>;
  markAllRead: () => Promise<void>;
  pushToast: (title: string, body: string, tone?: "info" | "success" | "warning") => void;
  dismissToast: (id: string) => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [liveConnected, setLiveConnected] = useState(false);
  const [lastEventTick, setLastEventTick] = useState(0);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const userRef = useRef<User | null>(null);

  useEffect(() => {
    userRef.current = user;
  }, [user]);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const pushToast = useCallback(
    (title: string, body: string, tone: "info" | "success" | "warning" = "info") => {
      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      setToasts((prev) => [{ id, title, body, tone }, ...prev].slice(0, 4));
      setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 5000);
    },
    []
  );

  const refreshNotifications = useCallback(async () => {
    if (!localStorage.getItem("civicpulse_token")) {
      setNotifications([]);
      return;
    }
    try {
      const list = await api.listNotifications();
      setNotifications(list);
    } catch {
      // ignore if token invalid
    }
  }, []);

  useEffect(() => {
    const init = async () => {
      const token = typeof window !== "undefined" ? localStorage.getItem("civicpulse_token") : null;
      if (token) {
        try {
          const me = await api.me();
          setUser(me);
          await refreshNotifications();
        } catch {
          localStorage.removeItem("civicpulse_token");
        }
      }
      setLoading(false);
    };
    init();
  }, [refreshNotifications]);

  // Real-time Server-Sent Events (SSE) stream
  useEffect(() => {
    let source: EventSource | null = null;
    try {
      source = new EventSource(`${API_BASE}/api/events/stream`);
      source.onopen = () => setLiveConnected(true);
      source.onerror = () => setLiveConnected(false);
      source.onmessage = (event) => {
        try {
          const parsed = JSON.parse(event.data);
          if (parsed.type === "connected") {
            setLiveConnected(true);
            return;
          }
          setLastEventTick((t) => t + 1);

          if (parsed.type === "issue_created") {
            pushToast(
              `New Issue ${parsed.data?.tracking_code || ""}`,
              `${parsed.data?.title || "Issue submitted"} (${parsed.data?.priority || ""})`,
              parsed.data?.priority === "Critical" ? "warning" : "info"
            );
          } else if (parsed.type === "issue_updated") {
            pushToast(
              `Live Update: ${parsed.data?.tracking_code || ""}`,
              `Status: ${parsed.data?.status || "Updated"} • Priority: ${parsed.data?.priority || ""}`,
              parsed.data?.status === "Resolved" ? "success" : "info"
            );
          } else if (
            parsed.type === "notification" &&
            userRef.current &&
            parsed.data?.user_id === userRef.current.id
          ) {
            refreshNotifications();
          }
        } catch {
          // ignore malformed messages
        }
      };
    } catch {
      setLiveConnected(false);
    }

    return () => {
      if (source) source.close();
    };
  }, [pushToast, refreshNotifications]);

  const login = useCallback(
    async (email: string, password: string) => {
      const res = await api.login(email, password);
      localStorage.setItem("civicpulse_token", res.access_token);
      setUser(res.user);
      await refreshNotifications();
      pushToast("Welcome back", `Signed in as ${res.user.full_name} (${res.user.role})`, "success");
      return res.user;
    },
    [pushToast, refreshNotifications]
  );

  const register = useCallback(
    async (payload: {
      full_name: string;
      email: string;
      password: string;
      phone?: string;
      neighborhood?: string;
      role?: "citizen" | "admin";
      admin_passcode?: string;
    }) => {
      const res = await api.register(payload);
      localStorage.setItem("civicpulse_token", res.access_token);
      setUser(res.user);
      await refreshNotifications();
      pushToast("Account created", `Welcome to CivicPulse AI, ${res.user.full_name}!`, "success");
      return res.user;
    },
    [pushToast, refreshNotifications]
  );

  const logout = useCallback(() => {
    localStorage.removeItem("civicpulse_token");
    setUser(null);
    setNotifications([]);
    pushToast("Signed out", "You have been logged out safely.", "info");
  }, [pushToast]);

  const markNotificationRead = useCallback(async (id: number) => {
    await api.markNotificationRead(id);
    setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, is_read: true } : n)));
  }, []);

  const markAllRead = useCallback(async () => {
    await api.markAllNotificationsRead();
    setNotifications((prev) => prev.map((n) => ({ ...n, is_read: true })));
  }, []);

  const unreadCount = notifications.filter((n) => !n.is_read).length;

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        notifications,
        unreadCount,
        liveConnected,
        lastEventTick,
        toasts,
        login,
        register,
        logout,
        refreshNotifications,
        markNotificationRead,
        markAllRead,
        pushToast,
        dismissToast,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside AuthProvider");
  return ctx;
}
