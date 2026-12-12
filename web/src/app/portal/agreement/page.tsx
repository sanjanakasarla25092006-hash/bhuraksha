"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  FileSignature,
  CheckCircle2,
  Clock,
  AlertTriangle,
  PauseCircle,
  XCircle,
  ArrowRight,
  Download,
  Scale,
  IndianRupee,
} from "lucide-react";
import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";
import { PageHeader } from "@/components/PageHeader";
import { CoHeirConsentCard } from "@/components/CoHeirConsentCard";
import { bhumiApi } from "@/lib/api-client";
import { DEMO_WALLETS } from "@/lib/demo-constants";
import type { AgreementStatus, Parcel, SaleAgreement } from "@/lib/types";

const AGR_BADGE: Record<AgreementStatus, string> = {
  DraftAgreement: "bg-slate-100 text-slate-700 border-slate-300",
  RegisteredActive: "bg-blue-100 text-blue-800 border-blue-200",
  PaymentDelayed: "bg-amber-100 text-amber-800 border-amber-200",
  PaymentMissed: "bg-orange-100 text-orange-800 border-orange-200",
  DisputePaused: "bg-red-100 text-red-800 border-red-200",
  CancelledWithRefund: "bg-slate-200 text-slate-800 border-slate-300",
  ReadyForFinalDeed: "bg-emerald-100 text-emerald-800 border-emerald-200",
  Completed: "bg-green-100 text-gov-green border-green-200",
};

