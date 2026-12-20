"use client";

import React, { useEffect, useState } from "react";
import {
  AlertTriangle,
  Bot,
  Camera,
  CheckCircle2,
  LocateFixed,
  MapPin,
  Sparkles,
  ThumbsUp,
  Upload,
  X,
} from "lucide-react";
import { api } from "@/lib/api";
import { useAuth } from "@/context/AuthContext";
import { CATEGORIES, priorityBadgeClass } from "@/lib/badges";
import type { AIAnalyzeResponse, DuplicateCandidate, IssueDetail } from "@/lib/types";
import { CivicMap } from "./CivicMap";

interface ReportIssueModalProps {
  open: boolean;
  onClose: () => void;
  onCreated: (issue: IssueDetail) => void;
  onRequireAuth: () => void;
  onUpvoteDuplicate: (issueId: number) => Promise<void>;
}

const PRESET_LOCATIONS = [
  { label: "Market & 5th", lat: 37.7765, lng: -122.4172, address: "485 Market St & 5th St", neighborhood: "Downtown Civic District" },
  { label: "Riverside Ave", lat: 37.7812, lng: -122.4095, address: "210 Riverside Ave", neighborhood: "Riverside Heights" },
  { label: "Oak Park", lat: 37.7718, lng: -122.4238, address: "740 Oak Park Walkway", neighborhood: "Oakwood Terrace" },
  { label: "Valencia & 16th", lat: 37.7649, lng: -122.4218, address: "Valencia St & 16th St", neighborhood: "Mission Corridor" },
];

