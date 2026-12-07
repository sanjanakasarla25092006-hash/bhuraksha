"use client";

import dynamic from "next/dynamic";
import { useEffect, useState } from "react";
import { Maximize2, Minimize2, Satellite } from "lucide-react";
import type { Parcel } from "@/lib/types";
import { bhumiApi } from "@/lib/api-client";
import { useLanguage } from "@/lib/i18n";

const MapInner = dynamic(() => import("./FraudMapInner"), {
  ssr: false,
  loading: () => (
    <div className="min-h-[500px] bg-slate-900 rounded-card animate-pulse flex items-center justify-center text-slate-400">
      Loading satellite imagery…
    </div>
  ),
});

export function FraudMap({ refreshKey = 0 }: { refreshKey?: number }) {
  const { t } = useLanguage();
  const [parcels, setParcels] = useState<Parcel[]>([]);
  const [flaggedIds, setFlaggedIds] = useState<number[]>([]);
  const [baseMap, setBaseMap] = useState<"satellite" | "standard" | "terrain">("satellite");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [isFullscreen, setIsFullscreen] = useState(false);

  useEffect(() => {
    Promise.all([
      bhumiApi.getParcels(),
      bhumiApi.getFraudAlerts().catch(() => []),
    ])
      .then(([parcelData, alertData]) => {
        setParcels(parcelData);
        setFlaggedIds(Array.from(new Set(alertData.map((a) => a.parcelId))));
        setError(null);
      })
      .catch((err) => {
        console.error("Failed to fetch parcels for map:", err);
        setError("Failed to load map data. Please try again later.");
      })
      .finally(() => {
        setLoading(false);
      });
  }, [refreshKey]);

  return (
    <div
      className={`gov-card overflow-hidden transition-all bg-white ${
        isFullscreen ? "fixed inset-0 z-[100] m-0 rounded-none h-screen w-screen" : "relative"
      }`}
    >
      <div className="p-3 border-b border-gov-border flex flex-wrap justify-between items-center gap-2">
        <div>
          <p className="text-sm font-semibold text-gov-navy flex items-center gap-1.5">
            <Satellite className="w-4 h-4 text-gov-blue" />
            {t.districtSatMap}
          </p>
          <p className="text-xs text-gov-muted">
            Green = Active · Amber = In Transfer · Red = Flagged ({flaggedIds.length})
          </p>
        </div>

        <div className="flex items-center gap-2">
          <div className="flex items-center rounded-md border border-gov-border overflow-hidden text-xs">
            {(
              [
                { key: "satellite", label: "Satellite" },
                { key: "standard", label: "Street" },
                { key: "terrain", label: "Terrain" },
              ] as const
            ).map((opt) => (
              <button
                key={opt.key}
                type="button"
                onClick={() => setBaseMap(opt.key)}
                className={`px-2.5 py-1 font-medium transition-colors ${
                  baseMap === opt.key
                    ? "bg-gov-blue text-white"
                    : "bg-white text-gov-navy hover:bg-gov-grey"
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <button
            onClick={() => setIsFullscreen(!isFullscreen)}
            className="p-2 hover:bg-gov-grey rounded-md text-gov-navy transition-colors"
            title={isFullscreen ? "Exit Fullscreen" : "Fullscreen"}
          >
            {isFullscreen ? <Minimize2 size={18} /> : <Maximize2 size={18} />}
          </button>
        </div>
      </div>

      {loading ? (
        <div className="min-h-[500px] h-[calc(100vh-60px)] bg-slate-900 animate-pulse flex items-center justify-center text-slate-400">
          Loading satellite parcels…
        </div>
      ) : error ? (
        <div className="min-h-[500px] h-[calc(100vh-60px)] flex flex-col items-center justify-center text-red-600 bg-red-50 p-4 text-center">
          <p className="font-medium">{error}</p>
        </div>
      ) : parcels.length === 0 ? (
        <div className="min-h-[500px] h-[calc(100vh-60px)] flex items-center justify-center text-gov-muted bg-gov-grey/10">
          <p>No parcels found in this district.</p>
        </div>
      ) : (
        <div className={isFullscreen ? "h-[calc(100vh-68px)]" : "h-[500px]"}>
          <MapInner
            parcels={parcels}
            flaggedParcelIds={flaggedIds}
            baseMap={baseMap}
            onBaseMapChange={setBaseMap}
          />
        </div>
      )}
    </div>
  );
}