export default function SaleAgreementPortalPage() {
  const [parcels, setParcels] = useState<Parcel[]>([]);
  const [agreements, setAgreements] = useState<SaleAgreement[]>([]);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [notice, setNotice] = useState("");
  const [errorMsg, setErrorMsg] = useState("");
  const [txRefMap, setTxRefMap] = useState<Record<string, string>>({});

  // Create form state
  const [parcelId, setParcelId] = useState(2);
  const [sellerName, setSellerName] = useState("Suresh Patil");
  const [buyerName, setBuyerName] = useState("Ramesh Goud");
  const [buyerWallet, setBuyerWallet] = useState(DEMO_WALLETS.seller);
  const [totalPrice, setTotalPrice] = useState(6000000);
  const [advanceAmount, setAdvanceAmount] = useState(1200000);
  const [installmentCount, setInstallmentCount] = useState(3);
  const [firstDueDate, setFirstDueDate] = useState("2026-12-20");
  const [cancellationTerms, setCancellationTerms] = useState(
    "Legal Cancellation Clause: 90% refund of principal paid after 10% agreed damages; zero automatic land confiscation."
  );
  const [agreementFile, setAgreementFile] = useState<File | null>(null);
  const [creating, setCreating] = useState(false);

  const parcelById = Object.fromEntries(parcels.map((p) => [p.id, p]));

  const load = () => {
    bhumiApi.getParcels().then(setParcels).catch(() => {});
    bhumiApi.getAgreements().then(setAgreements).catch(() => {});
  };

  useEffect(() => {
    load();
  }, []);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreating(true);
    setNotice("");
    setErrorMsg("");
    try {
      let docHash: string | undefined;
      if (agreementFile) {
        const up = await bhumiApi.uploadDocument(agreementFile, parcelId);
        docHash = up.sha256;
      }
      const created = await bhumiApi.createAgreement({
        parcelId,
        sellerName,
        buyerName,
        buyerWallet,
        totalPrice,
        advanceAmount,
        installmentCount,
        firstDueDate,
        cancellationTerms,
        sellerSigned: true,
        buyerSigned: true,
        agreementDocHash: docHash,
      });
      setNotice(`Agreement ${created.agreementId} drafted for Parcel #${parcelId}. Register with SRO below.`);
      setAgreementFile(null);
      load();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Failed to create agreement");
    } finally {
      setCreating(false);
    }
  };

  const runAction = async (
    agreementId: string,
    action:
      | "register"
      | "payInstallment"
      | "markDelayed"
      | "markMissed"
      | "raiseDispute"
      | "resumeWorkflow"
      | "cancelWithRefund"
      | "completeFinalTransfer",
    installmentIndex?: number
  ) => {
    setBusyId(agreementId);
    setNotice("");
    setErrorMsg("");
    try {
      const updated = await bhumiApi.agreementAction({
        agreementId,
        action,
        installmentIndex,
        txRef: txRefMap[agreementId] || undefined,
      });
      setNotice(updated.lastEventNote || `Agreement ${agreementId} updated.`);
      load();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Action failed");
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-surface-light">
      <Navbar />
      <PageHeader
        title="Installment Sale Agreement & Milestone Escrow"
        hindiTitle="पंजीकृत विक्रय अनुबंध एवं किश्त निगरानी"
        subtitle="Phase-wise property payments with SRO agreement registration, smart-contract balance tracking & legally compliant default/refund safeguards"
        breadcrumbs={[{ label: "Citizen Portal", href: "/portal/parcels" }, { label: "Sale Agreement" }]}
      />

      <main id="main-content" className="flex-1 py-10 px-4 md:px-8">
        <div className="max-w-5xl mx-auto space-y-8">
          {/* Legal Safeguard Principle Callout */}
          <div className="gov-card p-5 bg-gov-blue-light/60 border border-gov-blue/25 flex items-start gap-3">
            <Scale className="w-6 h-6 text-gov-blue shrink-0 mt-0.5" />
            <div className="text-xs text-gov-navy space-y-1">
              <p className="font-bold text-sm">
                Non-Confiscatory Legal Smart-Contract Safeguard
              </p>
              <p>
                Under Indian property law, blockchain tracks agreed milestones &amp; outstanding balance,
                sends delay reminders or missed-payment notices, and pauses cleanly on disputes —{" "}
                <strong>it never auto-confiscates land or reverts title arbitrarily</strong>. Cancellations
                and refunds follow the registered Sale Agreement and applicable law.
              </p>
            </div>
          </div>

          {notice && (
            <div className="p-4 rounded-lg bg-green-50 border border-green-200 text-sm text-gov-green font-medium">
              {notice}
            </div>
          )}
          {errorMsg && (
            <div className="p-4 rounded-lg bg-red-50 border border-red-200 text-sm text-red-700 font-medium">
              {errorMsg}
            </div>
          )}

          {/* Active & Seeded Agreements Monitor */}
          <div className="space-y-6">
            <h2 className="gov-section-title">Registered Sale Agreements &amp; Milestone Tracker</h2>
            {agreements.map((agr) => {
              const pct =
                agr.totalPrice > 0
                  ? Math.min(100, Math.round((agr.paidTotal / agr.totalPrice) * 100))
                  : 0;
              const pObj = parcelById[agr.parcelId];
              const isBusy = busyId === agr.agreementId;

              return (
                <div
                  key={agr.agreementId}
                  className="gov-card-elevated p-6 border border-slate-200 space-y-5"
                >
                  <div className="flex flex-wrap items-start justify-between gap-4">
                    <div>
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-mono font-bold text-gov-blue text-base">
                          {agr.agreementId}
                        </span>
                        <span className="text-xs font-mono bg-slate-100 px-2 py-0.5 rounded">
                          Parcel #{agr.parcelId}
                        </span>
                        {agr.agreementRegNo && (
                          <span className="text-xs font-mono bg-green-50 text-gov-green border border-green-200 px-2 py-0.5 rounded">
                            {agr.agreementRegNo}
                          </span>
                        )}
                      </div>
                      <p className="text-sm text-gov-navy mt-1">
                        Seller: <strong>{agr.sellerName}</strong> → Buyer:{" "}
                        <strong>{agr.buyerName}</strong>
                      </p>
                    </div>
                    <span
                      className={`text-xs font-bold px-3 py-1 rounded border ${AGR_BADGE[agr.status]}`}
                    >
                      {agr.status}
                    </span>
                  </div>

                  {/* Smart Contract Balance KPI Strip */}
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-3 text-xs">
                    <div className="p-3 rounded bg-slate-50 border border-slate-200">
                      <p className="text-gov-muted">Agreed Total Price</p>
                      <p className="font-bold text-gov-navy text-sm mt-0.5">
                        ₹{agr.totalPrice.toLocaleString("en-IN")}
                      </p>
                    </div>
                    <div className="p-3 rounded bg-green-50 border border-green-200">
                      <p className="text-gov-green font-semibold">Paid &amp; Verified</p>
                      <p className="font-bold text-gov-green text-sm mt-0.5">
                        ₹{agr.paidTotal.toLocaleString("en-IN")} ({pct}%)
                      </p>
                    </div>
                    <div className="p-3 rounded bg-amber-50 border border-amber-200">
                      <p className="text-amber-800 font-semibold">Outstanding Balance</p>
                      <p className="font-bold text-amber-900 text-sm mt-0.5">
                        ₹{agr.outstandingBalance.toLocaleString("en-IN")}
                      </p>
                    </div>
                    <div className="p-3 rounded bg-slate-50 border border-slate-200">
                      <p className="text-gov-muted">Parties Signed</p>
                      <p className="font-bold text-gov-navy text-sm mt-0.5">
                        Seller {agr.sellerSigned ? "✓" : "Pending"} · Buyer{" "}
                        {agr.buyerSigned ? "✓" : "Pending"}
                      </p>
                    </div>
                  </div>

                  {/* Progress Bar */}
                  <div className="w-full h-2.5 bg-slate-100 rounded-full overflow-hidden border border-slate-200">
                    <div
                      className={`h-full transition-all duration-500 ${
                        agr.status === "CancelledWithRefund"
                          ? "bg-slate-400"
                          : agr.status === "DisputePaused"
                          ? "bg-red-500"
                          : "bg-gov-green"
                      }`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>

                  {agr.lastEventNote && (
                    <p className="text-xs bg-slate-50 border border-slate-200 rounded p-3 text-gov-navy">
                      <strong>Smart Contract Log:</strong> {agr.lastEventNote}
                    </p>
                  )}

                  {agr.refundAmount !== undefined && (
                    <p className="text-xs bg-slate-100 border border-slate-300 rounded p-3 text-gov-navy font-semibold">
                      Legal Refund Authorized: ₹{agr.refundAmount.toLocaleString("en-IN")} per{" "}
                      &ldquo;{agr.cancellationTerms}&rdquo;
                    </p>
                  )}

                  {/* Payment Milestones Table */}
                  <div className="overflow-x-auto">
                    <table className="w-full text-xs border border-slate-200 rounded-md overflow-hidden">
                      <thead className="bg-slate-100 text-gov-navy">
                        <tr>
                          <th className="text-left p-2.5">Milestone</th>
                          <th className="text-left p-2.5">Due Date</th>
                          <th className="text-left p-2.5">Amount</th>
                          <th className="text-left p-2.5">Status</th>
                          <th className="text-left p-2.5">Tx Reference</th>
                          <th className="text-left p-2.5">Action</th>
                        </tr>
                      </thead>
                      <tbody>
                        {agr.installments.map((inst) => (
                          <tr key={inst.index} className="border-t border-slate-200 bg-white">
                            <td className="p-2.5 font-semibold text-gov-navy">{inst.label}</td>
                            <td className="p-2.5 font-mono text-gov-muted">{inst.dueDate}</td>
                            <td className="p-2.5 font-bold">
                              ₹{inst.amount.toLocaleString("en-IN")}
                            </td>
                            <td className="p-2.5">
                              <span
                                className={`px-2 py-0.5 rounded font-bold ${
                                  inst.status === "Paid"
                                    ? "bg-green-100 text-gov-green"
                                    : inst.status === "Missed"
                                    ? "bg-red-100 text-red-700"
                                    : inst.status === "Delayed"
                                    ? "bg-amber-100 text-amber-800"
                                    : "bg-slate-100 text-slate-700"
                                }`}
                              >
                                {inst.status}
                              </span>
                            </td>
                            <td className="p-2.5 font-mono text-[11px]">
                              {inst.txRef || "—"}
                            </td>
                            <td className="p-2.5">
                              {inst.status !== "Paid" &&
                                agr.status !== "CancelledWithRefund" &&
                                agr.status !== "Completed" && (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      runAction(agr.agreementId, "payInstallment", inst.index)
                                    }
                                    disabled={isBusy || agr.status === "DisputePaused"}
                                    className="px-2.5 py-1 rounded bg-gov-blue text-white hover:bg-gov-navy font-semibold disabled:opacity-40"
                                  >
                                    Record Paid ✓
                                  </button>
                                )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>

                  {/* Co-Heir Check if Parcel #1 / Ancestral */}
                  {pObj?.heirs && pObj.heirs.length > 1 && agr.status !== "Completed" && (
                    <CoHeirConsentCard
                      parcelId={agr.parcelId}
                      heirs={pObj.heirs}
                      onSigned={load}
                      compact={true}
                    />
                  )}

                  {/* Workflow & Default-Handling Controls */}
                  {agr.status !== "Completed" && agr.status !== "CancelledWithRefund" && (
                    <div className="pt-3 border-t border-slate-200 space-y-3">
                      <div className="flex flex-wrap gap-2 items-center">
                        <input
                          type="text"
                          value={txRefMap[agr.agreementId] || ""}
                          onChange={(e) =>
                            setTxRefMap((prev) => ({ ...prev, [agr.agreementId]: e.target.value }))
                          }
                          placeholder="Optional UTR / Tx Ref (e.g. UTR-SBI-992104)"
                          className="gov-input text-xs py-1.5 w-64 font-mono"
                        />

                        {agr.status === "DraftAgreement" && (
                          <button
                            type="button"
                            onClick={() => runAction(agr.agreementId, "register")}
                            disabled={isBusy}
                            className="gov-btn-primary text-xs py-1.5 px-3"
                          >
                            Register Agreement with SRO
                          </button>
                        )}

                        {agr.outstandingBalance > 0 && agr.status !== "DisputePaused" && (
                          <>
                            <button
                              type="button"
                              onClick={() => runAction(agr.agreementId, "markDelayed")}
                              disabled={isBusy}
                              className="px-3 py-1.5 rounded bg-amber-100 text-amber-800 hover:bg-amber-200 text-xs font-semibold inline-flex items-center gap-1"
                            >
                              <Clock className="w-3.5 h-3.5" /> Payment Delayed → Reminder
                            </button>
                            <button
                              type="button"
                              onClick={() => runAction(agr.agreementId, "markMissed")}
                              disabled={isBusy}
                              className="px-3 py-1.5 rounded bg-orange-100 text-orange-800 hover:bg-orange-200 text-xs font-semibold inline-flex items-center gap-1"
                            >
                              <AlertTriangle className="w-3.5 h-3.5" /> Payment Missed → Notify Both
                            </button>
                            <button
                              type="button"
                              onClick={() => runAction(agr.agreementId, "raiseDispute")}
                              disabled={isBusy}
                              className="px-3 py-1.5 rounded bg-red-100 text-red-700 hover:bg-red-200 text-xs font-semibold inline-flex items-center gap-1"
                            >
                              <PauseCircle className="w-3.5 h-3.5" /> Dispute → Pause Workflow
                            </button>
                          </>
                        )}

                        {(agr.status === "DisputePaused" ||
                          agr.status === "PaymentDelayed" ||
                          agr.status === "PaymentMissed") && (
                          <button
                            type="button"
                            onClick={() => runAction(agr.agreementId, "resumeWorkflow")}
                            disabled={isBusy}
                            className="px-3 py-1.5 rounded bg-blue-600 text-white hover:bg-blue-700 text-xs font-semibold"
                          >
                            Resume After Settlement / Cure
                          </button>
                        )}

                        <button
                          type="button"
                          onClick={() => runAction(agr.agreementId, "cancelWithRefund")}
                          disabled={isBusy}
                          className="px-3 py-1.5 rounded border border-slate-300 bg-white hover:bg-slate-100 text-gov-navy text-xs font-semibold inline-flex items-center gap-1"
                        >
                          <XCircle className="w-3.5 h-3.5 text-red-600" /> Cancel per Legal Refund (90%)
                        </button>

                        {agr.outstandingBalance === 0 && (
                          <button
                            type="button"
                            onClick={() => runAction(agr.agreementId, "completeFinalTransfer")}
                            disabled={isBusy}
                            className="gov-btn-primary text-xs py-2 px-4 inline-flex items-center gap-1.5 ml-auto"
                          >
                            <CheckCircle2 className="w-4 h-4" /> Complete Final Ownership Transfer{" "}
                            <ArrowRight className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                  )}

                  {agr.status === "Completed" && (
                    <div className="pt-3 border-t border-green-200 flex items-center justify-between flex-wrap gap-3">
                      <span className="text-xs font-bold text-gov-green">
                        ✓ Final Sale Deed Registered · On-Chain Ownership Transferred to {agr.buyerName}
                      </span>
                      <a
                        href={`/api/bhumi?op=certificate&id=${agr.parcelId}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="gov-btn-primary text-xs inline-flex items-center gap-1.5"
                      >
                        <Download className="w-3.5 h-3.5" /> Download Land Title Certificate
                      </a>
                      <Link
                        href={`/passbook?parcelId=${agr.parcelId}`}
                        className="gov-btn-saffron text-xs inline-flex items-center gap-1.5"
                      >
                        Open Digital Passbook →
                      </Link>
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          {/* Draft New Agreement Form */}
          <form onSubmit={handleCreate} className="gov-card-elevated p-6 md:p-8 space-y-4">
            <div className="flex items-center gap-2">
              <FileSignature className="w-5 h-5 text-gov-blue" />
              <h2 className="font-bold text-gov-navy">Create New Installment Sale Agreement</h2>
            </div>

            <div className="grid md:grid-cols-3 gap-4">
              <div>
                <label className="metric-label">Select Parcel</label>
                <select
                  className="gov-input mt-1 text-sm"
                  value={parcelId}
                  onChange={(e) => setParcelId(Number(e.target.value))}
                >
                  {(parcels.length > 0
                    ? parcels
                    : [{ id: 2, surveyNumber: "89/B", district: "Pune" }]
                  ).map((p) => (
                    <option key={p.id} value={p.id}>
                      Parcel #{p.id} · Survey {p.surveyNumber} ({p.district})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="metric-label">Seller Name</label>
                <input
                  required
                  className="gov-input mt-1 text-sm"
                  value={sellerName}
                  onChange={(e) => setSellerName(e.target.value)}
                />
              </div>
              <div>
                <label className="metric-label">Buyer Name</label>
                <input
                  required
                  className="gov-input mt-1 text-sm"
                  value={buyerName}
                  onChange={(e) => setBuyerName(e.target.value)}
                />
              </div>
              <div>
                <label className="metric-label">Total Agreed Price (₹)</label>
                <input
                  type="number"
                  required
                  min={100000}
                  step={50000}
                  className="gov-input mt-1 text-sm font-mono"
                  value={totalPrice}
                  onChange={(e) => setTotalPrice(Number(e.target.value) || 0)}
                />
              </div>
              <div>
                <label className="metric-label">Advance / Bayana (₹)</label>
                <input
                  type="number"
                  required
                  min={0}
                  step={50000}
                  className="gov-input mt-1 text-sm font-mono"
                  value={advanceAmount}
                  onChange={(e) => setAdvanceAmount(Number(e.target.value) || 0)}
                />
              </div>
              <div>
                <label className="metric-label">Remaining Installments</label>
                <input
                  type="number"
                  required
                  min={1}
                  max={12}
                  className="gov-input mt-1 text-sm font-mono"
                  value={installmentCount}
                  onChange={(e) => setInstallmentCount(Number(e.target.value) || 1)}
                />
              </div>
              <div>
                <label className="metric-label">First Payment Date</label>
                <input
                  type="date"
                  required
                  className="gov-input mt-1 text-sm font-mono"
                  value={firstDueDate}
                  onChange={(e) => setFirstDueDate(e.target.value)}
                />
              </div>
              <div className="md:col-span-2">
                <label className="metric-label">Buyer Wallet Address</label>
                <input
                  required
                  className="gov-input mt-1 text-sm font-mono"
                  value={buyerWallet}
                  onChange={(e) => setBuyerWallet(e.target.value)}
                />
              </div>
            </div>

            <div>
              <label className="metric-label">Legal Cancellation &amp; Refund Clause</label>
              <input
                className="gov-input mt-1 text-xs"
                value={cancellationTerms}
                onChange={(e) => setCancellationTerms(e.target.value)}
              />
            </div>

            <div>
              <label className="metric-label">Upload Executed Sale Agreement (PDF/Image)</label>
              <input
                type="file"
                accept="image/*,.pdf"
                className="gov-input mt-1 text-sm"
                onChange={(e) => setAgreementFile(e.target.files?.[0] ?? null)}
              />
            </div>

            <button
              type="submit"
              disabled={creating}
              className="gov-btn-primary text-sm inline-flex items-center gap-2 disabled:opacity-40"
            >
              <IndianRupee className="w-4 h-4" />
              {creating ? "Creating Sale Agreement…" : "Execute & Save Sale Agreement"}
            </button>

            <p className="text-xs text-gov-muted">
              Note: Installment per milestone = ₹
              {Math.round(Math.max(0, totalPrice - advanceAmount) / Math.max(1, installmentCount)).toLocaleString(
                "en-IN"
              )}
              .{" "}
              <Link href="/dashboard/transfers" className="text-gov-blue hover:underline">
                View Registrar Queue →
              </Link>
            </p>
          </form>
        </div>
      </main>
      <Footer />
    </div>
  );
}
