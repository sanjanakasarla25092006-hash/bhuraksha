"use client";

import dynamic from "next/dynamic";
import { useEffect, useState } from "react";
import Link from "next/link";
import { Sparkles, ArrowRight, Satellite, AlertTriangle } from "lucide-react";
import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";
import { PageHeader } from "@/components/PageHeader";
import { bhumiApi } from "@/lib/api-client";
import { DEMO_WALLETS } from "@/lib/demo-constants";
import { getAuthorizedAddress } from "@/lib/wallet";
import type { Parcel } from "@/lib/types";

const PickerMap = dynamic(() => import("@/components/ParcelPickerMap"), {
  ssr: false,
  loading: () => (
    <div className="h-64 rounded-card bg-slate-900 text-slate-400 flex items-center justify-center text-sm">
      Loading interactive satellite map…
    </div>
  ),
});

function approxDistanceMeters(geoA: string, geoB: string): number {
  const [lat1, lng1] = geoA.split(",").map(Number);
  const [lat2, lng2] = geoB.split(",").map(Number);
  if (![lat1, lng1, lat2, lng2].every(Number.isFinite)) return Infinity;
  const dLat = (lat2 - lat1) * 111_320;
  const dLng = (lng2 - lng1) * 111_320 * Math.cos(((lat1 + lat2) / 2) * (Math.PI / 180));
  return Math.hypot(dLat, dLng);
}

