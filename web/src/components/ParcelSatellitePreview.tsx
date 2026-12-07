"use client";

import { useState } from "react";
import { Satellite, Compass, Grid, ZoomIn, ZoomOut, Lock } from "lucide-react";

function parseGeo(geo: string): { lat: number; lng: number } {
  const parts = geo.split(",").map((s) => Number(s.trim()));
  const lat = Number.isFinite(parts[0]) && parts[0] !== 0 ? parts[0] : 17.75;
  const lng = Number.isFinite(parts[1]) && parts[1] !== 0 ? parts[1] : 78.05;
  return { lat, lng };
}

function latLngToTileMosaic(lat: number, lng: number, zoom: number) {
  const n = 2 ** zoom;
  const xExact = ((lng + 180) / 360) * n;
  const latRad = (lat * Math.PI) / 180;
  const yExact =
    ((1 - Math.log(Math.tan(latRad) + 1 / Math.cos(latRad)) / Math.PI) / 2) * n;
  const xCenter = Math.floor(xExact);
  const yCenter = Math.floor(yExact);
  const xFrac = xExact - xCenter;
  const yFrac = yExact - yCenter;

  // Build a 2x2 tile grid centered close to the point so the parcel never sits on an edge
  const xStart = xFrac < 0.5 ? xCenter - 1 : xCenter;
  const yStart = yFrac < 0.5 ? yCenter - 1 : yCenter;
  const xPct = ((xExact - xStart) / 2) * 100;
  const yPct = ((yExact - yStart) / 2) * 100;

  const tiles = [
    { x: xStart, y: yStart },
    { x: xStart + 1, y: yStart },
    { x: xStart, y: yStart + 1 },
    { x: xStart + 1, y: yStart + 1 },
  ];

  return { tiles, xPct: Math.min(78, Math.max(22, xPct)), yPct: Math.min(74, Math.max(26, yPct)) };
}

