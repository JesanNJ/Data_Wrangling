"use client";

import React, { useEffect, useState } from "react";
import {
  Activity,
  BarChart3,
  Bell,
  CheckCheck,
  LayoutDashboard,
  LogIn,
  LogOut,
  MapPin,
  Menu,
  Moon,
  PlusCircle,
  ShieldCheck,
  Sun,
  User as UserIcon,
  X,
} from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { timeAgo } from "@/lib/badges";

export type NavTab = "feed" | "map" | "my-reports" | "admin" | "analytics";

interface NavbarProps {
  activeTab: NavTab;
  onSelectTab: (tab: NavTab) => void;
  onOpenReport: () => void;
  onOpenAuth: () => void;
  onOpenIssueById: (issueId: number) => void;
  dbMode?: string;
}

export function Navbar({
  activeTab,
  onSelectTab,
  onOpenReport,
  onOpenAuth,
  onOpenIssueById,
  dbMode,
}: NavbarProps) {
  const {
    user,
    notifications,
    unreadCount,
    liveConnected,
    logout,
    markNotificationRead,
    markAllRead,
  } = useAuth();

  const [notifOpen, setNotifOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const tabs: { id: NavTab; label: string; icon: React.ReactNode; show: boolean }[] = [
    { id: "feed", label: "Community Feed", icon: <Activity className="h-4 w-4" />, show: true },
    { id: "map", label: "Interactive Map", icon: <MapPin className="h-4 w-4" />, show: true },
    {
      id: "my-reports",
      label: "Citizen Portal",
      icon: <LayoutDashboard className="h-4 w-4" />,
      show: !!user,
    },
    {
      id: "admin",
      label: "Admin Command",
      icon: <ShieldCheck className="h-4 w-4" />,
      show: user?.role === "admin",
    },
    { id: "analytics", label: "Analytics", icon: <BarChart3 className="h-4 w-4" />, show: true },
  ];

  return (
    <header className="sticky top-0 z-40 border-b border-slate-800/80 bg-slate-950/90 backdrop-blur-xl">
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-4 py-3 sm:px-6">
        {/* Brand */}
        <div className="flex items-center gap-3">
          <button
            onClick={() => onSelectTab("feed")}
            className="flex items-center gap-2.5 text-left group"
          >
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-blue-500 via-cyan-500 to-emerald-500 shadow-lg shadow-blue-500/20">
              <Activity className="h-5 w-5 text-white" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-base font-bold tracking-tight text-white">
                  CivicPulse <span className="text-cyan-400">AI</span>
                </span>
                <span
                  title={liveConnected ? "Real-time SSE connected" : "Connecting live stream"}
                  className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-semibold ${
                    liveConnected
                      ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-300"
                      : "border-slate-700 bg-slate-800 text-slate-400"
                  }`}
                >
                  <span
                    className={`h-1.5 w-1.5 rounded-full ${
                      liveConnected ? "bg-emerald-400 animate-pulse" : "bg-slate-500"
                    }`}
                  />
                  LIVE
                </span>
              </div>
              <p className="hidden text-[11px] text-slate-400 sm:block">
                Smart Community Problem Solver
                {dbMode ? ` • ${dbMode === "supabase_postgresql" ? "Supabase DB" : "Local Dev DB"}` : ""}
              </p>
            </div>
          </button>
        </div>

        {/* Desktop Nav */}
        <nav className="hidden lg:flex items-center gap-1 rounded-xl border border-slate-800 bg-slate-900/70 p-1">
          {tabs
            .filter((t) => t.show)
            .map((tab) => {
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  onClick={() => onSelectTab(tab.id)}
                  className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition ${
                    active
                      ? "bg-blue-600 text-white shadow-sm shadow-blue-600/30"
                      : "text-slate-300 hover:bg-slate-800 hover:text-white"
                  }`}
                >
                  {tab.icon}
                  {tab.label}
                </button>
              );
            })}
        </nav>

        {/* Actions */}
        <div className="flex items-center gap-2">
          <ThemeToggleButton />
          <button
            onClick={onOpenReport}
            className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-blue-600 to-cyan-500 px-3.5 py-2 text-xs font-semibold text-white shadow-lg shadow-blue-600/25 transition hover:brightness-110"
          >
            <PlusCircle className="h-4 w-4" />
            <span className="hidden sm:inline">Report Issue</span>
            <span className="sm:hidden">Report</span>
          </button>

          {user && (
            <div className="relative">
              <button
                onClick={() => setNotifOpen((o) => !o)}
                aria-label="Notifications"
                className="relative flex h-9 w-9 items-center justify-center rounded-xl border border-slate-800 bg-slate-900 text-slate-300 transition hover:border-slate-700 hover:text-white"
              >
                <Bell className="h-4 w-4" />
                {unreadCount > 0 && (
                  <span className="absolute -right-1 -top-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-rose-500 px-1 text-[10px] font-bold text-white">
                    {unreadCount}
                  </span>
                )}
              </button>

              {notifOpen && (
                <div className="absolute right-0 mt-2 w-80 sm:w-96 rounded-2xl border border-slate-800 bg-slate-900 p-3 shadow-2xl z-50">
                  <div className="mb-2 flex items-center justify-between border-b border-slate-800 pb-2">
                    <span className="text-xs font-semibold text-white">
                      Notifications ({unreadCount} unread)
                    </span>
                    {unreadCount > 0 && (
                      <button
                        onClick={markAllRead}
                        className="inline-flex items-center gap-1 text-[11px] font-medium text-cyan-400 hover:text-cyan-300"
                      >
                        <CheckCheck className="h-3.5 w-3.5" />
                        Mark all read
                      </button>
                    )}
                  </div>
                  <div className="max-h-80 space-y-1.5 overflow-y-auto pr-1">
                    {notifications.length === 0 ? (
                      <p className="py-6 text-center text-xs text-slate-400">
                        No notifications yet.
                      </p>
                    ) : (
                      notifications.map((n) => (
                        <button
                          key={n.id}
                          onClick={async () => {
                            if (!n.is_read) await markNotificationRead(n.id);
                            if (n.issue_id) {
                              onOpenIssueById(n.issue_id);
                              setNotifOpen(false);
                            }
                          }}
                          className={`w-full rounded-xl border p-2.5 text-left transition ${
                            n.is_read
                              ? "border-slate-800/60 bg-slate-950/40 text-slate-400"
                              : "border-blue-500/30 bg-blue-500/10 text-slate-100"
                          } hover:border-slate-700`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs font-semibold">{n.title}</span>
                            <span className="text-[10px] text-slate-400">{timeAgo(n.created_at)}</span>
                          </div>
                          <p className="mt-1 text-[11px] text-slate-300 line-clamp-2">{n.message}</p>
                        </button>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>
          )}

          {user ? (
            <div className="hidden sm:flex items-center gap-2 rounded-xl border border-slate-800 bg-slate-900/90 py-1 pl-2 pr-2.5">
              <div
                className="flex h-7 w-7 items-center justify-center rounded-lg text-xs font-bold text-white"
                style={{ backgroundColor: user.avatar_color }}
              >
                {user.full_name.slice(0, 1).toUpperCase()}
              </div>
              <div className="leading-tight">
                <p className="text-xs font-semibold text-white">{user.full_name}</p>
                <p className="text-[10px] uppercase tracking-wider text-cyan-400">{user.role}</p>
              </div>
              <button
                onClick={logout}
                title="Sign out"
                className="ml-1 rounded-lg p-1 text-slate-400 hover:bg-slate-800 hover:text-rose-300"
              >
                <LogOut className="h-3.5 w-3.5" />
              </button>
            </div>
          ) : (
            <button
              onClick={onOpenAuth}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-xs font-semibold text-slate-100 transition hover:border-blue-500/60 hover:bg-slate-800"
            >
              <LogIn className="h-3.5 w-3.5 text-cyan-400" />
              Sign In
            </button>
          )}

          <button
            onClick={() => setMobileMenuOpen((o) => !o)}
            className="flex h-9 w-9 items-center justify-center rounded-xl border border-slate-800 bg-slate-900 text-slate-300 lg:hidden"
            aria-label="Toggle Menu"
          >
            {mobileMenuOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
          </button>
        </div>
      </div>

      {/* Mobile Nav Drawer */}
      {mobileMenuOpen && (
        <div className="border-t border-slate-800 bg-slate-950 px-4 py-3 lg:hidden">
          <div className="grid grid-cols-2 gap-2">
            {tabs
              .filter((t) => t.show)
              .map((tab) => (
                <button
                  key={tab.id}
                  onClick={() => {
                    onSelectTab(tab.id);
                    setMobileMenuOpen(false);
                  }}
                  className={`flex items-center gap-2 rounded-xl px-3 py-2 text-xs font-medium ${
                    activeTab === tab.id
                      ? "bg-blue-600 text-white"
                      : "bg-slate-900 text-slate-300"
                  }`}
                >
                  {tab.icon}
                  {tab.label}
                </button>
              ))}
          </div>
          {user && (
            <div className="mt-3 flex items-center justify-between rounded-xl border border-slate-800 bg-slate-900 px-3 py-2">
              <div className="flex items-center gap-2">
                <UserIcon className="h-4 w-4 text-cyan-400" />
                <span className="text-xs text-white">
                  {user.full_name} ({user.role})
                </span>
              </div>
              <button onClick={logout} className="text-xs text-rose-400">
                Sign Out
              </button>
            </div>
          )}
        </div>
      )}
    </header>
  );
}

function ThemeToggleButton() {
  const [dark, setDark] = useState(false);

  useEffect(() => {
    const saved = localStorage.getItem("civicpulse_theme") === "dark";
    setDark(saved);
    document.documentElement.classList.toggle("dark", saved);
  }, []);

  const toggle = () => {
    const next = !dark;
    setDark(next);
    document.documentElement.classList.toggle("dark", next);
    localStorage.setItem("civicpulse_theme", next ? "dark" : "light");
  };

  return (
    <button
      type="button"
      onClick={toggle}
      title={dark ? "Switch to light mode" : "Switch to dark mode"}
      aria-label="Toggle theme"
      className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-zinc-500 transition hover:bg-zinc-100 hover:text-zinc-800 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-zinc-100"
    >
      {dark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
    </button>
  );
}
