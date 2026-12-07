"use client";

import { useState } from "react";
import { Satellite, Compass, Grid, ZoomIn, ZoomOut, Lock, ShieldAlert, Gavel } from "lucide-react";
import type { GpsUserDot } from "./GpsBoundaryChecker";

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
  freezeActive = false,
  courtStayActive = false,
  userDot = null,
  heightClass = "h-48",
  interactive = false,
}: {
  geo: string;
  surveyNumber: string;
  area?: number;
  status?: string;
  flagged?: boolean;
  lienActive?: boolean;
  freezeActive?: boolean;
  courtStayActive?: boolean;
  userDot?: GpsUserDot | null;
  heightClass?: string;
  interactive?: boolean;
}) {
  const [provider, setProvider] = useState<"google" | "esri" | "fallback">("google");
  const [zoom, setZoom] = useState<16 | 17>(17);
  const [showGrid, setShowGrid] = useState(false);
  const { lat, lng } = parseGeo(geo);
  const { tiles, offX, offY } = latLngToPixelGrid(lat, lng, zoom);

  const stroke = flagged || courtStayActive
    ? "#EF4444"
    : freezeActive
    ? "#2563EB"
    : lienActive
    ? "#F97316"
    : status === "InTransfer"
    ? "#F59E0B"
    : "#22C55E";
  const fill = flagged || courtStayActive
    ? "rgba(239, 68, 68, 0.22)"
    : freezeActive
    ? "rgba(37, 99, 235, 0.22)"
    : lienActive
    ? "rgba(249, 115, 22, 0.22)"
    : status === "InTransfer"
    ? "rgba(245, 158, 11, 0.22)"
    : "rgba(34, 197, 94, 0.18)";

  const sideFt = area && area > 0 ? Math.round(Math.sqrt(area)) : 90;
  const half = zoom === 17 ? 15 : 10;

  // Main cadastral polygon vertices around center (50, 50)
  const p1 = [50 - half, 50 - half];
  const p2 = [50 + half + 3, 50 - half + 2];
  const p3 = [50 + half - 1, 50 + half + 3];
  const p4 = [50 - half - 3, 50 + half + 1];
  const mainPoly = `${p1[0]},${p1[1]} ${p2[0]},${p2[1]} ${p3[0]},${p3[1]} ${p4[0]},${p4[1]}`;

  // Inner setback dashed polygon
  const inset = 2.4;
  const innerPoly = `${p1[0] + inset},${p1[1] + inset} ${p2[0] - inset},${p2[1] + inset} ${p3[0] - inset},${p3[1] - inset} ${p4[0] + inset},${p4[1] - inset}`;

  const getTileSrc = (x: number, y: number) => {
    if (provider === "google") {
      const s = Math.abs(x + y) % 4;
      return `https://mt${s}.google.com/vt/lyrs=y&hl=en&x=${x}&y=${y}&z=${zoom}`;
    }
    return `https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/${zoom}/${y}/${x}`;
  };

  return (
    <div
      className={`relative w-full ${heightClass} overflow-hidden bg-slate-900 select-none ring-1 ring-inset ring-white/15`}
    >
      {provider !== "fallback" ? (
        <div
          className="absolute transition-transform duration-700 ease-out group-hover:scale-105"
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
              referrerPolicy="no-referrer"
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
              "linear-gradient(to right, rgba(255,255,255,0.45) 1px, transparent 1px), linear-gradient(to bottom, rgba(255,255,255,0.45) 1px, transparent 1px)",
            backgroundSize: "32px 32px",
          }}
        />
      )}

      {/* Clean edge-only vignette for HUD legibility, keeping center satellite crystal clear */}
      <div className="absolute inset-x-0 top-0 h-11 bg-gradient-to-b from-slate-950/60 to-transparent pointer-events-none" />
      <div className="absolute inset-x-0 bottom-0 h-12 bg-gradient-to-t from-slate-950/85 to-transparent pointer-events-none" />

      {/* Cadastral Plot Borders + Adjacent Parcel Context */}
      <svg
        viewBox="0 0 100 100"
        preserveAspectRatio="none"
        className="absolute inset-0 w-full h-full pointer-events-none"
        aria-hidden="true"
      >
        {/* Faint adjacent parcel lines for real cadastral survey look */}
        <polygon
          points={`${p1[0] - 24},${p1[1] - 2} ${p1[0]},${p1[1]} ${p4[0]},${p4[1]} ${p4[0] - 22},${p4[1] + 2}`}
          fill="none"
          stroke="rgba(255,255,255,0.32)"
          strokeWidth="0.6"
          strokeDasharray="1.8 1.5"
        />
        <polygon
          points={`${p2[0]},${p2[1]} ${p2[0] + 24},${p2[1] - 3} ${p3[0] + 25},${p3[1] + 1} ${p3[0]},${p3[1]}`}
          fill="none"
          stroke="rgba(255,255,255,0.32)"
          strokeWidth="0.6"
          strokeDasharray="1.8 1.5"
        />

        {/* Outer crisp white border halo */}
        <polygon
          points={mainPoly}
          fill="none"
          stroke="rgba(255,255,255,0.9)"
          strokeWidth="2.4"
          strokeLinejoin="round"
        />

        {/* Primary status border + translucent fill */}
        <polygon
          points={mainPoly}
          fill={fill}
          stroke={stroke}
          strokeWidth="1.35"
          strokeLinejoin="round"
        />

        {/* Inner dashed survey setback line */}
        <polygon
          points={innerPoly}
          fill="none"
          stroke="rgba(255,255,255,0.65)"
          strokeWidth="0.55"
          strokeDasharray="1.5 1.5"
          strokeLinejoin="round"
        />

        {/* 4 Corner Survey Boundary Pegs */}
        {[p1, p2, p3, p4].map(([cx, cy], idx) => (
          <g key={idx}>
            <circle cx={cx} cy={cy} r="2.1" fill="#ffffff" stroke={stroke} strokeWidth="1" />
          </g>
        ))}

        {/* Center GPS Target Reticle */}
        <circle cx={50} cy={50} r="3.4" fill="none" stroke="rgba(255,255,255,0.75)" strokeWidth="0.6" />
        <circle cx={50} cy={50} r="1.4" fill={stroke} />

        {/* Live User GPS Dot when Boundary Checker active */}
        {userDot && (
          <g>
            <circle
              cx={50 + userDot.dxPct}
              cy={50 + userDot.dyPct}
              r="5.2"
              fill={userDot.inside ? "rgba(56,189,248,0.35)" : "rgba(239,68,68,0.35)"}
            />
            <circle
              cx={50 + userDot.dxPct}
              cy={50 + userDot.dyPct}
              r="2.4"
              fill={userDot.inside ? "#0EA5E9" : "#EF4444"}
              stroke="#FFFFFF"
              strokeWidth="1"
            />
          </g>
        )}
      </svg>

      {/* Top HUD */}
      <div className="absolute top-2.5 left-2.5 right-2.5 flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-slate-950/75 backdrop-blur-md border border-white/20 text-[10px] font-mono text-white shadow-sm">
          <Satellite className="w-3 h-3 text-gov-saffron" />
          <span>HD SATELLITE · Z{zoom}</span>
        </div>

        <div className="flex items-center gap-1.5 flex-wrap justify-end">
          {courtStayActive && (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-red-600/95 text-white text-[10px] font-mono font-bold shadow-sm">
              <Gavel className="w-2.5 h-2.5" /> COURT STAY
            </span>
          )}
          {freezeActive && (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-blue-600/95 text-white text-[10px] font-mono font-bold shadow-sm">
              <ShieldAlert className="w-2.5 h-2.5" /> OWNER FROZEN
            </span>
          )}
          {lienActive && (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-orange-600/95 text-white text-[10px] font-mono font-bold shadow-sm">
              <Lock className="w-2.5 h-2.5" /> LIEN LOCKED
            </span>
          )}
          {interactive && (
            <div className="flex items-center gap-1 bg-slate-950/75 backdrop-blur-md rounded-full border border-white/20 px-1.5 py-0.5 shadow-sm">
              <button
                type="button"
                onClick={(e) => {
                  e.preventDefault();
                  setZoom(zoom === 17 ? 16 : 17);
                }}
                className="text-[10px] font-mono text-white px-1.5 py-0.5 hover:bg-white/15 rounded-full inline-flex items-center gap-1"
                title="Toggle Satellite Zoom"
              >
                {zoom === 17 ? <ZoomOut className="w-3 h-3" /> : <ZoomIn className="w-3 h-3" />}
                {zoom === 17 ? "Wide" : "Plot"}
              </button>
              <button
                type="button"
                onClick={(e) => {
                  e.preventDefault();
                  setShowGrid(!showGrid);
                }}
                className={`text-[10px] font-mono px-1.5 py-0.5 rounded-full inline-flex items-center gap-1 ${
                  showGrid ? "bg-white/25 text-white" : "text-white/80 hover:bg-white/15"
                }`}
                title="Toggle Survey Grid"
              >
                <Grid className="w-3 h-3" />
              </button>
            </div>
          )}
          <div className="hidden sm:flex items-center gap-0.5 px-2 py-0.5 rounded-full bg-slate-950/70 backdrop-blur-md text-[10px] font-mono text-white border border-white/20">
            <Compass className="w-3 h-3 text-cyan-400" />
            <span>N</span>
          </div>
        </div>
      </div>

      {/* Bottom Telemetry HUD */}
      <div className="absolute bottom-2 left-2.5 right-2.5 flex items-center justify-between text-[10px] font-mono text-white">
        <span className="px-2 py-0.5 rounded bg-slate-950/65 backdrop-blur-sm border border-white/15 truncate">
          Survey {surveyNumber} · ~{sideFt}×{sideFt} ft
        </span>
        <span className="flex items-center gap-2 shrink-0 px-2 py-0.5 rounded bg-slate-950/65 backdrop-blur-sm border border-white/15">
          <span className="hidden sm:inline-block border-b-2 border-white/90 px-1 text-[9px]">
            {zoom === 17 ? "50m" : "100m"}
          </span>
          <span className="tabular-nums">
            {lat.toFixed(4)}°N, {lng.toFixed(4)}°E
          </span>
        </span>
      </div>
    </div>
  );
}
