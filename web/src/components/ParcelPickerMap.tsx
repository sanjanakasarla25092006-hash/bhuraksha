"use client";

import { useEffect, useState } from "react";
import { MapContainer, TileLayer, Polygon, Marker, Popup, useMapEvents } from "react-leaflet";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { BASEMAPS, HYBRID_LABELS_URL } from "./map/constants";
import type { Parcel } from "@/lib/types";

const pinIcon = L.divIcon({
  className: "",
  html: `<div style="width:16px;height:16px;border-radius:9999px;background:#F59E0B;border:3px solid #fff;box-shadow:0 2px 6px rgba(0,0,0,0.5)"></div>`,
  iconSize: [16, 16],
  iconAnchor: [8, 8],
});

function ClickHandler({ onPick }: { onPick: (lat: number, lng: number) => void }) {
  useMapEvents({
    click(e) {
      onPick(Number(e.latlng.lat.toFixed(5)), Number(e.latlng.lng.toFixed(5)));
    },
  });
  return null;
}

export default function ParcelPickerMap({
  lat,
  lng,
  existingParcels,
  onPick,
}: {
  lat: number;
  lng: number;
  existingParcels: Parcel[];
  onPick: (lat: number, lng: number) => void;
}) {
  const [sat] = useState(BASEMAPS[0]);

  useEffect(() => {
    // keep leaflet clean on mount
  }, []);

  return (
    <div className="h-64 w-full rounded-card overflow-hidden border border-gov-border relative">
      <MapContainer center={[lat || 17.75, lng || 78.05]} zoom={14} style={{ height: "100%", width: "100%" }}>
        <TileLayer url={sat.url} maxZoom={sat.maxZoom} attribution={sat.attribution} />
        <TileLayer url={HYBRID_LABELS_URL} maxZoom={19} opacity={0.85} />
        <ClickHandler onPick={onPick} />

        {existingParcels.map((p) => {
          const [plat, plng] = p.geo.split(",").map(Number);
          if (!Number.isFinite(plat) || !Number.isFinite(plng)) return null;
          const side = Math.sqrt(p.area || 1000);
          const dLat = Math.max(side / 364000, 0.0005) / 2;
          const dLng = Math.max(side / (364000 * Math.cos((plat * Math.PI) / 180)), 0.0005) / 2;
          return (
            <Polygon
              key={p.id}
              positions={[
                [plat - dLat, plng - dLng],
                [plat + dLat, plng - dLng],
                [plat + dLat, plng + dLng],
                [plat - dLat, plng + dLng],
              ]}
              pathOptions={{ color: "#22C55E", fillColor: "#22C55E", fillOpacity: 0.35, weight: 2 }}
            >
              <Popup>
                Existing Parcel #{p.id} (Survey {p.surveyNumber})
              </Popup>
            </Polygon>
          );
        })}

        <Marker position={[lat || 17.75, lng || 78.05]} icon={pinIcon} />
      </MapContainer>
    </div>
  );
}
