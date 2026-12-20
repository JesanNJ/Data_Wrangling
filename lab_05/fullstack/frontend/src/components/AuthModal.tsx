"use client";

import React, { useState } from "react";
import { Lock, Mail, MapPin, Shield, Sparkles, User, X } from "lucide-react";
import { useAuth } from "@/context/AuthContext";

interface AuthModalProps {
  open: boolean;
  onClose: () => void;
}

export function AuthModal({ open, onClose }: AuthModalProps) {
  const { login, register } = useAuth();
  const [mode, setMode] = useState<"login" | "register">("login");
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [neighborhood, setNeighborhood] = useState("");
  const [role, setRole] = useState<"citizen" | "admin">("citizen");
  const [adminPasscode, setAdminPasscode] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      if (mode === "login") {
        await login(email, password);
      } else {
        await register({
          full_name: fullName,
          email,
          password,
          neighborhood: neighborhood || undefined,
          role,
          admin_passcode: role === "admin" ? adminPasscode : undefined,
        });
      }
      onClose();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Authentication failed");
    } finally {
      setSubmitting(false);
    }
  };

  const quickDemo = async (demoEmail: string, demoPass: string) => {
    setError(null);
    setSubmitting(true);
    try {
      await login(demoEmail, demoPass);
      onClose();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Demo login failed");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-4 backdrop-blur-sm">
      <div className="w-full max-w-md rounded-2xl border border-slate-800 bg-slate-900 p-6 shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-800 pb-4">
          <div>
            <h2 className="text-lg font-bold text-white">
              {mode === "login" ? "Sign in to CivicPulse AI" : "Create Citizen Account"}
            </h2>
            <p className="text-xs text-slate-400">
              Secure JWT authentication with role-based access control
            </p>
          </div>
          <button
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Demo quick logins */}
        <div className="mt-4 rounded-xl border border-cyan-500/20 bg-cyan-500/5 p-3">
          <div className="mb-2 flex items-center gap-1.5 text-[11px] font-semibold text-cyan-300">
            <Sparkles className="h-3.5 w-3.5" />
            Instant Demo Accounts
          </div>
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              disabled={submitting}
              onClick={() => quickDemo("citizen@civicpulse.ai", "Citizen123!")}
              className="rounded-lg border border-slate-700 bg-slate-800/80 px-2.5 py-2 text-left transition hover:border-blue-500/50"
            >
              <div className="text-xs font-semibold text-white">Citizen Demo</div>
              <div className="text-[10px] text-slate-400">Maya Lin</div>
            </button>
            <button
              type="button"
              disabled={submitting}
              onClick={() => quickDemo("admin@civicpulse.ai", "Admin123!")}
              className="rounded-lg border border-slate-700 bg-slate-800/80 px-2.5 py-2 text-left transition hover:border-violet-500/50"
            >
              <div className="text-xs font-semibold text-violet-300">Admin Command</div>
              <div className="text-[10px] text-slate-400">Elena Rostova</div>
            </button>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="mt-4 space-y-3">
          {mode === "register" && (
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-300">Full Name</label>
              <div className="relative">
                <User className="absolute left-3 top-2.5 h-4 w-4 text-slate-500" />
                <input
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Alex Morgan"
                  className="w-full rounded-xl border border-slate-700 bg-slate-950 py-2 pl-9 pr-3 text-sm text-white placeholder:text-slate-500 focus:border-blue-500 focus:outline-none"
                />
              </div>
            </div>
          )}

          <div>
            <label className="mb-1 block text-xs font-medium text-slate-300">Email Address</label>
            <div className="relative">
              <Mail className="absolute left-3 top-2.5 h-4 w-4 text-slate-500" />
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@city.gov"
                className="w-full rounded-xl border border-slate-700 bg-slate-950 py-2 pl-9 pr-3 text-sm text-white placeholder:text-slate-500 focus:border-blue-500 focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-slate-300">Password</label>
            <div className="relative">
              <Lock className="absolute left-3 top-2.5 h-4 w-4 text-slate-500" />
              <input
                type="password"
                required
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full rounded-xl border border-slate-700 bg-slate-950 py-2 pl-9 pr-3 text-sm text-white placeholder:text-slate-500 focus:border-blue-500 focus:outline-none"
              />
            </div>
          </div>

          {mode === "register" && (
            <>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-300">
                  Neighborhood (Optional)
                </label>
                <div className="relative">
                  <MapPin className="absolute left-3 top-2.5 h-4 w-4 text-slate-500" />
                  <input
                    type="text"
                    value={neighborhood}
                    onChange={(e) => setNeighborhood(e.target.value)}
                    placeholder="Downtown Civic District"
                    className="w-full rounded-xl border border-slate-700 bg-slate-950 py-2 pl-9 pr-3 text-sm text-white placeholder:text-slate-500 focus:border-blue-500 focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setRole("citizen")}
                  className={`rounded-xl border py-2 text-xs font-semibold transition ${
                    role === "citizen"
                      ? "border-blue-500 bg-blue-500/15 text-blue-300"
                      : "border-slate-800 bg-slate-950 text-slate-400"
                  }`}
                >
                  Citizen Role
                </button>
                <button
                  type="button"
                  onClick={() => setRole("admin")}
                  className={`rounded-xl border py-2 text-xs font-semibold transition ${
                    role === "admin"
                      ? "border-violet-500 bg-violet-500/15 text-violet-300"
                      : "border-slate-800 bg-slate-950 text-slate-400"
                  }`}
                >
                  Administrator Role
                </button>
              </div>

              {role === "admin" && (
                <div>
                  <label className="mb-1 block text-xs font-medium text-violet-300">
                    Admin Registration Code (Default: CIVIC-ADMIN-2026)
                  </label>
                  <div className="relative">
                    <Shield className="absolute left-3 top-2.5 h-4 w-4 text-violet-400" />
                    <input
                      type="text"
                      required
                      value={adminPasscode}
                      onChange={(e) => setAdminPasscode(e.target.value)}
                      placeholder="CIVIC-ADMIN-2026"
                      className="w-full rounded-xl border border-violet-500/40 bg-slate-950 py-2 pl-9 pr-3 text-sm text-white focus:border-violet-400 focus:outline-none"
                    />
                  </div>
                </div>
              )}
            </>
          )}

          {error && (
            <div className="rounded-xl border border-rose-500/40 bg-rose-500/10 px-3 py-2 text-xs text-rose-300">
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="w-full rounded-xl bg-gradient-to-r from-blue-600 to-cyan-500 py-2.5 text-sm font-semibold text-white shadow-lg shadow-blue-600/20 transition hover:brightness-110 disabled:opacity-50"
          >
            {submitting
              ? "Authenticating..."
              : mode === "login"
              ? "Sign In"
              : "Create Account"}
          </button>
        </form>

        <div className="mt-4 text-center text-xs text-slate-400">
          {mode === "login" ? (
            <>
              New to CivicPulse?{" "}
              <button
                onClick={() => {
                  setMode("register");
                  setError(null);
                }}
                className="font-semibold text-cyan-400 hover:underline"
              >
                Create an account
              </button>
            </>
          ) : (
            <>
              Already have an account?{" "}
              <button
                onClick={() => {
                  setMode("login");
                  setError(null);
                }}
                className="font-semibold text-cyan-400 hover:underline"
              >
                Sign in
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
