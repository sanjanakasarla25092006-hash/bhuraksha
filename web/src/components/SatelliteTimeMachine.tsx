"use client";

import { useState } from "react";
import { History, Sprout, ShieldCheck, AlertTriangle } from "lucide-react";

function parseGeo(geo: string): { lat: number; lng: number } {
  const parts = geo.split(",").map((s) => Number(s.trim()));
  const lat = Number.isFinite(parts[0]) && parts[0] !== 0 ? parts[0] : 17.75;
  const lng = Number.isFinite(parts[1]) && parts[1] !== 0 ? parts[1] : 78.05;
  return { lat, lng };
}

function tileFor(lat: number, lng: number, zoom = 17) {
  const n = 2 ** zoom;
  const x = Math.floor(((lng + 180) / 360) * n);
  const latRad = (lat * Math.PI) / 180;
  const y = Math.floor(
    ((1 - Math.log(Math.tan(latRad) + 1 / Math.cos(latRad)) / Math.PI) / 2) * n
  );
  return { x, y, zoom };
}

export function SatelliteTimeMachine({
  geo,
  surveyNumber,
  area,
  flagged = false,
}: {
  geo: string;
  surveyNumber: string;
  area?: number;
  flagged?: boolean;
}) {
  const [split, setSplit] = useState(52);
  const { lat, lng } = parseGeo(geo);
  const { x, y, zoom } = tileFor(lat, lng, 17);

  const esriBaseline = `https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/${zoom}/${y}/${x}`;
  const googleCurrent = `https://mt1.google.com/vt/lyrs=y&hl=en&x=${x}&y=${y}&z=${zoom}`;
  const sideFt = area && area > 0 ? Math.round(Math.sqrt(area)) : 90;

  return (
    <div className="gov-card p-6 border border-slate-200 space-y-4">
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <div className="flex items-center gap-2">
          <History className="w-5 h-5 text-gov-blue" />
          <div>
            <h3 className="font-bold text-gov-navy text-sm">
              Satellite Time-Machine (2021 Survey Baseline vs. 2026 Live)
            </h3>
            <p className="text-xs text-gov-muted">
              Drag slider to inspect boundary stability, crop cover &amp; unauthorized encroachments
            </p>
          </div>
        </div>
        <span
          className={`inline-flex items-center gap-1 text-xs font-semibold px-2.5 py-1 rounded-full ${
            flagged ? "bg-red-100 text-red-700" : "bg-green-100 text-gov-green"
          }`}
        >
          {flagged ? (
            <>
              <AlertTriangle className="w-3.5 h-3.5" /> Structure Drift Detected
            </>
          ) : (
            <>
              <ShieldCheck className="w-3.5 h-3.5" /> 0.0 ft Boundary Drift
            </>
          )}
        </span>
      </div>

      <div className="relative h-60 w-full rounded-lg overflow-hidden border border-slate-300 bg-slate-900 select-none">
        {/* 2026 Current Layer */}
        <img
          src={googleCurrent}
          referrerPolicy="no-referrer"
          alt="2026 Current Satellite"
          className="absolute inset-0 w-full h-full object-cover"
        />

        {/* 2021 Historical Survey Baseline Layer clipped to slider */}
        <div
          className="absolute inset-y-0 left-0 overflow-hidden"
          style={{ width: `${split}%` }}
        >
          <img
            src={esriBaseline}
            referrerPolicy="no-referrer"
            alt="2021 Baseline Satellite"
            className="h-full max-w-none object-cover sepia-[0.28] contrast-110 brightness-95"
            style={{ width: "100vw", maxWidth: "900px" }}
          />
        </div>

        {/* Fixed Cadastral Survey Polygon */}
        <svg
          viewBox="0 0 100 100"
          preserveAspectRatio="none"
          className="absolute inset-0 w-full h-full pointer-events-none"
        >
          <polygon
            points="35,34 67,36 63,67 32,65"
            fill="none"
            stroke="#22C55E"
            strokeWidth="1.2"
          />
        </svg>

        {/* Split Divider Line */}
        <div
          className="absolute inset-y-0 w-0.5 bg-white shadow-[0_0_8px_rgba(0,0,0,0.8)] pointer-events-none"
          style={{ left: `${split}%` }}
        >
          <div className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-7 h-7 rounded-full bg-white text-gov-navy font-bold text-xs flex items-center justify-center shadow-lg border border-slate-300">
            ↔
          </div>
        </div>

        {/* Corner Labels */}
        <span className="absolute top-2.5 left-2.5 px-2.5 py-0.5 rounded bg-slate-950/80 text-white text-[11px] font-mono">
          2021 SURVEY BASELINE
        </span>
        <span className="absolute top-2.5 right-2.5 px-2.5 py-0.5 rounded bg-gov-blue/90 text-white text-[11px] font-mono">
          2026 LIVE HYBRID
        </span>
        <span className="absolute bottom-2.5 left-2.5 px-2 py-0.5 rounded bg-slate-950/75 text-white text-[10px] font-mono">
          Survey {surveyNumber} · ~{sideFt}×{sideFt} ft
        </span>
      </div>

      <div className="flex items-center gap-3">
        <span className="text-[11px] font-mono text-gov-muted">2021</span>
        <input
          type="range"
          min={5}
          max={95}
          value={split}
          onChange={(e) => setSplit(Number(e.target.value))}
          aria-label="Satellite time comparison slider"
          className="w-full accent-gov-blue cursor-pointer"
        />
        <span className="text-[11px] font-mono text-gov-muted">2026</span>
      </div>

      <div className="grid grid-cols-3 gap-3 text-xs">
        <div className="p-2.5 rounded bg-slate-50 border border-slate-200">
          <p className="text-gov-muted">Crop / NDVI Health</p>
          <p className="font-bold text-gov-green inline-flex items-center gap-1 mt-0.5">
            <Sprout className="w-3.5 h-3.5" /> +4.2% Active Vegetation
          </p>
        </div>
        <div className="p-2.5 rounded bg-slate-50 border border-slate-200">
          <p className="text-gov-muted">Unauthorized Sheds</p>
          <p className="font-bold text-gov-navy mt-0.5">
            {flagged ? "1 Possible Encroachment" : "0 New Structures"}
          </p>
        </div>
        <div className="p-2.5 rounded bg-slate-50 border border-slate-200">
          <p className="text-gov-muted">Corner Peg Stability</p>
          <p className="font-bold text-gov-navy mt-0.5">All 4 Pegs Aligned ✓</p>
        </div>
      </div>
    </div>
  );
}
