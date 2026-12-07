"use client";

import { useState } from "react";
import Link from "next/link";
import { Sparkles, ArrowRight } from "lucide-react";
import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";
import { PageHeader } from "@/components/PageHeader";
import { bhumiApi } from "@/lib/api-client";
import { DEMO_WALLETS } from "@/lib/demo-constants";
import { connectWallet } from "@/lib/wallet";

export default function RegisterParcelPage() {
  const [form, setForm] = useState({
    surveyNumber: "",
    district: "",
    geo: "17.75,78.05",
    area: 1000,
    owner: DEMO_WALLETS.seller,
    ulpin: "",
  });
  const [file, setFile] = useState<File | null>(null);
  const [result, setResult] = useState("");
  const [createdId, setCreatedId] = useState<number | null>(null);
  const [loading, setLoading] = useState(false);

  const autoFillSample = () => {
    setForm({
      surveyNumber: "214/3B",
      district: "Rangareddy",
      geo: "17.38,78.48",
      area: 2400,
      owner: DEMO_WALLETS.seller,
      ulpin: "29KA0482017499",
    });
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

      const registrar = (await connectWallet().catch(() => null))?.address ?? DEMO_WALLETS.registrar;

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
      setResult(`Parcel #${res.parcelId} registered on-chain. Tx: ${res.txHash}`);
    } catch (e) {
      setResult(e instanceof Error ? e.message : "Registration failed");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-surface-light">
      <Navbar />
      <PageHeader
        title="Register New Parcel"
        hindiTitle="नया पार्सल पंजीकृत करें"
        subtitle="Registrar-only: mint ERC-721 land title token with document hash anchored on-chain"
        breadcrumbs={[{ label: "Dashboard", href: "/dashboard" }, { label: "Register" }]}
      />

      <main id="main-content" className="flex-1 py-10 px-4 md:px-8">
        <div className="max-w-xl mx-auto gov-card-elevated p-6 md:p-8 space-y-4">
          <div className="flex items-center justify-between">
            <p className="metric-label">Parcel Registration Form</p>
            <button
              type="button"
              onClick={autoFillSample}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-gov-blue hover:underline"
            >
              <Sparkles className="w-3.5 h-3.5" /> Auto-Fill Sample Parcel
            </button>
          </div>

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
                onChange={(e) =>
                  setForm({
                    ...form,
                    [f.key]: f.type === "number" ? Number(e.target.value) : e.target.value,
                  })
                }
              />
            </div>
          ))}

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
