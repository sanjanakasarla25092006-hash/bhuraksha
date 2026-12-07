"use client";

import { useState } from "react";
import { Satellite, Compass, Grid, ZoomIn, ZoomOut, Lock } from "lucide-react";

function parseGeo(geo: string): { lat: number; lng: number } {
  const parts = geo.split(",").map((s) => Number(s.trim()));
  const lat = Number.isFinite(parts[0]) && parts[0] !== 0 ? parts[0] : 17.75;
  const lng = Number.isFinite(parts[1]) && parts[1] !== 0 ? parts[1] : 78.05;
  return { lat, lng };
}

function latLngToPixelGrid(lat: number, lng: number, zoom: number) {
  const n = 2 ** zoom;
  const xExact = ((lng + 180) / 360) * n;
  const latRad = (lat * Math.PI) / 180;
  const yExact =
    ((1 - Math.log(Math.tan(latRad) + 1 / Math.cos(latRad)) / Math.PI) / 2) * n;
  const cx = Math.floor(xExact);
  const cy = Math.floor(yExact);
  const offX = (xExact - cx) * 256;
  const offY = (yExact - cy) * 256;

  const tiles: Array<{ x: number; y: number; dx: number; dy: number }> = [];
  for (let dy = -1; dy <= 1; dy++) {
    for (let dx = -1; dx <= 1; dx++) {
      tiles.push({ x: cx + dx, y: cy + dy, dx, dy });
    }
  }

  return { tiles, offX, offY };
}

