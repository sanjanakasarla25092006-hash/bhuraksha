"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { FileCheck2, Users, CheckCircle2, ArrowRight, ShieldCheck } from "lucide-react";
import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";
import { PageHeader } from "@/components/PageHeader";
import { SignatureBiometricPad } from "@/components/SignatureBiometricPad";
import { bhumiApi } from "@/lib/api-client";
import { DEMO_WALLETS } from "@/lib/demo-constants";
import { shortenAddress } from "@/lib/wallet";
import type { InheritanceRequest, Parcel, PartyProof } from "@/lib/types";

export default function InheritancePortalPage() {
  const [parcels, setParcels] = useState<Parcel[]>([]);
  const [requests, setRequests] = useState<InheritanceRequest[]>([]);
  const [parcelId, setParcelId] = useState(3);
  const [deceasedName, setDeceasedName] = useState("Lakshmi Devi (Late)");
  const [deathCertNo, setDeathCertNo] = useState("DC-TS-2026-009841");
  const [heirName, setHeirName] = useState("Kiran Rao");
  const [heirRelation, setHeirRelation] = useState("Son (Class-I Legal Heir)");
  const [heirWallet, setHeirWallet] = useState(DEMO_WALLETS.buyer);
  const [heirAadhaar, setHeirAadhaar] = useState("XXXX-XXXX-8492");
  const [deathFile, setDeathFile] = useState<File | null>(null);
  const [heirFile, setHeirFile] = useState<File | null>(null);
  const [biometricProof, setBiometricProof] = useState<PartyProof | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [createdReq, setCreatedReq] = useState<InheritanceRequest | null>(null);

  const load = () => {
    bhumiApi.getParcels().then(setParcels).catch(() => {});
    bhumiApi.getInheritances().then(setRequests).catch(() => {});
  };

  useEffect(() => {
    load();
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!heirName.trim() || !heirWallet.trim() || !deathCertNo.trim()) return;
    setSubmitting(true);
    setCreatedReq(null);
    try {
      let deathCertUrl: string | undefined;
      let deathCertHash: string | undefined;
      let legalHeirCertUrl: string | undefined;
      let legalHeirCertHash: string | undefined;

      if (deathFile) {
        const up = await bhumiApi.uploadDocument(deathFile, parcelId);
        deathCertUrl = up.url;
        deathCertHash = up.sha256;
      }
      if (heirFile) {
        const up = await bhumiApi.uploadDocument(heirFile, parcelId);
        legalHeirCertUrl = up.url;
        legalHeirCertHash = up.sha256;
      }

      const created = await bhumiApi.submitInheritance({
        parcelId,
        deceasedOwnerName: deceasedName,
        heirName,
        heirRelation,
        heirWallet,
        heirAadhaarMasked: heirAadhaar,
        deathCertNumber: deathCertNo,
        deathCertUrl,
        deathCertHash,
        legalHeirCertUrl,
        legalHeirCertHash,
        biometricProof,
      });
      setCreatedReq(created);
      load();
    } catch (err) {
      alert(err instanceof Error ? err.message : "Inheritance submission failed");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-surface-light">
      <Navbar />
      <PageHeader
        title="Digital Inheritance Transfer (Warasat)"
        hindiTitle="डिजिटल विरासत नामांतरण (वारसात)"
        subtitle="Succession mutation workflow for legal heirs — upload Death & Legal Heir certificates, verify biometric e-KYC & submit for Registrar approval"
        breadcrumbs={[{ label: "Citizen Portal", href: "/portal/parcels" }, { label: "Digital Inheritance" }]}
      />

      <main id="main-content" className="flex-1 py-10 px-4 md:px-8">
        <div className="max-w-4xl mx-auto space-y-8">
          <form onSubmit={handleSubmit} className="gov-card-elevated p-6 md:p-8 space-y-5">
            <div className="flex items-center gap-2">
              <Users className="w-5 h-5 text-gov-blue" />
              <h2 className="font-bold text-gov-navy">Request Legal Heir Ownership Mutation</h2>
            </div>

            <div className="grid md:grid-cols-2 gap-4">
              <div>
                <label className="metric-label">Select Deceased Owner&apos;s Parcel</label>
                <select
                  className="gov-input mt-1 text-sm"
                  value={parcelId}
                  onChange={(e) => setParcelId(Number(e.target.value))}
                >
                  {(parcels.length > 0
                    ? parcels
                    : [{ id: 3, surveyNumber: "145/1", district: "Medak" }]
                  ).map((p) => (
                    <option key={p.id} value={p.id}>
                      Parcel #{p.id} · Survey {p.surveyNumber} ({p.district})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="metric-label">Deceased Owner Full Name</label>
                <input
                  required
                  className="gov-input mt-1 text-sm"
                  value={deceasedName}
                  onChange={(e) => setDeceasedName(e.target.value)}
                />
              </div>
              <div>
                <label className="metric-label">Municipal Death Certificate No.</label>
                <input
                  required
                  className="gov-input mt-1 text-sm font-mono"
                  value={deathCertNo}
                  onChange={(e) => setDeathCertNo(e.target.value)}
                />
              </div>
              <div>
                <label className="metric-label">Legal Heir Full Name</label>
                <input
                  required
                  className="gov-input mt-1 text-sm"
                  value={heirName}
                  onChange={(e) => setHeirName(e.target.value)}
                />
              </div>
              <div>
                <label className="metric-label">Relationship with Deceased</label>
                <select
                  className="gov-input mt-1 text-sm"
                  value={heirRelation}
                  onChange={(e) => setHeirRelation(e.target.value)}
                >
                  <option value="Son (Class-I Legal Heir)">Son (Class-I Legal Heir)</option>
                  <option value="Daughter (Class-I Legal Heir)">Daughter (Class-I Legal Heir)</option>
                  <option value="Spouse (Class-I Legal Heir)">Spouse (Class-I Legal Heir)</option>
                  <option value="Mother / Father">Mother / Father</option>
                </select>
              </div>
              <div>
                <label className="metric-label">Legal Heir Aadhaar (Masked KYC)</label>
                <input
                  className="gov-input mt-1 text-sm font-mono"
                  value={heirAadhaar}
                  onChange={(e) => setHeirAadhaar(e.target.value)}
                />
              </div>
            </div>

            <div>
              <label className="metric-label">Legal Heir Wallet Address (New On-Chain Owner)</label>
              <input
                required
                className="gov-input mt-1 text-sm font-mono"
                value={heirWallet}
                onChange={(e) => setHeirWallet(e.target.value)}
              />
            </div>

            <div className="grid md:grid-cols-2 gap-4">
              <div>
                <label className="metric-label">Upload Death Certificate (PDF/Image)</label>
                <input
                  type="file"
                  accept="image/*,.pdf"
                  className="gov-input mt-1 text-sm"
                  onChange={(e) => setDeathFile(e.target.files?.[0] ?? null)}
                />
              </div>
              <div>
                <label className="metric-label">Upload Legal Heir / Family Member Cert</label>
                <input
                  type="file"
                  accept="image/*,.pdf"
                  className="gov-input mt-1 text-sm"
                  onChange={(e) => setHeirFile(e.target.files?.[0] ?? null)}
                />
              </div>
            </div>

            <SignatureBiometricPad
              roleLabel="Verify Legal Heir Details (Digital Signature / Fingerprint / Iris / OTP Witness)"
              signerHint={heirName}
              value={biometricProof}
              onChange={setBiometricProof}
            />

            <button
              type="submit"
              disabled={submitting || !biometricProof}
              className="gov-btn-primary text-sm inline-flex items-center gap-2 disabled:opacity-40"
            >
              <FileCheck2 className="w-4 h-4" />
              {submitting ? "Submitting Warasat Request…" : "Submit Legal Heir Mutation Request"}
            </button>

            {!biometricProof && (
              <p className="text-xs text-amber-700">
                Verify Legal Heir identity using Digital Signature, Fingerprint, Iris Scan, or Aadhaar OTP above before submitting.
              </p>
            )}

            {createdReq && (
              <div className="p-4 rounded-lg bg-green-50 border border-green-200 text-xs text-gov-green space-y-2">
                <p className="font-bold text-sm flex items-center gap-1.5">
                  <CheckCircle2 className="w-4 h-4" /> Inheritance Request{" "}
                  <span className="font-mono">{createdReq.requestId}</span> Sent to Registrar!
                </p>
                <Link
                  href="/dashboard/transfers"
                  className="gov-btn-primary text-xs inline-flex items-center gap-1"
                >
                  Open Registrar Queue to Approve <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              </div>
            )}
          </form>

          <div className="space-y-4">
            <h2 className="gov-section-title">Submitted Inheritance Mutation Requests</h2>
            {requests.map((r) => (
              <div key={r.requestId} className="gov-card p-5 border border-slate-200 space-y-2 text-sm">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-mono font-bold text-gov-blue">
                    {r.requestId} · Parcel #{r.parcelId}
                  </span>
                  <span
                    className={`text-xs font-bold px-2.5 py-0.5 rounded ${
                      r.status === "Approved"
                        ? "bg-green-100 text-gov-green"
                        : r.status === "Rejected"
                        ? "bg-red-100 text-red-700"
                        : "bg-amber-100 text-amber-800"
                    }`}
                  >
                    {r.status}
                  </span>
                </div>
                <p>
                  Deceased Owner: <strong>{r.deceasedOwnerName}</strong> → Legal Heir:{" "}
                  <strong>{r.heirName}</strong> ({r.heirRelation})
                </p>
                <p className="text-xs text-gov-muted font-mono">
                  Death Cert: {r.deathCertNumber} · Heir Wallet: {shortenAddress(r.heirWallet)} · KYC:{" "}
                  {r.heirAadhaarMasked}
                </p>
                {r.registrarRemarks && (
                  <p className="text-xs p-2.5 rounded bg-slate-50 border border-slate-200 text-gov-navy">
                    <ShieldCheck className="w-3.5 h-3.5 inline text-gov-green mr-1" />
                    <strong>Registrar Remarks:</strong> {r.registrarRemarks}
                    {r.txHash && <span className="font-mono ml-2">({r.txHash})</span>}
                  </p>
                )}
              </div>
            ))}
          </div>
        </div>
      </main>
      <Footer />
    </div>
  );
}
