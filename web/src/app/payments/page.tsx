"use client";

import { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import { ArrowRight, CheckCircle2 } from "lucide-react";
import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";
import { PageHeader } from "@/components/PageHeader";
import { PaymentDashboardSection } from "@/components/PaymentDashboardSection";
import { bhumiApi } from "@/lib/api-client";
import { DEMO_WALLETS } from "@/lib/demo-constants";
import type { Parcel, TransferRequest } from "@/lib/types";

function PaymentsContent() {
  const searchParams = useSearchParams();
  const initialPid = Number(searchParams.get("parcelId") || "1") || 1;
  const [parcelId, setParcelId] = useState(initialPid);
  const [parcels, setParcels] = useState<Parcel[]>([]);
  const [transfers, setTransfers] = useState<TransferRequest[]>([]);
  const [selectedParcel, setSelectedParcel] = useState<Parcel | null>(null);

  const load = (pid = parcelId) => {
    bhumiApi.getParcels().then(setParcels).catch(() => {});
    bhumiApi.getTransfers(undefined, "REGISTRAR").then(setTransfers).catch(() => {});
    bhumiApi
      .getParcel(pid)
      .then((res) => setSelectedParcel(res.parcel))
      .catch(() => {});
  };

  useEffect(() => {
    load(parcelId);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [parcelId]);

  const activeTransfer = transfers.find(
    (t) =>
      t.parcelId === parcelId &&
      (t.status === "PendingBuyer" || t.status === "PendingRegistrar")
  );

  return (
    <main id="main-content" className="flex-1 py-10 px-4 md:px-8">
      <div className="max-w-6xl mx-auto space-y-6">
        {/* 11-Step Integrated Land Transfer & Payment Workflow Strip */}
        <div className="gov-card p-5 border border-slate-200">
          <div className="flex items-center justify-between flex-wrap gap-2 mb-3">
            <h2 className="font-bold text-gov-navy text-sm">
              11-Step Legal Registration &amp; Dual-Payment Safeguard Workflow
            </h2>
            <div className="flex gap-3 text-xs">
              <Link href="/portal/approvals" className="text-gov-blue hover:underline font-semibold">
                Buyer Approvals →
              </Link>
              <Link href="/dashboard/transfers" className="text-gov-blue hover:underline font-semibold">
                Registrar Queue →
              </Link>
            </div>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2 text-[11px]">
            {[
              "1-2. Seller & Buyer Sign",
              "3-4. AI Docs & Agreed Price",
              "5. Pay Seller (Razorpay)",
              "6. Pay Gov (Bhu Bharati)",
              "7-9. Reconcile & SRO Approve",
              "10-11. Blockchain & Passbook",
            ].map((step) => (
              <div
                key={step}
                className="p-2 rounded bg-slate-50 border border-slate-200 text-gov-navy font-medium flex items-center gap-1.5"
              >
                <CheckCircle2 className="w-3.5 h-3.5 text-gov-blue shrink-0" />
                <span>{step}</span>
              </div>
            ))}
          </div>
        </div>

        {/* Parcel Selector */}
        <div className="gov-card p-4 flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-semibold text-gov-navy">Select Property:</span>
            {parcels.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => setParcelId(p.id)}
                className={`px-3 py-1.5 rounded font-mono font-semibold transition-colors ${
                  parcelId === p.id
                    ? "bg-gov-blue text-white"
                    : "bg-slate-100 text-gov-navy hover:bg-gov-blue-light"
                }`}
              >
                Parcel #{p.id} · {p.surveyNumber}
              </button>
            ))}
          </div>

          {activeTransfer ? (
            <span className="font-mono text-gov-blue font-semibold">
              Active Transfer #{activeTransfer.id} ({activeTransfer.status})
            </span>
          ) : (
            <Link
              href={`/portal/transfer?parcelId=${parcelId}`}
              className="text-gov-blue font-semibold hover:underline inline-flex items-center gap-1"
            >
              Initiate Transfer for Parcel #{parcelId} <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          )}
        </div>

        {selectedParcel && (
          <PaymentDashboardSection
            parcel={selectedParcel}
            transferId={activeTransfer?.id}
            buyerWallet={activeTransfer?.buyer || DEMO_WALLETS.buyer}
            onPaymentUpdated={() => load(parcelId)}
          />
        )}
      </div>
    </main>
  );
}

export default function PaymentsDashboardPage() {
  return (
    <div className="min-h-screen flex flex-col bg-surface-light">
      <Navbar />
      <PageHeader
        title="Payment Dashboard (Seller & Government)"
        hindiTitle="भुगतान डैशबोर्ड — विक्रेता एवं सरकारी शुल्क"
        subtitle="Real-gateway Razorpay Buyer-to-Seller checkout + separate Telangana Bhu Bharati Government Registration Fee integration"
        breadcrumbs={[{ label: "Citizen Portal", href: "/portal/parcels" }, { label: "Payments" }]}
      />
      <Suspense fallback={<div className="py-16 text-center text-sm text-gov-muted">Loading payment dashboard…</div>}>
        <PaymentsContent />
      </Suspense>
      <Footer />
    </div>
  );
}