export function ParcelSatellitePreview({
  geo,
  surveyNumber,
  area,
  status = "Active",
  flagged = false,
  lienActive = false,
  heightClass = "h-48",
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
  const [provider, setProvider] = useState<"google" | "esri" | "fallback">("google");
  const [zoom, setZoom] = useState<16 | 18>(18);
  const [showGrid, setShowGrid] = useState(false);
  const { lat, lng } = parseGeo(geo);
  const { tiles, offX, offY } = latLngToPixelGrid(lat, lng, zoom);

  const stroke = flagged
    ? "#EF4444"
    : lienActive
    ? "#F97316"
    : status === "InTransfer"
    ? "#F59E0B"
    : "#22C55E";
  const fill = flagged
    ? "rgba(239, 68, 68, 0.22)"
    : lienActive
    ? "rgba(249, 115, 22, 0.22)"
    : status === "InTransfer"
    ? "rgba(245, 158, 11, 0.22)"
    : "rgba(34, 197, 94, 0.20)";

  const sideFt = area && area > 0 ? Math.round(Math.sqrt(area)) : 90;
  const half = zoom === 18 ? 15 : 9;

  const getTileSrc = (x: number, y: number) => {
    if (provider === "google") {
      const s = Math.abs(x + y) % 4;
      return `https://mt${s}.google.com/vt/lyrs=y&hl=en&x=${x}&y=${y}&z=${zoom}`;
    }
    return `https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/${zoom}/${y}/${x}`;
  };

  return (
    <div
      className={`relative w-full ${heightClass} overflow-hidden bg-slate-900 select-none`}
    >
      {provider !== "fallback" ? (
        <div
          className="absolute transition-transform duration-500 group-hover:scale-105"
          style={{
            width: 768,
            height: 768,
            left: "50%",
            top: "50%",
            marginLeft: -(256 + offX),
            marginTop: -(256 + offY),
          }}
        >
          {tiles.map((t) => (
            <img
              key={`${provider}-${zoom}-${t.x}-${t.y}`}
              src={getTileSrc(t.x, t.y)}
              alt={`Satellite imagery for Survey ${surveyNumber}`}
              onError={() => {
                if (provider === "google") setProvider("esri");
                else setProvider("fallback");
              }}
              style={{
                position: "absolute",
                left: (t.dx + 1) * 256,
                top: (t.dy + 1) * 256,
                width: 256,
                height: 256,
                maxWidth: "none",
              }}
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

      {showGrid && (
        <div
          className="absolute inset-0 pointer-events-none opacity-25"
          style={{
            backgroundImage:
              "linear-gradient(to right, rgba(255,255,255,0.4) 1px, transparent 1px), linear-gradient(to bottom, rgba(255,255,255,0.4) 1px, transparent 1px)",
            backgroundSize: "36px 36px",
          }}
        />
      )}

      {/* Light edge-only gradient so telemetry text stays readable while keeping imagery bright & clear */}
      <div className="absolute inset-x-0 bottom-0 h-12 bg-gradient-to-t from-slate-950/80 to-transparent pointer-events-none" />

      {/* Centered cadastral plot polygon + 4 corner survey pegs */}
      <svg
        viewBox="0 0 100 100"
        preserveAspectRatio="none"
        className="absolute inset-0 w-full h-full pointer-events-none"
        aria-hidden="true"
      >
        <polygon
          points={`${50 - half},${50 - half} ${50 + half + 2},${50 - half + 2} ${50 + half - 1},${50 + half + 2} ${50 - half - 2},${50 + half}`}
          fill={fill}
          stroke={stroke}
          strokeWidth="1.5"
          strokeLinejoin="round"
        />
        {[
          [50 - half, 50 - half],
          [50 + half + 2, 50 - half + 2],
          [50 + half - 1, 50 + half + 2],
          [50 - half - 2, 50 + half],
        ].map(([cx, cy], idx) => (
          <circle key={idx} cx={cx} cy={cy} r="1.6" fill="#ffffff" stroke={stroke} strokeWidth="0.9" />
        ))}
        <circle cx={50} cy={50} r="1.6" fill={stroke} />
      </svg>

      {/* Top HUD */}
      <div className="absolute top-2.5 left-2.5 right-2.5 flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 px-2 py-0.5 rounded bg-slate-950/75 backdrop-blur-sm border border-white/20 text-[10px] font-mono text-white">
          <Satellite className="w-3 h-3 text-gov-saffron" />
          <span>HD SATELLITE · Z{zoom}</span>
        </div>

        <div className="flex items-center gap-1.5">
          {lienActive && (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-orange-600/90 text-white text-[10px] font-mono font-bold">
              <Lock className="w-2.5 h-2.5" /> LIEN LOCKED
            </span>
          )}
          {interactive && (
            <div className="flex items-center gap-1 bg-slate-950/75 rounded border border-white/20 px-1 py-0.5">
              <button
                type="button"
                onClick={(e) => {
                  e.preventDefault();
                  setZoom(zoom === 18 ? 16 : 18);
                }}
                className="text-[10px] font-mono text-white px-1.5 py-0.5 hover:bg-white/10 rounded inline-flex items-center gap-1"
                title="Toggle Satellite Zoom"
              >
                {zoom === 18 ? <ZoomOut className="w-3 h-3" /> : <ZoomIn className="w-3 h-3" />}
                {zoom === 18 ? "Area" : "HD Plot"}
              </button>
              <button
                type="button"
                onClick={(e) => {
                  e.preventDefault();
                  setShowGrid(!showGrid);
                }}
                className={`text-[10px] font-mono px-1.5 py-0.5 rounded inline-flex items-center gap-1 ${
                  showGrid ? "bg-white/20 text-white" : "text-white/75 hover:bg-white/10"
                }`}
                title="Toggle Survey Grid"
              >
                <Grid className="w-3 h-3" />
              </button>
            </div>
          )}
          <div className="hidden sm:flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-slate-950/70 text-[10px] font-mono text-white/90 border border-white/20">
            <Compass className="w-3 h-3 text-cyan-400" />
            <span>N</span>
          </div>
        </div>
      </div>

      {/* Bottom Telemetry HUD */}
      <div className="absolute bottom-2 left-2.5 right-2.5 flex items-center justify-between text-[10px] font-mono text-white">
        <span className="truncate drop-shadow">
          Survey {surveyNumber} · ~{sideFt}×{sideFt} ft
        </span>
        <span className="flex items-center gap-2 shrink-0 drop-shadow">
          <span className="hidden sm:inline-block border-b-2 border-white/90 px-1 text-[9px]">
            {zoom === 18 ? "25m" : "100m"}
          </span>
          <span>
            {lat.toFixed(4)}°N, {lng.toFixed(4)}°E
          </span>
        </span>
      </div>
    </div>
  );
}
