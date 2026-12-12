"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Download, ArrowRight } from "lucide-react";
import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";
import { PageHeader } from "@/components/PageHeader";
import { DocumentIntegrityReport } from "@/components/DocumentIntegrityReport";
import { CoHeirConsentCard } from "@/components/CoHeirConsentCard";
import { bhumiApi } from "@/lib/api-client";
import { DEMO_WALLETS } from "@/lib/demo-constants";
import { useLanguage } from "@/lib/i18n";
import type { TransferRequest, AiReport, Parcel, InheritanceRequest } from "@/lib/types";
import { shortenAddress } from "@/lib/wallet";

const STATUS_BADGE: Record<string, string> = {
  PendingBuyer: "bg-amber-100 text-amber-800 border-amber-200",
  PendingRegistrar: "bg-blue-100 text-blue-800 border-blue-200",
  Completed: "bg-green-100 text-green-800 border-green-200",
  Rejected: "bg-red-100 text-red-800 border-red-200",
};

export default function DashboardTransfersPage() {
  const { t } = useLanguage();
  const [transfers, setTransfers] = useState<TransferRequest[]>([]);
  const [inheritances, setInheritances] = useState<InheritanceRequest[]>([]);
  const [parcelsMap, setParcelsMap] = useState<Record<number, Parcel>>({});
  const [paymentSummaryMap, setPaymentSummaryMap] = useState<
    Record<
      number,
      { sellerOk: boolean; govOk: boolean; sellerStatus: string; govStatus: string }
    >
  >({});
  const [enforcePaymentGates, setEnforcePaymentGates] = useState(false);
  const [reports, setReports] = useState<Record<number, AiReport>>({});
  const [finalizedHashes, setFinalizedHashes] = useState<Record<number, string>>({});
  const [loading, setLoading] = useState<number | null>(null);
  const [inhBusy, setInhBusy] = useState<string | null>(null);

  const load = () => {
    bhumiApi
      .getTransfers(DEMO_WALLETS.registrar, "REGISTRAR")
      .then((trs) => {
        setTransfers(trs);
        trs.forEach((tr) => {
          bhumiApi
            .getPaymentOverview(tr.parcelId, tr.id)
            .then((ov) => {
              const rec = ov.reconciliation;
              if (!rec) return;
              setPaymentSummaryMap((prev) => ({
                ...prev,
                [tr.id]: {
                  sellerOk: rec.sellerPaymentVerified,
                  govOk: rec.govPaymentVerified,
                  sellerStatus: rec.latestSellerPayment?.paymentStatus || "Pending",
                  govStatus: rec.latestGovPayment?.paymentStatus || ov.gatewayStatus.govStatusLabel,
                },
              }));
            })
            .catch(() => {});
        });
      })
      .catch(() => {});
    bhumiApi.getInheritances().then(setInheritances).catch(() => {});
    bhumiApi
      .getParcels()
      .then((list) => {
        const map: Record<number, Parcel> = {};
        for (const p of list) map[p.id] = p;
        setParcelsMap(map);
      })
      .catch(() => {});
  };

  const decideInheritance = async (requestId: string, decision: "Approved" | "Rejected") => {
    setInhBusy(requestId);
    try {
      await bhumiApi.approveInheritance({ requestId, decision });
      load();
    } catch (e) {
      alert(e instanceof Error ? e.message : "Inheritance approval failed");
    } finally {
      setInhBusy(null);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const finalize = async (tid: number, parcelId: number) => {
    const report = reports[tid];
    if (report && (report.verdict === "LIKELY_FORGED" || report.riskScore >= 70)) {
      alert("Cannot finalize — document flagged as LIKELY_FORGED. Override not permitted.");
      return;
    }
    setLoading(tid);
    try {
      const res = await bhumiApi.chainAction({
        action: "registrarFinalize",
        registrar: DEMO_WALLETS.registrar,
        transferId: tid,
        enforcePaymentGates,
      });
      if (res.verificationHash) {
        setFinalizedHashes((prev) => ({ ...prev, [tid]: res.verificationHash! }));
      }
      await bhumiApi.scanFraud({ transferId: tid, parcelId });
      load();
    } catch (e) {
      alert(e instanceof Error ? e.message : "Finalize failed");
    } finally {
      setLoading(null);
    }
  };

  const reject = async (tid: number) => {
    const reason = window.prompt("Enter reason for rejection:");
    if (!reason) return;
    setLoading(tid);
    try {
      await bhumiApi.chainAction({
        action: "reject",
        actor: DEMO_WALLETS.registrar,
        transferId: tid,
        reason,
      });
      load();
    } catch (e) {
      alert(e instanceof Error ? e.message : "Rejection failed");
    } finally {
      setLoading(null);
    }
  };

  const runDocCheck = async (tid: number, parcelId: number, fallbackHash?: string) => {
    try {
      const data = await bhumiApi.getParcel(parcelId);
      if (data.document) {
        const report = await bhumiApi.verifyDocument({
          url: data.document.url,
          sha256: data.document.sha256,
          parcelId,
        });
        setReports((r) => ({ ...r, [tid]: report }));
      } else if (fallbackHash) {
        const report = await bhumiApi.verifyDocument({
          sha256: fallbackHash,
          parcelId,
        });
        setReports((r) => ({ ...r, [tid]: report }));
      } else {
        alert("No title document attached to this parcel yet.");
      }
    } catch (e) {
      alert(e instanceof Error ? e.message : "Failed to run document check");
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-surface-light">
      <Navbar />
      <PageHeader
        title={t.queuePageTitle}
        hindiTitle="पंजीयक हस्तांतरण कतार"
        subtitle={t.queuePageSub}
        breadcrumbs={[{ label: t.grpRegistrar, href: "/dashboard" }, { label: t.linkTransferQueue }]}
      />

      <main id="main-content" className="flex-1 py-10 px-4 md:px-8">
        <div className="max-w-4xl mx-auto space-y-5">
          {transfers.length === 0 && (
            <div className="gov-card p-6 text-center text-gov-muted space-y-3">
              <p>No transfers recorded yet.</p>
              <Link href="/portal/transfer" className="gov-btn-primary inline-flex text-sm">
                Initiate a Transfer →
              </Link>
            </div>
          )}

          {transfers.map((tItem) => (
            <div key={tItem.id} className="gov-card-elevated p-6">
              <div className="flex items-start justify-between gap-4 flex-wrap">
                <div>
                  <p className="font-mono font-bold text-gov-blue">Transfer #{tItem.id}</p>
                  <p className="text-sm text-gov-muted mt-1">
                    {t.parcelWord} #{tItem.parcelId} · {shortenAddress(tItem.seller)} → {shortenAddress(tItem.buyer)}
                  </p>
                </div>
                <span
                  className={`text-xs font-semibold px-2.5 py-1 rounded border ${
                    STATUS_BADGE[tItem.status] || "bg-slate-100 text-slate-700 border-slate-200"
                  }`}
                >
                  {tItem.status}
                </span>
              </div>

              {tItem.status === "PendingBuyer" && (
                <p className="text-xs text-amber-700 mt-3">
                  Waiting for Buyer signature —{" "}
                  <Link href="/portal/approvals" className="underline font-semibold">
                    {t.approvalsPageTitle} →
                  </Link>
                </p>
              )}

              {parcelsMap[tItem.parcelId]?.escrow?.active && (
                <div className="mt-3 p-2.5 rounded bg-gov-blue-light border border-gov-blue/25 text-xs text-gov-navy">
                  <strong>Smart Escrow Locked:</strong> Declared Sale Price ₹
                  {parcelsMap[tItem.parcelId].escrow!.declaredPrice.toLocaleString("en-IN")} · Stamp
                  Duty ₹{parcelsMap[tItem.parcelId].escrow!.stampDuty.toLocaleString("en-IN")} (Auto-settles on finalization)
                </div>
              )}

              {(tItem.sellerProof || tItem.buyerProof) && (
                <div className="mt-3 grid sm:grid-cols-2 gap-3 text-xs">
                  {tItem.sellerProof && (
                    <div className="p-2.5 rounded bg-green-50/70 border border-green-200 flex items-center gap-2.5">
                      {tItem.sellerProof.signatureDataUrl && (
                        <img
                          src={tItem.sellerProof.signatureDataUrl}
                          alt="Seller Proof"
                          className="h-10 bg-white border border-slate-200 rounded p-0.5 shrink-0"
                        />
                      )}
                      <div className="min-w-0">
                        <p className="font-bold text-gov-green">Seller Signed (Before Sale)</p>
                        <p className="text-gov-navy truncate">{tItem.sellerProof.label}</p>
                        <p className="font-mono text-[10px] text-gov-muted truncate">
                          {tItem.sellerProof.signerName}
                        </p>
                      </div>
                    </div>
                  )}
                  {tItem.buyerProof && (
                    <div className="p-2.5 rounded bg-blue-50/70 border border-blue-200 flex items-center gap-2.5">
                      {tItem.buyerProof.signatureDataUrl && (
                        <img
                          src={tItem.buyerProof.signatureDataUrl}
                          alt="Buyer Proof"
                          className="h-10 bg-white border border-slate-200 rounded p-0.5 shrink-0"
                        />
                      )}
                      <div className="min-w-0">
                        <p className="font-bold text-gov-blue">Buyer Signed (Purchase)</p>
                        <p className="text-gov-navy truncate">{tItem.buyerProof.label}</p>
                        <p className="font-mono text-[10px] text-gov-muted truncate">
                          {tItem.buyerProof.signerName}
                        </p>
                      </div>
                    </div>
                  )}
                </div>
              )}

              {tItem.status !== "Completed" &&
                parcelsMap[tItem.parcelId]?.heirs &&
                parcelsMap[tItem.parcelId].heirs!.length > 1 && (
                  <div className="mt-4">
                    <CoHeirConsentCard
                      parcelId={tItem.parcelId}
                      heirs={parcelsMap[tItem.parcelId].heirs!}
                      onSigned={load}
                      compact={true}
                    />
                  </div>
                )}

              {reports[tItem.id] && (
                <div className="mt-4">
                  <DocumentIntegrityReport report={reports[tItem.id]} />
                </div>
              )}

              {finalizedHashes[tItem.id] && (
                <p className="text-xs font-mono text-gov-green bg-green-50 border border-green-200 rounded p-2 mt-3 break-all">
                  Finalized · Verification Hash: {finalizedHashes[tItem.id]}
                </p>
              )}

              {paymentSummaryMap[tItem.id] && (
                <div className="mt-3 p-3 rounded bg-slate-50 border border-slate-200 text-xs flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap gap-2">
                    <span
                      className={`px-2 py-0.5 rounded font-semibold ${
                        paymentSummaryMap[tItem.id].sellerOk
                          ? "bg-green-100 text-gov-green"
                          : "bg-amber-100 text-amber-800"
                      }`}
                    >
                      Seller Payment: {paymentSummaryMap[tItem.id].sellerStatus}
                    </span>
                    <span
                      className={`px-2 py-0.5 rounded font-semibold ${
                        paymentSummaryMap[tItem.id].govOk
                          ? "bg-green-100 text-gov-green"
                          : "bg-amber-100 text-amber-800"
                      }`}
                    >
                      Gov Registration Fee: {paymentSummaryMap[tItem.id].govStatus}
                    </span>
                  </div>
                  <div className="flex items-center gap-3">
                    <label className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-gov-navy cursor-pointer">
                      <input
                        type="checkbox"
                        checked={enforcePaymentGates}
                        onChange={(e) => setEnforcePaymentGates(e.target.checked)}
                      />
                      Strict Payment Gate
                    </label>
                    <Link
                      href={`/payments?parcelId=${tItem.parcelId}`}
                      className="text-gov-blue font-semibold hover:underline"
                    >
                      Open Payments →
                    </Link>
                  </div>
                </div>
              )}

              <div className="flex gap-3 mt-4 flex-wrap items-center">
                <button
                  onClick={() => runDocCheck(tItem.id, tItem.parcelId, tItem.newDocumentHash)}
                  className="gov-btn-secondary text-sm"
                >
                  {t.runAiCheck}
                </button>
                <button
                  onClick={() => finalize(tItem.id, tItem.parcelId)}
                  disabled={loading === tItem.id || tItem.status !== "PendingRegistrar"}
                  className="gov-btn-primary text-sm disabled:opacity-40"
                >
                  {loading === tItem.id ? t.finalizing : t.finalizeOnChain}
                </button>
                <button
                  onClick={() => reject(tItem.id)}
                  disabled={loading === tItem.id || tItem.status !== "PendingRegistrar"}
                  className="px-4 py-2 bg-red-100 text-red-700 hover:bg-red-200 rounded-md font-semibold text-sm disabled:opacity-40 transition-colors"
                >
                  {t.rejectTransfer}
                </button>

                {tItem.status === "Completed" && (
                  <div className="ml-auto flex gap-2">
                    <a
                      href={`/api/bhumi?op=certificate&id=${tItem.parcelId}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="gov-btn-primary text-xs inline-flex items-center gap-1.5"
                    >
                      <Download className="w-3.5 h-3.5" /> {t.downloadCertificate}
                    </a>
                    <Link
                      href={`/verify/${tItem.parcelId}`}
                      className="gov-btn-secondary text-xs inline-flex items-center gap-1"
                    >
                      {t.verifyBtn} <ArrowRight className="w-3.5 h-3.5" />
                    </Link>
                    <Link
                      href={`/passbook?parcelId=${tItem.parcelId}`}
                      className="gov-btn-saffron text-xs inline-flex items-center gap-1"
                    >
                      Digital Passbook
                    </Link>
                  </div>
                )}
              </div>
            </div>
          ))}

          {/* Digital Inheritance (Warasat) Registrar Approvals */}
          <div className="pt-6 border-t border-gov-border space-y-4">
            <div className="flex items-center justify-between flex-wrap gap-2">
              <h2 className="gov-section-title">Digital Inheritance Mutation Queue (Warasat)</h2>
              <div className="flex items-center gap-4">
                <Link href="/portal/agreement" className="text-xs font-semibold text-gov-blue hover:underline">
                  Sale Agreement Milestones →
                </Link>
                <Link href="/portal/grievance" className="text-xs font-semibold text-gov-blue hover:underline">
                  Open Grievance Registrar Desk →
                </Link>
              </div>
            </div>
            {inheritances.length === 0 && (
              <p className="text-sm text-gov-muted">No inheritance mutation requests queued.</p>
            )}
            {inheritances.map((r) => (
              <div key={r.requestId} className="gov-card p-5 border border-slate-200 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="font-mono font-bold text-gov-blue">
                      {r.requestId} · {t.parcelWord} #{r.parcelId}
                    </p>
                    <p className="text-sm text-gov-navy mt-0.5">
                      Deceased: <strong>{r.deceasedOwnerName}</strong> → Legal Heir:{" "}
                      <strong>{r.heirName}</strong> ({r.heirRelation})
                    </p>
                    <p className="text-xs font-mono text-gov-muted mt-0.5">
                      Death Cert: {r.deathCertNumber} · Heir Wallet: {shortenAddress(r.heirWallet)}
                    </p>
                  </div>
                  <span
                    className={`text-xs font-semibold px-2.5 py-1 rounded border ${
                      r.status === "Approved"
                        ? "bg-green-100 text-gov-green border-green-200"
                        : r.status === "Rejected"
                        ? "bg-red-100 text-red-700 border-red-200"
                        : "bg-blue-100 text-blue-800 border-blue-200"
                    }`}
                  >
                    {r.status}
                  </span>
                </div>

                {r.biometricProof && (
                  <p className="text-xs text-gov-green font-semibold">
                    Heir e-KYC Proof: {r.biometricProof.label} ({r.biometricProof.signerName})
                  </p>
                )}

                {r.registrarRemarks && (
                  <p className="text-xs bg-slate-50 border border-slate-200 p-2 rounded text-gov-navy">
                    {r.registrarRemarks} {r.txHash ? `· Tx: ${r.txHash}` : ""}
                  </p>
                )}

                {r.status === "PendingRegistrar" && (
                  <div className="flex gap-2 flex-wrap">
                    <button
                      type="button"
                      onClick={() => decideInheritance(r.requestId, "Approved")}
                      disabled={inhBusy === r.requestId}
                      className="gov-btn-primary text-xs disabled:opacity-40"
                    >
                      {inhBusy === r.requestId ? "Mutating…" : "Approve & Mutate Ownership"}
                    </button>
                    <button
                      type="button"
                      onClick={() => decideInheritance(r.requestId, "Rejected")}
                      disabled={inhBusy === r.requestId}
                      className="px-3 py-1.5 bg-red-100 text-red-700 hover:bg-red-200 rounded-md font-semibold text-xs disabled:opacity-40"
                    >
                      Reject
                    </button>
                  </div>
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
