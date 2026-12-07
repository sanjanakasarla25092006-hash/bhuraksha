"use client";

import { useState } from "react";
import { Crosshair, MapPin, Navigation } from "lucide-react";

export interface GpsUserDot {
  dxPct: number;
  dyPct: number;
  inside: boolean;
  distanceFt: number;
}

function parseGeo(geo: string): { lat: number; lng: number } {
  const parts = geo.split(",").map((s) => Number(s.trim()));
  const lat = Number.isFinite(parts[0]) && parts[0] !== 0 ? parts[0] : 17.75;
  const lng = Number.isFinite(parts[1]) && parts[1] !== 0 ? parts[1] : 78.05;
  return { lat, lng };
}

function haversineMeters(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const R = 6371000;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLng = ((lng2 - lng1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((lat1 * Math.PI) / 180) * Math.cos((lat2 * Math.PI) / 180) * Math.sin(dLng / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

export function GpsBoundaryChecker({
  geo,
  areaSqFt,
  onLocationUpdate,
}: {
  geo: string;
  areaSqFt: number;
  onLocationUpdate: (dot: GpsUserDot | null) => void;
}) {
  const [status, setStatus] = useState<string>("");
  const [result, setResult] = useState<{
    inside: boolean;
    distanceFt: number;
    northFt: number;
    southFt: number;
    eastFt: number;
    westFt: number;
    coordsText: string;
  } | null>(null);
  const [checking, setChecking] = useState(false);

  const halfSideFt = Math.max(25, Math.round(Math.sqrt(areaSqFt || 4000) / 2));

  const evaluateCoords = (userLat: number, userLng: number) => {
    const plot = parseGeo(geo);
    const meters = haversineMeters(plot.lat, plot.lng, userLat, userLng);
    const distanceFt = Math.round(meters * 3.28084);
    const dNorthFt = Math.round((userLat - plot.lat) * 364000);
    const dEastFt = Math.round(
      (userLng - plot.lng) * 364000 * Math.cos((plot.lat * Math.PI) / 180)
    );

    const inside = Math.abs(dNorthFt) <= halfSideFt && Math.abs(dEastFt) <= halfSideFt;
    const clampedX = Math.max(-42, Math.min(42, (dEastFt / halfSideFt) * 15));
    const clampedY = Math.max(-42, Math.min(42, (-dNorthFt / halfSideFt) * 15));

    onLocationUpdate({
      dxPct: clampedX,
      dyPct: clampedY,
      inside,
      distanceFt,
    });

    setResult({
      inside,
      distanceFt,
      northFt: Math.max(0, halfSideFt - dNorthFt),
      southFt: Math.max(0, halfSideFt + dNorthFt),
      eastFt: Math.max(0, halfSideFt - dEastFt),
      westFt: Math.max(0, halfSideFt + dEastFt),
      coordsText: `${userLat.toFixed(5)}°N, ${userLng.toFixed(5)}°E`,
    });
  };

  const checkRealGps = () => {
    if (typeof navigator === "undefined" || !navigator.geolocation) {
      setStatus("GPS not supported on this device — use Simulate Inside Plot below.");
      return;
    }
    setChecking(true);
    setStatus("Acquiring satellite GPS fix…");
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setChecking(false);
        setStatus("");
        evaluateCoords(pos.coords.latitude, pos.coords.longitude);
      },
      () => {
        setChecking(false);
        setStatus("Browser location permission denied — try Simulate Standing on Plot.");
      },
      { enableHighAccuracy: true, timeout: 6000 }
    );
  };

  const simulateAtOffset = (latOff: number, lngOff: number) => {
    setStatus("");
    const plot = parseGeo(geo);
    evaluateCoords(plot.lat + latOff, plot.lng + lngOff);
  };

  return (
    <div className="gov-card p-5 border border-slate-200 space-y-3">
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <div className="flex items-center gap-2">
          <Navigation className="w-5 h-5 text-gov-blue" />
          <div>
            <h3 className="font-bold text-gov-navy text-sm">
              &ldquo;Stand on the Plot&rdquo; Live GPS Boundary Checker
            </h3>
            <p className="text-xs text-gov-muted">
              Verify whether your physical location is inside the registered plot borders
            </p>
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={checkRealGps}
            disabled={checking}
            className="gov-btn-primary text-xs inline-flex items-center gap-1.5 py-1.5 px-3"
          >
            <Crosshair className="w-3.5 h-3.5" />
            {checking ? "Locating…" : "Check My Live GPS"}
          </button>
          <button
            type="button"
            onClick={() => simulateAtOffset(0.00003, -0.00002)}
            className="text-xs px-2.5 py-1.5 rounded bg-green-100 text-gov-green hover:bg-green-200 font-semibold"
          >
            Demo: Inside Plot
          </button>
          <button
            type="button"
            onClick={() => simulateAtOffset(-0.00045, 0.00038)}
            className="text-xs px-2.5 py-1.5 rounded bg-amber-100 text-amber-800 hover:bg-amber-200 font-semibold"
          >
            Demo: 160 ft Outside
          </button>
        </div>
      </div>

      {status && <p className="text-xs text-amber-700">{status}</p>}

      {result && (
        <div
          className={`p-3 rounded-md border text-xs flex flex-wrap items-center justify-between gap-3 ${
            result.inside
              ? "bg-green-50 border-green-200 text-gov-green"
              : "bg-red-50 border-red-200 text-red-700"
          }`}
        >
          <div className="flex items-center gap-2">
            <MapPin className="w-4 h-4 shrink-0" />
            <div>
              <p className="font-bold">
                {result.inside
                  ? `YOU ARE INSIDE THIS PLOT ✓ (${result.distanceFt} ft from center)`
                  : `OUTSIDE PLOT BOUNDARY — ${result.distanceFt.toLocaleString()} ft away`}
              </p>
              <p className="font-mono text-[11px] opacity-80">GPS Fix: {result.coordsText}</p>
            </div>
          </div>
          {result.inside && (
            <div className="font-mono text-[11px] bg-white/80 px-2.5 py-1 rounded border border-green-200">
              Borders: N {result.northFt}ft · S {result.southFt}ft · E {result.eastFt}ft · W{" "}
              {result.westFt}ft
            </div>
          )}
        </div>
      )}
    </div>
  );
}
