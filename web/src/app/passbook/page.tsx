"use client";

import { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import {
  BookOpen,
  CheckCircle2,
  Download,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  AlertCircle,
} from "lucide-react";
import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";
import { PageHeader } from "@/components/PageHeader";
import { QrCode } from "@/components/QrCode";
import { bhumiApi } from "@/lib/api-client";
import { DEMO_WALLETS } from "@/lib/demo-constants";
import type { Parcel, PassbookRecord } from "@/lib/types";

function PassbookContent() {
  const searchParams = useSearchParams();
  const initialPid = Number(searchParams.get("parcelId") || "1") || 1;
  const [parcelId, setParcelId] = useState<number>(initialPid);
  const [parcels, setParcels] = useState<Parcel[]>([]);
  const [passbook, setPassbook] = useState<PassbookRecord | null>(null);
  const [loading, setLoading] = useState(true);
  const [simulating, setSimulating] = useState(false);
  const [simSuccess, setSimSuccess] = useState("");
  const [error, setError] = useState("");

  const load = (pid = parcelId) => {
    setLoading(true);
    setError("");
    bhumiApi.getParcels().then(setParcels).catch(() => {});
    bhumiApi
      .getPassbook(pid)
      .then(setPassbook)
      .catch((e) => setError(e instanceof Error ? e.message : "Failed to load passbook"))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    load(parcelId);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [parcelId]);

  const runRameshToSureshDemo = async () => {
    setSimulating(true);
    setSimSuccess("");
    setError("");
    try {
      const updated = await bhumiApi.syncRevenueMutation({
        parcelId: 1,
        ownerName: "Suresh (Verified Purchaser)",
        previousOwnerName: "Ramesh (Seller)",
        ownerWallet: DEMO_WALLETS.buyer,
        areaSqFt: 87120,
        khataNumber: "KHATA-MDK-2048",
        revenueAuthority: "Tahsildar / Revenue Authority (Medak)",
      });
      setParcelId(1);
      setPassbook(updated);
      setSimSuccess(
        "Legal registration completed → Revenue Authority approved 2.000-acre mutation → Khata KHATA-MDK-2048 updated → BhuRaksha synced Suresh's Digital Passbook!"
      );
      bhumiApi.getParcels().then(setParcels).catch(() => {});
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to sync revenue mutation");
    } finally {
      setSimulating(false);
    }
  };

  const resetDemo = async () => {
    setSimulating(true);
    setSimSuccess("");
    try {
      await bhumiApi.resetDemo();
      load(1);
      setParcelId(1);
    } finally {
      setSimulating(false);
    }
  };

  const verifyUrl =
    typeof window !== "undefined"
      ? `${window.location.origin}/verify/${parcelId}`
      : `/verify/${parcelId}`;

  return (
    <main id="main-content" className="flex-1 py-10 px-4 md:px-8">
      <div className="max-w-4xl mx-auto space-y-6">
        {/* Interactive Ramesh -> Suresh 2 Acre Mutation Demo Banner */}
        <div className="gov-card-elevated p-6 border-l-4 border-l-gov-green space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-xs font-bold uppercase tracking-wide text-gov-green flex items-center gap-1.5">
                <Sparkles className="w-4 h-4" />
                Authorized Revenue Record Sync &amp; Mutation Walkthrough
              </p>
              <p className="text-sm text-gov-navy mt-1">
                <strong>Example:</strong> Ramesh has <strong>2 acres</strong> and sells them to{" "}
                <strong>Suresh</strong>. After legal registration &amp; Revenue Authority mutation
                approval, BhuRaksha retrieves the updated Khata record for Suresh&apos;s passbook.
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={runRameshToSureshDemo}
                disabled={simulating}
                className="gov-btn-primary text-xs inline-flex items-center gap-1.5 disabled:opacity-40"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${simulating ? "animate-spin" : ""}`} />
                {simulating
                  ? "Syncing Revenue Mutation…"
                  : "Simulate: Ramesh → Suresh (2 Acres) Mutation"}
              </button>
              <button
                type="button"
                onClick={resetDemo}
                disabled={simulating}
                className="gov-btn-secondary text-xs disabled:opacity-40"
              >
                Reset
              </button>
            </div>
          </div>

          {simSuccess && (
            <div className="p-3 rounded bg-green-50 border border-green-200 text-xs text-gov-green font-semibold flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>{simSuccess}</span>
            </div>
          )}
        </div>

        {/* Parcel Selector */}
        <div className="gov-card p-4 flex flex-wrap items-center gap-2 text-xs">
          <span className="font-semibold text-gov-navy">Select Parcel Passbook:</span>
          {(parcels.length > 0
            ? parcels
            : [
                { id: 1, surveyNumber: "142/2A", district: "Medak" },
                { id: 2, surveyNumber: "89/B", district: "Pune" },
                { id: 3, surveyNumber: "145/1", district: "Medak" },
              ]
          ).map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => setParcelId(p.id)}
              className={`px-3 py-1.5 rounded font-mono font-semibold transition-colors ${
                parcelId === p.id
                  ? "bg-gov-green text-white"
                  : "bg-slate-100 text-gov-navy hover:bg-gov-blue-light"
              }`}
            >
              Parcel #{p.id} · {p.surveyNumber}
            </button>
          ))}
        </div>

        {loading && <p className="text-center text-sm text-gov-muted">Retrieving authorized digital passbook…</p>}
        {error && <div className="gov-card p-4 bg-red-50 border-red-200 text-red-700 text-sm">{error}</div>}

        {passbook && !loading && (
          <div className="gov-card-elevated overflow-hidden border-2 border-gov-green/40">
            <div className="bg-gradient-to-r from-green-900 to-green-800 text-white px-6 py-5 flex flex-wrap items-center justify-between gap-4">
              <div>
                <p className="text-[11px] font-mono uppercase tracking-widest text-amber-300">
                  DIGITAL PATTADAR PASSBOOK · {passbook.passbookNumber}
                </p>
                <h2 className="text-xl font-bold flex items-center gap-2 mt-1">
                  <BookOpen className="w-5 h-5 text-amber-300" />
                  Digital Ownership &amp; Khata Record
                </h2>
                <p className="text-xs text-white/80 mt-0.5">
                  Synced from {passbook.revenueAuthority}
                </p>
              </div>
              <span className="px-3 py-1 rounded-full bg-green-100 text-green-900 font-bold text-xs inline-flex items-center gap-1.5">
                <ShieldCheck className="w-4 h-4 text-gov-green" />
                {passbook.mutationStatus}
              </span>
            </div>

            <div className="p-6 space-y-6">
              {/* Legal Notice */}
              <div className="p-3.5 rounded-md bg-amber-50 border border-amber-200 text-xs text-amber-900 flex items-start gap-2">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-amber-700" />
                <span>
                  <strong>Important Legal Notice:</strong> {passbook.legalDisclaimer}
                </span>
              </div>

              <div className="grid md:grid-cols-12 gap-6 items-start">
                <div className="md:col-span-8 grid sm:grid-cols-2 gap-4 text-sm">
                  <div className="p-3.5 rounded bg-green-50 border border-green-200 sm:col-span-2">
                    <p className="text-[11px] uppercase font-bold text-gov-green">
                      Updated Registered Owner Name
                    </p>
                    <p className="text-lg font-bold text-gov-navy mt-0.5">{passbook.ownerName}</p>
                    <p className="font-mono text-xs text-gov-muted break-all">{passbook.ownerWallet}</p>
                    {passbook.previousOwnerName && (
                      <p className="text-xs text-gov-muted mt-1">
                        Transferred From: <strong>{passbook.previousOwnerName}</strong>
                      </p>
                    )}
                  </div>

                  <div className="p-3 rounded bg-slate-50 border border-slate-200">
                    <p className="text-[11px] uppercase font-bold text-gov-muted">Khata Details</p>
                    <p className="font-bold text-gov-navy mt-0.5 font-mono">{passbook.khataNumber}</p>
                    <p className="text-xs text-gov-muted mt-0.5">
                      Mutation Order: {passbook.mutationOrderNo}
                    </p>
                  </div>

                  <div className="p-3 rounded bg-slate-50 border border-slate-200">
                    <p className="text-[11px] uppercase font-bold text-gov-muted">
                      Survey Number &amp; Extent
                    </p>
                    <p className="font-bold text-gov-navy mt-0.5">
                      Survey {passbook.surveyNumber} · {passbook.areaAcres} acres
                    </p>
                    <p className="text-xs text-gov-muted mt-0.5">
                      {passbook.areaSqFt.toLocaleString()} sq.ft ({passbook.areaSqYards.toLocaleString()} sq.yds)
                    </p>
                  </div>

                  <div className="p-3 rounded bg-slate-50 border border-slate-200">
                    <p className="text-[11px] uppercase font-bold text-gov-muted">Village &amp; District</p>
                    <p className="font-semibold text-gov-navy mt-0.5">{passbook.village}</p>
                    <p className="text-xs text-gov-muted">{passbook.district}</p>
                  </div>

                  <div className="p-3 rounded bg-slate-50 border border-slate-200">
                    <p className="text-[11px] uppercase font-bold text-gov-muted">Classification</p>
                    <p className="font-semibold text-gov-navy mt-0.5">
                      {passbook.landClassification}
                    </p>
                  </div>

                  <div className="p-3 rounded bg-slate-50 border border-slate-200 sm:col-span-2 font-mono text-xs break-all">
                    <p className="text-[10px] uppercase font-bold text-gov-muted">
                      Blockchain Transaction Reference
                    </p>
                    <p className="text-gov-navy mt-0.5">{passbook.txHash}</p>
                  </div>
                </div>

                <div className="md:col-span-4 flex flex-col items-center p-4 rounded-lg border border-slate-200 bg-slate-50 text-center">
                  <p className="text-xs font-bold text-gov-navy mb-2">QR-Based Verification</p>
                  <QrCode value={verifyUrl} size={140} />
                  <p className="text-[10px] font-mono text-gov-muted mt-2 break-all">{verifyUrl}</p>
                  <a
                    href={`/api/bhumi?op=passbookPdf&id=${passbook.parcelId}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="gov-btn-primary text-xs w-full mt-4 inline-flex items-center justify-center gap-1.5"
                  >
                    <Download className="w-3.5 h-3.5" /> Print / Save Passbook PDF
                  </a>
                  <Link
                    href={`/verify/${passbook.parcelId}`}
                    className="text-xs text-gov-blue hover:underline font-semibold mt-2.5"
                  >
                    Open Full Verification →
                  </Link>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </main>
  );
}

export default function DigitalPassbookPage() {
  return (
    <div className="min-h-screen flex flex-col bg-surface-light">
      <Navbar />
      <PageHeader
        title="Digital Land Passbook & Khata Sync"
        hindiTitle="डिजिटल पट्टादार पासबुक एवं खाता विवरण"
        subtitle="Authorized digital ownership record retrieved after legal registration and Revenue Authority mutation approval"
        breadcrumbs={[{ label: "Citizen Portal", href: "/portal/parcels" }, { label: "Digital Passbook" }]}
      />
      <Suspense fallback={<div className="py-16 text-center text-sm text-gov-muted">Loading passbook…</div>}>
        <PassbookContent />
      </Suspense>
      <Footer />
    </div>
  );
}