export function ReportIssueModal({
  open,
  onClose,
  onCreated,
  onRequireAuth,
  onUpvoteDuplicate,
}: ReportIssueModalProps) {
  const { user, pushToast } = useAuth();

  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [address, setAddress] = useState("485 Market St & 5th St");
  const [neighborhood, setNeighborhood] = useState("Downtown Civic District");
  const [latitude, setLatitude] = useState(37.7765);
  const [longitude, setLongitude] = useState(-122.4172);
  const [categoryOverride, setCategoryOverride] = useState("");
  const [duplicateOfId, setDuplicateOfId] = useState<number | null>(null);

  const [imageFile, setImageFile] = useState<File | null>(null);
  const [imagePreview, setImagePreview] = useState<string | null>(null);

  const [aiAnalysis, setAiAnalysis] = useState<AIAnalyzeResponse | null>(null);
  const [analyzing, setAnalyzing] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Live debounced AI classification & duplicate detection
  useEffect(() => {
    if (!open) return;
    if (description.trim().length < 10) {
      setAiAnalysis(null);
      return;
    }

    const timer = setTimeout(async () => {
      setAnalyzing(true);
      try {
        const res = await api.analyzeAI({
          title,
          description,
          latitude,
          longitude,
          category_hint: categoryOverride || undefined,
        });
        setAiAnalysis(res);
      } catch {
        // ignore transient AI preview errors
      } finally {
        setAnalyzing(false);
      }
    }, 450);

    return () => clearTimeout(timer);
  }, [open, title, description, latitude, longitude, categoryOverride]);

  if (!open) return null;

  const handleFileChange = (file: File | null) => {
    setImageFile(file);
    if (file) {
      const reader = new FileReader();
      reader.onload = () => setImagePreview(reader.result as string);
      reader.readAsDataURL(file);
    } else {
      setImagePreview(null);
    }
  };

  const useMyLocation = () => {
    if (!navigator.geolocation) {
      pushToast("Geolocation unavailable", "Please pick a location directly on the map.", "warning");
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLatitude(Number(pos.coords.latitude.toFixed(6)));
        setLongitude(Number(pos.coords.longitude.toFixed(6)));
        setAddress(`GPS (${pos.coords.latitude.toFixed(4)}, ${pos.coords.longitude.toFixed(4)})`);
        pushToast("GPS Location Locked", "Map pin updated to your current coordinates.", "success");
      },
      () => {
        pushToast("Location Permission Denied", "Click anywhere on the map to set the pin.", "warning");
      }
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      onRequireAuth();
      return;
    }
    setError(null);
    setSubmitting(true);
    try {
      const fd = new FormData();
      fd.append("title", title);
      fd.append("description", description);
      fd.append("latitude", String(latitude));
      fd.append("longitude", String(longitude));
      fd.append("address", address);
      if (neighborhood) fd.append("neighborhood", neighborhood);
      if (categoryOverride) fd.append("category_override", categoryOverride);
      if (duplicateOfId) fd.append("duplicate_of_id", String(duplicateOfId));
      if (imageFile) fd.append("image", imageFile);

      const created = await api.createIssue(fd);
      pushToast(
        `Submitted ${created.tracking_code}`,
        `AI routed to ${created.category} (${created.priority} priority).`,
        "success"
      );
      setTitle("");
      setDescription("");
      setImageFile(null);
      setImagePreview(null);
      setCategoryOverride("");
      setDuplicateOfId(null);
      onCreated(created);
      onClose();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Failed to submit issue");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/85 p-3 sm:p-5 backdrop-blur-sm overflow-y-auto">
      <div className="my-auto w-full max-w-4xl rounded-2xl border border-slate-800 bg-slate-900 shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-800 bg-slate-950/60 px-6 py-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-600/20 text-cyan-400 border border-blue-500/30">
              <Sparkles className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-white">Report Public Issue</h2>
              <p className="text-xs text-slate-400">
                Real-time AI classification, severity scoring & duplicate detection
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="grid grid-cols-1 lg:grid-cols-12 gap-5 p-6 max-h-[82vh] overflow-y-auto">
          {/* Left Column: Details & Upload */}
          <div className="lg:col-span-7 space-y-4">
            {!user && (
              <div className="flex items-center justify-between rounded-xl border border-amber-500/30 bg-amber-500/10 px-4 py-2.5 text-xs text-amber-200">
                <span>Sign in to submit and track reports under your citizen profile.</span>
                <button
                  type="button"
                  onClick={onRequireAuth}
                  className="rounded-lg bg-amber-500 px-3 py-1 font-semibold text-slate-950 hover:bg-amber-400"
                >
                  Sign In
                </button>
              </div>
            )}

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-300">
                Issue Headline *
              </label>
              <input
                type="text"
                required
                minLength={4}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g., Deep pothole damaging vehicles near Market & 5th"
                className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white placeholder:text-slate-500 focus:border-cyan-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-300">
                Detailed Description *
              </label>
              <textarea
                required
                minLength={10}
                rows={4}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Describe what happened, exact hazards, nearby landmarks, and urgency..."
                className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white placeholder:text-slate-500 focus:border-cyan-500 focus:outline-none"
              />
            </div>

            {/* Image Upload */}
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-300">
                Photo Evidence (Optional — analyzed by CivicPulse AI)
              </label>
              <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 rounded-xl border border-dashed border-slate-700 bg-slate-950/70 p-3">
                {imagePreview ? (
                  <div className="relative h-24 w-32 shrink-0 overflow-hidden rounded-lg border border-slate-700">
                    <img src={imagePreview} alt="Preview" className="h-full w-full object-cover" />
                    <button
                      type="button"
                      onClick={() => handleFileChange(null)}
                      className="absolute right-1 top-1 rounded-full bg-slate-950/80 p-1 text-white hover:bg-rose-600"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </div>
                ) : (
                  <div className="flex h-20 w-full sm:w-32 shrink-0 items-center justify-center rounded-lg bg-slate-900 text-slate-500">
                    <Camera className="h-6 w-6" />
                  </div>
                )}
                <div className="flex-1 space-y-1.5">
                  <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg bg-slate-800 px-3 py-1.5 text-xs font-semibold text-slate-200 hover:bg-slate-700">
                    <Upload className="h-3.5 w-3.5 text-cyan-400" />
                    {imageFile ? "Change Photo" : "Upload JPG / PNG / WebP"}
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={(e) => handleFileChange(e.target.files?.[0] || null)}
                    />
                  </label>
                  <p className="text-[11px] text-slate-400">
                    {imageFile
                      ? `${imageFile.name} (${Math.round(imageFile.size / 1024)} KB)`
                      : "Clear photos accelerate triage & automated hazard verification."}
                  </p>
                </div>
              </div>
            </div>

            {/* AI Live Analysis Panel */}
            <div className="rounded-xl border border-slate-800 bg-slate-950/90 p-3.5">
              <div className="flex items-center justify-between">
                <span className="flex items-center gap-1.5 text-xs font-semibold text-cyan-300">
                  <Bot className="h-4 w-4" />
                  AI Triage & Classification Preview
                </span>
                {analyzing && (
                  <span className="text-[11px] text-slate-400 animate-pulse">Analyzing...</span>
                )}
              </div>

              {aiAnalysis ? (
                <div className="mt-2.5 space-y-2.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded-lg border border-blue-500/30 bg-blue-500/15 px-2.5 py-1 text-xs font-semibold text-blue-200">
                      {aiAnalysis.predicted_category} ({Math.round(aiAnalysis.confidence * 100)}%)
                    </span>
                    <span
                      className={`rounded-lg border px-2.5 py-1 text-xs font-semibold ${priorityBadgeClass(
                        aiAnalysis.priority
                      )}`}
                    >
                      {aiAnalysis.priority} Priority • {aiAnalysis.priority_score}/100
                    </span>
                  </div>
                  <p className="text-[11px] leading-relaxed text-slate-300">
                    {aiAnalysis.reasoning}
                  </p>
                  {aiAnalysis.tags.length > 0 && (
                    <div className="flex flex-wrap gap-1">
                      {aiAnalysis.tags.map((tag) => (
                        <span
                          key={tag}
                          className="rounded-md bg-slate-800 px-2 py-0.5 text-[10px] text-slate-300"
                        >
                          #{tag}
                        </span>
                      ))}
                    </div>
                  )}

                  {/* Duplicate Complaint Detection Alert */}
                  {aiAnalysis.potential_duplicates.length > 0 && (
                    <div className="mt-2 rounded-xl border border-amber-500/40 bg-amber-500/10 p-3">
                      <div className="flex items-center gap-1.5 text-xs font-bold text-amber-300">
                        <AlertTriangle className="h-4 w-4" />
                        Potential Duplicate Reports Detected Nearby
                      </div>
                      <p className="mt-0.5 text-[11px] text-amber-100/80">
                        Endorse an existing report to boost its priority, or link yours as corroborating evidence.
                      </p>
                      <div className="mt-2 space-y-2">
                        {aiAnalysis.potential_duplicates.slice(0, 2).map((dup: DuplicateCandidate) => (
                          <div
                            key={dup.issue_id}
                            className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 rounded-lg border border-amber-500/20 bg-slate-950/80 p-2"
                          >
                            <div className="min-w-0">
                              <div className="flex items-center gap-1.5 text-[11px] font-semibold text-white">
                                <span className="font-mono text-cyan-400">{dup.tracking_code}</span>
                                <span className="truncate">{dup.title}</span>
                              </div>
                              <div className="text-[10px] text-slate-400">
                                {Math.round(dup.combined_match_score * 100)}% match •{" "}
                                {Math.round(dup.distance_meters)}m away • {dup.status}
                              </div>
                            </div>
                            <div className="flex items-center gap-1.5 shrink-0">
                              <button
                                type="button"
                                onClick={async () => {
                                  if (!user) {
                                    onRequireAuth();
                                    return;
                                  }
                                  await onUpvoteDuplicate(dup.issue_id);
                                  onClose();
                                }}
                                className="inline-flex items-center gap-1 rounded-lg bg-emerald-600/20 border border-emerald-500/40 px-2.5 py-1 text-[11px] font-semibold text-emerald-300 hover:bg-emerald-600/30"
                              >
                                <ThumbsUp className="h-3 w-3" />
                                Me Too ({dup.upvotes_count})
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  setDuplicateOfId(
                                    duplicateOfId === dup.issue_id ? null : dup.issue_id
                                  )
                                }
                                className={`rounded-lg border px-2 py-1 text-[11px] font-semibold ${
                                  duplicateOfId === dup.issue_id
                                    ? "border-amber-400 bg-amber-500 text-slate-950"
                                    : "border-slate-700 bg-slate-800 text-slate-300"
                                }`}
                              >
                                {duplicateOfId === dup.issue_id ? "Linked" : "Link"}
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              ) : (
                <p className="mt-2 text-[11px] text-slate-500">
                  Start typing a description (10+ characters) to activate live AI classification and duplicate checking.
                </p>
              )}
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-300">
                Manual Category Override (Optional)
              </label>
              <select
                value={categoryOverride}
                onChange={(e) => setCategoryOverride(e.target.value)}
                className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white focus:border-cyan-500 focus:outline-none"
              >
                <option value="">Auto-detect via CivicPulse AI</option>
                {CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Right Column: Interactive Location Picker */}
          <div className="lg:col-span-5 space-y-3">
            <div className="flex items-center justify-between">
              <label className="flex items-center gap-1.5 text-xs font-semibold text-slate-300">
                <MapPin className="h-3.5 w-3.5 text-cyan-400" />
                Pin Exact Issue Location
              </label>
              <button
                type="button"
                onClick={useMyLocation}
                className="inline-flex items-center gap-1 rounded-lg border border-cyan-500/30 bg-cyan-500/10 px-2.5 py-1 text-[11px] font-semibold text-cyan-300 hover:bg-cyan-500/20"
              >
                <LocateFixed className="h-3.5 w-3.5" />
                Use GPS
              </button>
            </div>

            {/* Quick Presets */}
            <div className="flex flex-wrap gap-1.5">
              {PRESET_LOCATIONS.map((preset) => (
                <button
                  key={preset.label}
                  type="button"
                  onClick={() => {
                    setLatitude(preset.lat);
                    setLongitude(preset.lng);
                    setAddress(preset.address);
                    setNeighborhood(preset.neighborhood);
                  }}
                  className="rounded-lg border border-slate-700 bg-slate-950 px-2 py-1 text-[10px] text-slate-300 hover:border-cyan-500/50 hover:text-cyan-300"
                >
                  {preset.label}
                </button>
              ))}
            </div>

            <CivicMap
              pickerMode
              heightClass="h-[250px]"
              selectedLat={latitude}
              selectedLng={longitude}
              onPickLocation={(lat, lng) => {
                setLatitude(lat);
                setLongitude(lng);
              }}
            />
            <p className="text-[11px] text-slate-400">
              Click anywhere on the map or drag the cyan marker. Selected:{" "}
              <span className="font-mono text-cyan-300">
                {latitude.toFixed(4)}, {longitude.toFixed(4)}
              </span>
            </p>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-300">
                Street Address / Landmark *
              </label>
              <input
                type="text"
                required
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                placeholder="123 Main Street near Crosswalk"
                className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white focus:border-cyan-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-300">
                Neighborhood / District
              </label>
              <input
                type="text"
                value={neighborhood}
                onChange={(e) => setNeighborhood(e.target.value)}
                placeholder="Downtown Civic District"
                className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white focus:border-cyan-500 focus:outline-none"
              />
            </div>

            {error && (
              <div className="rounded-xl border border-rose-500/40 bg-rose-500/10 px-3 py-2 text-xs text-rose-300">
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="mt-2 flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-blue-600 to-cyan-500 py-3 text-sm font-bold text-white shadow-lg shadow-blue-600/25 transition hover:brightness-110 disabled:opacity-50"
            >
              <CheckCircle2 className="h-4 w-4" />
              {submitting ? "Submitting & Running AI Triage..." : "Submit Civic Report"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