export function ParcelSatellitePreview({
  geo,
  surveyNumber,
  area,
  status = "Active",
  flagged = false,
  lienActive = false,
  heightClass = "h-44",
  interactive = false,
}: {
  geo: string;
  surveyNumber: string;
  area?: number;
  status?: string;
  flagged?: boolean;
  lienActive?: boolean;
  heightClass?: string;
  interactive?: boolean;
}) {
  const [imgError, setImgError] = useState(false);
  const [zoom, setZoom] = useState<15 | 17>(17);
  const [showGrid, setShowGrid] = useState(true);
  const { lat, lng } = parseGeo(geo);
  const { tiles, xPct, yPct } = latLngToTileMosaic(lat, lng, zoom);

  const stroke = flagged
    ? "#EF4444"
    : lienActive
    ? "#F97316"
    : status === "InTransfer"
    ? "#F59E0B"
    : "#22C55E";
  const fill = flagged
    ? "rgba(239, 68, 68, 0.25)"
    : lienActive
    ? "rgba(249, 115, 22, 0.24)"
    : status === "InTransfer"
    ? "rgba(245, 158, 11, 0.24)"
    : "rgba(34, 197, 94, 0.24)";

  const sideFt = area && area > 0 ? Math.round(Math.sqrt(area)) : 90;
  const half = zoom === 17 ? 14 : 9;

  return (
    <div
      className={`relative w-full ${heightClass} overflow-hidden bg-slate-900 select-none`}
    >
      {!imgError ? (
        <div className="grid grid-cols-2 grid-rows-2 w-full h-full transition-transform duration-500 group-hover:scale-105">
          {tiles.map((t, idx) => (
            <img
              key={`${zoom}-${t.x}-${t.y}-${idx}`}
              src={`https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/${zoom}/${t.y}/${t.x}`}
              alt={`High-res satellite tile for Survey ${surveyNumber}`}
              onError={() => setImgError(true)}
              className="w-full h-full object-cover"
              loading="lazy"
            />
          ))}
        </div>
      ) : (
        <div
          className="w-full h-full opacity-60"
          style={{
            backgroundImage:
              "radial-gradient(circle at 35% 40%, #1e3a8a 0%, #0f172a 75%), linear-gradient(to right, rgba(255,255,255,0.08) 1px, transparent 1px), linear-gradient(to bottom, rgba(255,255,255,0.08) 1px, transparent 1px)",
            backgroundSize: "100% 100%, 24px 24px, 24px 24px",
          }}
        />
      )}

      {/* Optional Survey Grid overlay */}
      {showGrid && (
        <div
          className="absolute inset-0 pointer-events-none opacity-20"
          style={{
            backgroundImage:
              "linear-gradient(to right, rgba(255,255,255,0.35) 1px, transparent 1px), linear-gradient(to bottom, rgba(255,255,255,0.35) 1px, transparent 1px)",
            backgroundSize: "36px 36px",
          }}
        />
      )}

      {/* Subtle contrast gradient */}
      <div className="absolute inset-0 bg-gradient-to-t from-slate-950/85 via-slate-950/10 to-slate-950/45 pointer-events-none" />

      {/* Cadastral polygon + 4 corner survey pegs */}
      <svg
        viewBox="0 0 100 100"
        preserveAspectRatio="none"
        className="absolute inset-0 w-full h-full pointer-events-none"
        aria-hidden="true"
      >
        <polygon
          points={`${xPct - half},${yPct - half} ${xPct + half + 2},${yPct - half + 2} ${xPct + half - 1},${yPct + half + 2} ${xPct - half - 2},${yPct + half}`}
          fill={fill}
          stroke={stroke}
          strokeWidth="1.4"
          strokeLinejoin="round"
        />
        {[
          [xPct - half, yPct - half],
          [xPct + half + 2, yPct - half + 2],
          [xPct + half - 1, yPct + half + 2],
          [xPct - half - 2, yPct + half],
        ].map(([cx, cy], idx) => (
          <circle key={idx} cx={cx} cy={cy} r="1.7" fill="#ffffff" stroke={stroke} strokeWidth="0.9" />
        ))}
        <circle cx={xPct} cy={yPct} r="1.8" fill={stroke} />
      </svg>

      {/* Top HUD */}
      <div className="absolute top-2.5 left-2.5 right-2.5 flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 px-2 py-0.5 rounded bg-slate-950/80 backdrop-blur-sm border border-white/15 text-[10px] font-mono text-white">
          <Satellite className="w-3 h-3 text-gov-saffron" />
          <span>GIS Z{zoom} · CADASTRAL</span>
        </div>

        <div className="flex items-center gap-1.5">
          {lienActive && (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-orange-600/90 text-white text-[10px] font-mono font-bold">
              <Lock className="w-2.5 h-2.5" /> LIEN LOCKED
            </span>
          )}
          {interactive && (
            <div className="flex items-center gap-1 bg-slate-950/80 rounded border border-white/15 px-1 py-0.5">
              <button
                type="button"
                onClick={(e) => {
                  e.preventDefault();
                  setZoom(zoom === 17 ? 15 : 17);
                }}
                className="text-[10px] font-mono text-white px-1.5 py-0.5 hover:bg-white/10 rounded inline-flex items-center gap-1"
                title="Toggle Satellite Zoom"
              >
                {zoom === 17 ? <ZoomOut className="w-3 h-3" /> : <ZoomIn className="w-3 h-3" />}
                {zoom === 17 ? "Area" : "Parcel"}
              </button>
              <button
                type="button"
                onClick={(e) => {
                  e.preventDefault();
                  setShowGrid(!showGrid);
                }}
                className={`text-[10px] font-mono px-1.5 py-0.5 rounded inline-flex items-center gap-1 ${
                  showGrid ? "bg-white/20 text-white" : "text-white/70 hover:bg-white/10"
                }`}
                title="Toggle Survey Grid"
              >
                <Grid className="w-3 h-3" />
              </button>
            </div>
          )}
          <div className="hidden sm:flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-slate-950/75 text-[10px] font-mono text-white/90 border border-white/15">
            <Compass className="w-3 h-3 text-cyan-400" />
            <span>N</span>
          </div>
        </div>
      </div>

      {/* Bottom Telemetry HUD */}
      <div className="absolute bottom-2 left-2.5 right-2.5 flex items-center justify-between text-[10px] font-mono text-white/95">
        <span className="truncate">
          Survey {surveyNumber} · ~{sideFt}×{sideFt} ft
        </span>
        <span className="flex items-center gap-2 shrink-0">
          <span className="hidden sm:inline-block border-b-2 border-white/80 px-1 text-[9px]">
            {zoom === 17 ? "50m" : "200m"}
          </span>
          <span>
            {lat.toFixed(4)}°N, {lng.toFixed(4)}°E
          </span>
        </span>
      </div>
    </div>
  );
}