export default function RegisterParcelPage() {
  const [form, setForm] = useState({
    surveyNumber: "",
    district: "",
    geo: "17.38,78.48",
    area: 1000,
    owner: DEMO_WALLETS.seller,
    ulpin: "",
  });
  const [existingParcels, setExistingParcels] = useState<Parcel[]>([]);
  const [file, setFile] = useState<File | null>(null);
  const [result, setResult] = useState("");
  const [overlapMsg, setOverlapMsg] = useState("");
  const [createdId, setCreatedId] = useState<number | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    bhumiApi.getParcels().then(setExistingParcels).catch(() => {});
  }, []);

  const checkProximity = (geo: string, parcels: Parcel[]) => {
    for (const p of parcels) {
      const dist = approxDistanceMeters(geo, p.geo);
      if (dist < 150) {
        return `Spatial Warning: Within ${Math.round(dist)}m of Parcel #${p.id} (Survey ${p.surveyNumber}) — registering here triggers a BOUNDARY_OVERLAP alert!`;
      }
    }
    return "";
  };

  const updateGeo = (newGeo: string) => {
    setForm((prev) => ({ ...prev, geo: newGeo }));
    setOverlapMsg(checkProximity(newGeo, existingParcels));
  };

  const autoFillSample = () => {
    const nextGeo = "17.38,78.48";
    setForm({
      surveyNumber: "214/3B",
      district: "Rangareddy",
      geo: nextGeo,
      area: 2400,
      owner: DEMO_WALLETS.seller,
      ulpin: "29KA0482017499",
    });
    setOverlapMsg(checkProximity(nextGeo, existingParcels));
  };

  const handleRegister = async () => {
    if (!form.surveyNumber.trim() || !form.district.trim()) {
      setResult("Please enter both Survey Number and District (or click Auto-Fill Sample).");
      return;
    }
    setLoading(true);
    setResult("");
    setCreatedId(null);
    try {
      let documentHash = "0x" + "0".repeat(64);
      let docUrl: string | undefined;
      if (file) {
        const upload = await bhumiApi.uploadDocument(file);
        documentHash = upload.sha256;
        docUrl = upload.url;
      }

      const registrar = (await getAuthorizedAddress()) ?? DEMO_WALLETS.registrar;

      const res = await bhumiApi.chainAction({
        action: "register",
        owner: form.owner,
        surveyNumber: form.surveyNumber,
        district: form.district,
        geo: form.geo,
        area: form.area,
        documentHash,
        docUrl,
        ulpin: form.ulpin.replace(/-/g, "").toUpperCase() || undefined,
        registrar,
      });

      setCreatedId(res.parcelId ?? null);
      const alertNotice =
        res.alerts && res.alerts.length > 0
          ? ` ⚠️ ${res.alerts[0].type} alert logged in War-Room!`
          : "";
      setResult(`Parcel #${res.parcelId} registered on-chain. Tx: ${res.txHash}${alertNotice}`);
      bhumiApi.getParcels().then(setExistingParcels).catch(() => {});
    } catch (e) {
      setResult(e instanceof Error ? e.message : "Registration failed");
    } finally {
      setLoading(false);
    }
  };

  const [lat, lng] = form.geo.split(",").map(Number);

  return (
    <div className="min-h-screen flex flex-col bg-surface-light">
      <Navbar />
      <PageHeader
        title="Register New Parcel"
        hindiTitle="नया पार्सल पंजीकृत करें"
        subtitle="Registrar-only: pin coordinates on live satellite imagery & mint ERC-721 land title token"
        breadcrumbs={[{ label: "Dashboard", href: "/dashboard" }, { label: "Register" }]}
      />

      <main id="main-content" className="flex-1 py-10 px-4 md:px-8">
        <div className="max-w-3xl mx-auto gov-card-elevated p-6 md:p-8 space-y-5">
          <div className="flex items-center justify-between">
            <p className="metric-label">Parcel Registration &amp; GIS Pin-Drop</p>
            <button
              type="button"
              onClick={autoFillSample}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-gov-blue hover:underline"
            >
              <Sparkles className="w-3.5 h-3.5" /> Auto-Fill Sample Parcel
            </button>
          </div>

          <div className="space-y-2">
            <p className="text-xs font-semibold text-gov-navy flex items-center gap-1.5">
              <Satellite className="w-4 h-4 text-gov-blue" />
              Click anywhere on the Satellite Map to set plot coordinates (auto-checks boundary overlap):
            </p>
            <PickerMap
              lat={Number.isFinite(lat) ? lat : 17.38}
              lng={Number.isFinite(lng) ? lng : 78.48}
              existingParcels={existingParcels}
              onPick={(pickedLat, pickedLng) => updateGeo(`${pickedLat},${pickedLng}`)}
            />
            {overlapMsg && (
              <div className="flex items-start gap-2 p-3 rounded bg-red-50 border border-red-200 text-xs text-red-700 font-medium">
                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{overlapMsg}</span>
              </div>
            )}
          </div>

          <div className="grid md:grid-cols-2 gap-4">
            {[
              { key: "surveyNumber", label: "Survey Number", type: "text" },
              { key: "district", label: "District", type: "text" },
              { key: "geo", label: "Coordinates (lat,lng)", type: "text" },
              { key: "area", label: "Area (sq.ft)", type: "number" },
              { key: "owner", label: "Owner Wallet", type: "text" },
              { key: "ulpin", label: "ULPIN (optional)", type: "text" },
            ].map((f) => (
              <div key={f.key}>
                <label className="metric-label">{f.label}</label>
                <input
                  type={f.type}
                  className="gov-input mt-1"
                  value={String(form[f.key as keyof typeof form])}
                  onChange={(e) => {
                    const val = f.type === "number" ? Number(e.target.value) : e.target.value;
                    if (f.key === "geo") {
                      updateGeo(String(val));
                    } else {
                      setForm({ ...form, [f.key]: val });
                    }
                  }}
                />
              </div>
            ))}
          </div>

          <div>
            <label className="metric-label">Title Document (PDF / Image)</label>
            <input
              type="file"
              className="gov-input mt-1"
              accept="image/*,.pdf"
              onChange={(e) => setFile(e.target.files?.[0] ?? null)}
            />
          </div>

          <button onClick={handleRegister} disabled={loading} className="gov-btn-primary w-full disabled:opacity-40">
            {loading ? "Registering on blockchain…" : "Register Parcel"}
          </button>

          {result && (
            <div className="gov-disclaimer text-sm space-y-2">
              <p>{result}</p>
              {createdId && (
                <div className="flex flex-wrap gap-3 pt-1">
                  <Link href={`/verify/${createdId}`} className="text-gov-blue font-semibold inline-flex items-center gap-1 hover:underline">
                    Verify Parcel #{createdId} <ArrowRight className="w-3.5 h-3.5" />
                  </Link>
                  <Link href={`/portal/transfer?parcelId=${createdId}`} className="text-gov-blue font-semibold inline-flex items-center gap-1 hover:underline">
                    Transfer Parcel #{createdId} <ArrowRight className="w-3.5 h-3.5" />
                  </Link>
                  <Link href="/dashboard" className="text-gov-blue font-semibold inline-flex items-center gap-1 hover:underline">
                    View on Satellite Map <ArrowRight className="w-3.5 h-3.5" />
                  </Link>
                </div>
              )}
            </div>
          )}
        </div>
      </main>
      <Footer />
    </div>
  );
}
