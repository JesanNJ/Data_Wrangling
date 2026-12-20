"use client";

import React, { useEffect, useRef, useState } from "react";
import type { Issue } from "@/lib/types";
import { priorityColorHex } from "@/lib/badges";

interface CivicMapProps {
  issues?: Issue[];
  heightClass?: string;
  pickerMode?: boolean;
  selectedLat?: number;
  selectedLng?: number;
  onPickLocation?: (lat: number, lng: number) => void;
  onSelectIssue?: (issue: Issue) => void;
}

export function CivicMap({
  issues = [],
  heightClass = "h-[520px]",
  pickerMode = false,
  selectedLat = 37.7749,
  selectedLng = -122.4194,
  onPickLocation,
  onSelectIssue,
}: CivicMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<import("leaflet").Map | null>(null);
  const markersLayerRef = useRef<import("leaflet").LayerGroup | null>(null);
  const pickerMarkerRef = useRef<import("leaflet").Marker | null>(null);
  const [mapReady, setMapReady] = useState(false);

  useEffect(() => {
    let cancelled = false;

    const initMap = async () => {
      if (!containerRef.current || mapRef.current) return;
      const L = (await import("leaflet")).default;
      if (cancelled || !containerRef.current) return;

      const centerLat = pickerMode
        ? selectedLat
        : issues[0]?.latitude ?? 37.7749;
      const centerLng = pickerMode
        ? selectedLng
        : issues[0]?.longitude ?? -122.4194;

      const map = L.map(containerRef.current, {
        center: [centerLat, centerLng],
        zoom: pickerMode ? 14 : 13,
        zoomControl: true,
      });

      L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
        attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
        maxZoom: 19,
      }).addTo(map);

      const layerGroup = L.layerGroup().addTo(map);
      mapRef.current = map;
      markersLayerRef.current = layerGroup;
      setTimeout(() => map.invalidateSize(), 100);
      setMapReady(true);

      if (pickerMode) {
        const pinIcon = L.divIcon({
          className: "custom-picker-pin",
          html: `<div style="width:22px;height:22px;border-radius:9999px;background:#06b6d4;border:3px solid #ffffff;box-shadow:0 0 16px rgba(6,182,212,0.8);"></div>`,
          iconSize: [22, 22],
          iconAnchor: [11, 11],
        });
        const marker = L.marker([selectedLat, selectedLng], { icon: pinIcon, draggable: true }).addTo(map);
        marker.on("dragend", () => {
          const pos = marker.getLatLng();
          onPickLocation?.(Number(pos.lat.toFixed(6)), Number(pos.lng.toFixed(6)));
        });
        pickerMarkerRef.current = marker;

        map.on("click", (e: import("leaflet").LeafletMouseEvent) => {
          const lat = Number(e.latlng.lat.toFixed(6));
          const lng = Number(e.latlng.lng.toFixed(6));
          marker.setLatLng([lat, lng]);
          onPickLocation?.(lat, lng);
        });
      }
    };

    initMap();

    return () => {
      cancelled = true;
      setMapReady(false);
      if (mapRef.current) {
        mapRef.current.remove();
        mapRef.current = null;
        markersLayerRef.current = null;
        pickerMarkerRef.current = null;
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pickerMode]);

  // Sync picker coordinates when geolocation or preset updates
  useEffect(() => {
    if (pickerMode && mapRef.current && pickerMarkerRef.current) {
      pickerMarkerRef.current.setLatLng([selectedLat, selectedLng]);
      mapRef.current.panTo([selectedLat, selectedLng]);
    }
  }, [pickerMode, selectedLat, selectedLng]);

  // Render issue markers
  useEffect(() => {
    if (pickerMode) return;
    let active = true;

    const renderMarkers = async () => {
      const map = mapRef.current;
      const layer = markersLayerRef.current;
      if (!map || !layer) return;
      const L = (await import("leaflet")).default;
      if (!active) return;

      layer.clearLayers();
      const bounds: [number, number][] = [];

      issues.forEach((issue) => {
        const color = priorityColorHex(issue.priority, issue.status);
        const isCritical = issue.priority === "Critical" && issue.status !== "Resolved";
        const icon = L.divIcon({
          className: "civic-issue-pin",
          html: `
            <div style="position:relative;width:20px;height:20px;display:flex;align-items:center;justify-content:center;">
              ${
                isCritical
                  ? `<span class="marker-pulse-ring" style="position:absolute;inset:-4px;border-radius:9999px;background:${color};"></span>`
                  : ""
              }
              <span style="position:relative;width:14px;height:14px;border-radius:9999px;background:${color};border:2.5px solid #ffffff;box-shadow:0 2px 10px rgba(0,0,0,0.6);"></span>
            </div>
          `,
          iconSize: [20, 20],
          iconAnchor: [10, 10],
        });

        const marker = L.marker([issue.latitude, issue.longitude], { icon });
        const popupEl = document.createElement("div");
        popupEl.className = "min-w-[220px] space-y-1.5 text-xs";
        popupEl.innerHTML = `
          <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;">
            <span style="font-family:monospace;font-size:11px;color:#38bdf8;font-weight:700;">${issue.tracking_code}</span>
            <span style="padding:2px 7px;border-radius:9999px;font-size:10px;font-weight:700;background:${color}22;color:${color};border:1px solid ${color}55;">${issue.priority}</span>
          </div>
          <div style="font-weight:700;color:#f8fafc;font-size:13px;line-height:1.3;">${issue.title}</div>
          <div style="color:#94a3b8;font-size:11px;">${issue.category} • ${issue.status}</div>
          <div style="color:#cbd5e1;font-size:11px;">📍 ${issue.address}</div>
          <div style="padding-top:4px;display:flex;justify-content:space-between;align-items:center;">
            <span style="color:#94a3b8;">👍 ${issue.upvotes_count} confirmations</span>
            <button id="popup-open-${issue.id}" style="background:#2563eb;color:#fff;padding:4px 10px;border-radius:8px;font-weight:600;border:none;cursor:pointer;">Inspect</button>
          </div>
        `;

        marker.bindPopup(popupEl);
        marker.on("popupopen", () => {
          const btn = document.getElementById(`popup-open-${issue.id}`);
          if (btn) {
            btn.onclick = () => onSelectIssue?.(issue);
          }
        });
        marker.addTo(layer);
        bounds.push([issue.latitude, issue.longitude]);
      });

      if (bounds.length > 1) {
        map.fitBounds(bounds, { padding: [36, 36], maxZoom: 14 });
      }
    };

    renderMarkers();
    return () => {
      active = false;
    };
  }, [issues, pickerMode, onSelectIssue, mapReady]);

  return (
    <div className="relative overflow-hidden rounded-2xl border border-slate-800 bg-slate-900">
      <div ref={containerRef} className={`w-full ${heightClass}`} />
      {!pickerMode && (
        <div className="pointer-events-none absolute bottom-3 left-3 z-[400] flex flex-wrap gap-2 rounded-xl border border-slate-700/80 bg-slate-950/85 px-3 py-1.5 text-[11px] backdrop-blur-md">
          <span className="flex items-center gap-1.5 text-rose-300">
            <span className="h-2.5 w-2.5 rounded-full bg-rose-500" /> Critical
          </span>
          <span className="flex items-center gap-1.5 text-orange-300">
            <span className="h-2.5 w-2.5 rounded-full bg-orange-500" /> High
          </span>
          <span className="flex items-center gap-1.5 text-amber-300">
            <span className="h-2.5 w-2.5 rounded-full bg-amber-500" /> Medium
          </span>
          <span className="flex items-center gap-1.5 text-emerald-300">
            <span className="h-2.5 w-2.5 rounded-full bg-emerald-500" /> Resolved
          </span>
        </div>
      )}
    </div>
  );
}
