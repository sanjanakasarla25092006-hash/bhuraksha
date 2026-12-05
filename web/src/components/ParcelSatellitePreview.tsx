"use client";

import { useState } from "react";
import { Satellite } from "lucide-react";

function parseGeo(geo: string): { lat: number; lng: number } {
  const parts = geo.split(",").map((s) => Number(s.trim()));
  const lat = Number.isFinite(parts[0]) && parts[0] !== 0 ? parts[0] : 17.75;
  const lng = Number.isFinite(parts[1]) && parts[1] !== 0 ? parts[1] : 78.05;
  return { lat, lng };
}

function latLngToTile(lat: number, lng: number, zoom: number) {
  const n = 2 ** zoom;
  const xExact = ((lng + 180) / 360) * n;
  const latRad = (lat * Math.PI) / 180;
  const yExact =
    ((1 - Math.log(Math.tan(latRad) + 1 / Math.cos(latRad)) / Math.PI) / 2) * n;
  const x = Math.floor(xExact);
  const y = Math.floor(yExact);
  const xPct = Math.min(82, Math.max(18, (xExact - x) * 100));
  const yPct = Math.min(78, Math.max(22, (yExact - y) * 100));
  return { x, y, xPct, yPct };
}

export function ParcelSatellitePreview({
  geo,
  surveyNumber,
  status = "Active",
  flagged = false,
  heightClass = "h-40",
}: {
  geo: string;
  surveyNumber: string;
  status?: string;
  flagged?: boolean;
  heightClass?: string;
}) {
  const [imgError, setImgError] = useState(false);
  const { lat, lng } = parseGeo(geo);
  const zoom = 15;
  const { x, y, xPct, yPct } = latLngToTile(lat, lng, zoom);
  const tileUrl = `https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/${zoom}/${y}/${x}`;

  const stroke = flagged
    ? "#EF4444"
    : status === "InTransfer"
    ? "#F59E0B"
    : "#22C55E";
  const fill = flagged
    ? "rgba(239, 68, 68, 0.28)"
    : status === "InTransfer"
    ? "rgba(245, 158, 11, 0.28)"
    : "rgba(34, 197, 94, 0.28)";

  return (
    <div
      className={`relative w-full ${heightClass} overflow-hidden rounded-t-card bg-slate-900 select-none`}
    >
      {!imgError ? (
        <img
          src={tileUrl}
          alt={`Satellite imagery for Survey ${surveyNumber}`}
          onError={() => setImgError(true)}
          className="w-full h-full object-cover scale-110 transition-transform duration-500 group-hover:scale-125"
          loading="lazy"
        />
      ) : (
        <div
          className="w-full h-full opacity-50"
          style={{
            backgroundImage:
              "radial-gradient(circle at 30% 40%, #1e3a8a 0%, #0f172a 70%), linear-gradient(to right, rgba(255,255,255,0.06) 1px, transparent 1px), linear-gradient(to bottom, rgba(255,255,255,0.06) 1px, transparent 1px)",
            backgroundSize: "100% 100%, 24px 24px, 24px 24px",
          }}
        />
      )}

      {/* Subtle contrast vignette */}
      <div className="absolute inset-0 bg-gradient-to-t from-slate-950/80 via-slate-950/15 to-slate-950/40 pointer-events-none" />

      {/* Parcel boundary polygon overlay */}
      <svg
        viewBox="0 0 100 100"
        preserveAspectRatio="none"
        className="absolute inset-0 w-full h-full pointer-events-none"
        aria-hidden="true"
      >
        <polygon
          points={`${xPct - 11},${yPct - 12} ${xPct + 12},${yPct - 9} ${xPct + 9},${yPct + 13} ${xPct - 12},${yPct + 10}`}
          fill={fill}
          stroke={stroke}
          strokeWidth="1.6"
          strokeLinejoin="round"
        />
        <circle cx={xPct} cy={yPct} r="2.2" fill={stroke} />
      </svg>

      {/* Top badge */}
      <div className="absolute top-2.5 left-2.5 flex items-center gap-1.5 px-2 py-0.5 rounded bg-slate-950/75 backdrop-blur-sm border border-white/15 text-[10px] font-mono text-white">
        <Satellite className="w-3 h-3 text-gov-saffron" />
        <span>SATELLITE · GIS</span>
      </div>

      {/* Bottom coordinate HUD */}
      <div className="absolute bottom-2 left-2.5 right-2.5 flex items-center justify-between text-[10px] font-mono text-white/90">
        <span className="truncate">Survey {surveyNumber}</span>
        <span>
          {lat.toFixed(2)}°N, {lng.toFixed(2)}°E
        </span>
      </div>
    </div>
  );
}
