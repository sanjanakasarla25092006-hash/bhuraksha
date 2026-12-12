"use client";

import { useCallback, useEffect, useState } from "react";
import {
  CreditCard,
  Landmark,
  CheckCircle2,
  Clock,
  AlertTriangle,
  ExternalLink,
  ShieldCheck,
  Receipt,
  IndianRupee,
} from "lucide-react";
import { bhumiApi } from "@/lib/api-client";
import type {
  AgreedSaleTerms,
  GovFeeBreakdown,
  Parcel,
  PaymentGatewayStatus,
  PaymentRecord,
  PaymentStatus,
} from "@/lib/types";

declare global {
  interface Window {
    Razorpay?: new (opts: Record<string, unknown>) => { open: () => void };
  }
}

const PAY_BADGE: Record<PaymentStatus, string> = {
  Pending: "bg-slate-100 text-slate-700 border-slate-300",
  Processing: "bg-blue-100 text-blue-800 border-blue-200",
  Successful: "bg-green-100 text-gov-green border-green-200",
  Failed: "bg-red-100 text-red-700 border-red-200",
  Refunded: "bg-amber-100 text-amber-800 border-amber-200",
};

function loadRazorpayCheckoutScript(): Promise<boolean> {
  return new Promise((resolve) => {
    if (typeof window === "undefined") return resolve(false);
    if (window.Razorpay) return resolve(true);
    const script = document.createElement("script");
    script.src = "https://checkout.razorpay.com/v1/checkout.js";
    script.async = true;
    script.onload = () => resolve(true);
    script.onerror = () => resolve(false);
    document.body.appendChild(script);
  });
}

export function PaymentDashboardSection({
  parcel,
  transferId,
  buyerWallet,
  sellerName = "Verified Seller",
  buyerName = "Verified Buyer",
  onPaymentUpdated,
}: {
  parcel: Parcel;
  transferId?: number;
  buyerWallet: string;
  sellerName?: string;
  buyerName?: string;
  onPaymentUpdated?: () => void;
}) {
  const [gw, setGw] = useState<PaymentGatewayStatus | null>(null);
  const [agreedTerms, setAgreedTerms] = useState<AgreedSaleTerms | null>(null);
  const [sellerPayments, setSellerPayments] = useState<PaymentRecord[]>([]);
  const [govPayments, setGovPayments] = useState<PaymentRecord[]>([]);
  const [sellerVerified, setSellerVerified] = useState(false);
  const [govVerified, setGovVerified] = useState(false);
  const [govFees, setGovFees] = useState<GovFeeBreakdown | null>(null);

  const [saleAmountInput, setSaleAmountInput] = useState<number>(5000000);
  const [busy, setBusy] = useState<string>("");
  const [notice, setNotice] = useState<string>("");
  const [errMsg, setErrMsg] = useState<string>("");

  const loadState = useCallback(async () => {
    try {
      const ov = await bhumiApi.getPaymentOverview(parcel.id, transferId);
      setGw(ov.gatewayStatus);
      if (ov.reconciliation) {
        setAgreedTerms(ov.reconciliation.agreedTerms);
        setSellerPayments(ov.reconciliation.sellerPayments);
        setGovPayments(ov.reconciliation.govPayments);
        setSellerVerified(ov.reconciliation.sellerPaymentVerified);
        setGovVerified(ov.reconciliation.govPaymentVerified);
        if (ov.reconciliation.agreedTerms?.agreedAmountInr) {
          setSaleAmountInput(ov.reconciliation.agreedTerms.agreedAmountInr);
        }
      }
      const fees = await bhumiApi.calculateGovFees({
        propertyId: parcel.id,
        transferId,
        agreedAmountInr: ov.reconciliation?.agreedTerms?.agreedAmountInr || saleAmountInput,
      });
      setGovFees(fees);
    } catch (e) {
      setErrMsg(e instanceof Error ? e.message : "Failed to load payment records");
    }
  }, [parcel.id, transferId, saleAmountInput]);

  useEffect(() => {
    loadState();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [parcel.id, transferId]);

  const confirmAgreedAmount = async () => {
    setBusy("agree");
    setNotice("");
    setErrMsg("");
    try {
      const saved = await bhumiApi.confirmAgreedSaleAmount({
        propertyId: parcel.id,
        transferId,
        agreedAmountInr: saleAmountInput,
        sellerWallet: parcel.owner,
        buyerWallet,
      });
      setAgreedTerms(saved);
      const fees = await bhumiApi.calculateGovFees({
        propertyId: parcel.id,
        transferId,
        agreedAmountInr: saved.agreedAmountInr,
      });
      setGovFees(fees);
      setNotice(`Confirmed agreed sale amount ₹${saved.agreedAmountInr.toLocaleString("en-IN")} on server.`);
      onPaymentUpdated?.();
    } catch (e) {
      setErrMsg(e instanceof Error ? e.message : "Could not confirm sale amount");
    } finally {
      setBusy("");
    }
  };

  const handlePaySellerRazorpay = async () => {
    setBusy("razorpay");
    setNotice("");
    setErrMsg("");
    try {
      const loaded = await loadRazorpayCheckoutScript();
      if (!loaded || !window.Razorpay) {
        throw new Error("Could not load official Razorpay Checkout script (checkout.razorpay.com).");
      }

      const orderRes = await bhumiApi.createRazorpayOrder({
        propertyId: parcel.id,
        transferId,
        buyerId: buyerWallet,
        sellerId: parcel.owner,
        amountInr: agreedTerms?.agreedAmountInr || saleAmountInput,
      });

      const rzp = new window.Razorpay({
        key: orderRes.checkout.keyId,
        amount: orderRes.checkout.amountPaise,
        currency: orderRes.checkout.currency,
        name: "BhuRaksha Property Settlement",
        description: `Purchase of Parcel #${parcel.id} (Survey ${parcel.surveyNumber})`,
        order_id: orderRes.checkout.orderId,
        handler: async (resp: {
          razorpay_order_id: string;
          razorpay_payment_id: string;
          razorpay_signature: string;
        }) => {
          try {
            const ver = await bhumiApi.verifyRazorpaySignature(resp);
            setNotice(ver.note);
            await loadState();
            onPaymentUpdated?.();
          } catch (ve) {
            setErrMsg(ve instanceof Error ? ve.message : "Server signature verification failed");
          }
        },
        prefill: {
          name: buyerName,
        },
        theme: { color: "#1E3A8A" },
      });
      rzp.open();
      await loadState();
    } catch (e) {
      setErrMsg(e instanceof Error ? e.message : "Failed to start Razorpay checkout");
    } finally {
      setBusy("");
    }
  };

  const handlePayGovFees = async () => {
    setBusy("gov");
    setNotice("");
    setErrMsg("");
    try {
      const res = await bhumiApi.initiateGovPayment({
        propertyId: parcel.id,
        transferId,
        buyerId: buyerWallet,
        agreedAmountInr: agreedTerms?.agreedAmountInr || saleAmountInput,
      });
      setNotice(`Authorized government payment initiated (${res.record.paymentId}). Redirecting…`);
      await loadState();
      onPaymentUpdated?.();
      if (res.redirectUrl) {
        window.open(res.redirectUrl, "_blank", "noopener,noreferrer");
      }
    } catch (e) {
      setErrMsg(e instanceof Error ? e.message : "Government gateway initiation unavailable");
    } finally {
      setBusy("");
    }
  };

  const latestSeller = sellerPayments[0] ?? null;
  const latestGov = govPayments[0] ?? null;

  return (
    <div className="space-y-5">
      {/* Property & Step 4 Agreed Sale Price Banner */}
      <div className="gov-card p-5 border border-slate-200 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="font-bold text-gov-navy text-base flex items-center gap-2">
              <IndianRupee className="w-5 h-5 text-gov-blue" />
              Property Valuation &amp; Agreed Sale Confirmation
            </h3>
            <p className="text-xs text-gov-muted mt-0.5">
              Property #{parcel.id} · Survey <strong>{parcel.surveyNumber}</strong> ({parcel.district} ·{" "}
              {parcel.area.toLocaleString()} sq.ft) · Seller: <strong>{sellerName}</strong> → Buyer:{" "}
              <strong>{buyerName}</strong>
            </p>
          </div>
          {agreedTerms && (
            <span className="text-xs font-bold px-2.5 py-1 rounded bg-green-100 text-gov-green border border-green-200">
              Agreed Sale Price Confirmed: ₹{agreedTerms.agreedAmountInr.toLocaleString("en-IN")}
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-end gap-3">
          <div className="flex-1 min-w-[200px]">
            <label className="metric-label">Agreed Sale Amount (₹ INR)</label>
            <input
              type="number"
              min={1000}
              step={50000}
              value={saleAmountInput}
              onChange={(e) => setSaleAmountInput(Number(e.target.value) || 0)}
              className="gov-input mt-1 text-sm font-mono"
            />
          </div>
          <button
            type="button"
            onClick={confirmAgreedAmount}
            disabled={busy === "agree" || saleAmountInput <= 0}
            className="gov-btn-secondary text-xs py-2.5 px-4 disabled:opacity-40"
          >
            {busy === "agree" ? "Saving…" : "Confirm Agreed Sale Amount"}
          </button>
        </div>

        {notice && (
          <div className="p-3 rounded bg-blue-50 border border-blue-200 text-xs text-gov-blue font-medium">
            {notice}
          </div>
        )}
        {errMsg && (
          <div className="p-3 rounded bg-red-50 border border-red-200 text-xs text-red-700 font-medium">
            {errMsg}
          </div>
        )}
      </div>

      {/* Two Separate Cards: A. Buyer -> Seller (Razorpay) | B. Buyer -> Government (Bhu Bharati) */}
      <div className="grid lg:grid-cols-2 gap-6">
        {/* Card A: Seller Payment */}
        <div className="gov-card-elevated p-6 border-t-4 border-t-gov-blue space-y-4">
          <div className="flex items-start justify-between gap-2 flex-wrap">
            <div>
              <p className="text-[11px] font-mono font-bold uppercase text-gov-blue">
                PAYMENT SYSTEM 1 · BUYER TO SELLER
              </p>
              <h4 className="font-bold text-gov-navy text-lg flex items-center gap-2 mt-0.5">
                <CreditCard className="w-5 h-5 text-gov-blue" />
                Pay Seller (Razorpay)
              </h4>
            </div>
            <span
              className={`text-[11px] font-mono font-bold px-2.5 py-1 rounded border ${
                gw?.razorpayMode === "LIVE_MODE"
                  ? "bg-green-100 text-gov-green border-green-200"
                  : gw?.razorpayMode === "TEST_MODE"
                  ? "bg-amber-100 text-amber-800 border-amber-200"
                  : "bg-red-100 text-red-700 border-red-200"
              }`}
            >
              {gw?.razorpayMode === "TEST_MODE"
                ? "TEST MODE"
                : gw?.razorpayMode === "LIVE_MODE"
                ? "LIVE MODE"
                : "CREDENTIALS MISSING"}
            </span>
          </div>

          <div className="p-3 rounded bg-slate-50 border border-slate-200 text-xs space-y-1">
            <p>
              <strong>Sale Amount:</strong> ₹
              {(agreedTerms?.agreedAmountInr || saleAmountInput).toLocaleString("en-IN")} INR
            </p>
            <p>
              <strong>Seller:</strong> {sellerName} (
              <span className="font-mono">{parcel.owner.slice(0, 10)}…</span>)
            </p>
            <p>
              <strong>Supported Methods:</strong> UPI · Debit Card · Credit Card · Net Banking
            </p>
            <p>
              <strong>Seller Settlement:</strong>{" "}
              <span className="text-gov-navy">
                {gw?.sellerOnboardingStatus || "Checking configuration…"}
              </span>
            </p>
          </div>

          {!gw?.razorpayConfigured && gw && (
            <div className="p-3 rounded bg-amber-50 border border-amber-200 text-xs text-amber-900 space-y-1">
              <p className="font-bold flex items-center gap-1.5">
                <AlertTriangle className="w-4 h-4 shrink-0 text-amber-700" />
                Razorpay Integration Ready — Server Keys Missing
              </p>
              <p>
                Configure <code>{gw.missingRazorpayEnv.join(", ")}</code> in server environment
                variables to activate real Razorpay Orders, HMAC Verification, and Webhooks.
              </p>
            </div>
          )}

          <div className="flex items-center justify-between gap-3 flex-wrap">
            <div>
              <span className="text-[11px] text-gov-muted block">Current Status</span>
              <span
                className={`inline-block text-xs font-bold px-2.5 py-0.5 rounded border mt-0.5 ${
                  PAY_BADGE[latestSeller?.paymentStatus || "Pending"]
                }`}
              >
                {latestSeller?.paymentStatus || "Pending"}
              </span>
            </div>

            <button
              type="button"
              onClick={handlePaySellerRazorpay}
              disabled={!gw?.razorpayConfigured || busy === "razorpay" || sellerVerified}
              className="gov-btn-primary text-xs inline-flex items-center gap-1.5 disabled:opacity-40"
            >
              <CreditCard className="w-4 h-4" />
              {sellerVerified
                ? "Seller Paid & Webhook Verified ✓"
                : busy === "razorpay"
                ? "Opening Razorpay…"
                : "Pay Seller (Pay Now)"}
            </button>
          </div>

          {/* Seller Transaction History */}
          <div className="pt-3 border-t border-slate-200">
            <p className="text-xs font-bold text-gov-navy mb-2">Seller Transaction History</p>
            {sellerPayments.length === 0 ? (
              <p className="text-xs text-gov-muted">
                No verified Razorpay seller payment recorded yet.
              </p>
            ) : (
              <div className="space-y-2 max-h-48 overflow-y-auto">
                {sellerPayments.map((rec) => (
                  <div
                    key={rec.paymentId}
                    className="p-2.5 rounded bg-slate-50 border border-slate-200 text-[11px] font-mono space-y-0.5"
                  >
                    <div className="flex justify-between font-bold text-gov-navy">
                      <span>{rec.paymentId}</span>
                      <span>
                        ₹{rec.amount.toLocaleString("en-IN")} · {rec.paymentStatus}
                      </span>
                    </div>
                    <p className="text-gov-muted">
                      Order: {rec.gatewayOrderId || "—"} · PayID: {rec.gatewayPaymentId || "Awaiting"}
                    </p>
                    <p className="text-gov-muted">
                      Method: {rec.paymentMethod || "checkout"} · Settlement:{" "}
                      {rec.settlementStatus || "Pending"}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Card B: Government Registration Payment */}
        <div className="gov-card-elevated p-6 border-t-4 border-t-gov-green space-y-4">
          <div className="flex items-start justify-between gap-2 flex-wrap">
            <div>
              <p className="text-[11px] font-mono font-bold uppercase text-gov-green">
                PAYMENT SYSTEM 2 · BUYER TO GOVERNMENT
              </p>
              <h4 className="font-bold text-gov-navy text-lg flex items-center gap-2 mt-0.5">
                <Landmark className="w-5 h-5 text-gov-green" />
                Government Registration Payment
              </h4>
            </div>
            <span
              className={`text-[11px] font-mono font-bold px-2.5 py-1 rounded border ${
                gw?.govGatewayConfigured
                  ? "bg-green-100 text-gov-green border-green-200"
                  : "bg-amber-100 text-amber-800 border-amber-200"
              }`}
            >
              {gw?.govStatusLabel || "Government Gateway Integration Pending"}
            </span>
          </div>

          <div className="p-3 rounded bg-slate-50 border border-slate-200 text-xs space-y-1.5">
            <div className="flex justify-between">
              <span className="text-gov-muted">Stamp Duty</span>
              <span className="font-mono font-semibold text-gov-navy">
                {govFees?.ratesVerified && govFees.stampDuty !== null
                  ? `₹${govFees.stampDuty.toLocaleString("en-IN")}`
                  : "Awaiting Official Rates API"}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-gov-muted">Transfer Duty</span>
              <span className="font-mono font-semibold text-gov-navy">
                {govFees?.ratesVerified && govFees.transferDuty !== null
                  ? `₹${govFees.transferDuty.toLocaleString("en-IN")}`
                  : "Awaiting Official Rates API"}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-gov-muted">Registration Fee</span>
              <span className="font-mono font-semibold text-gov-navy">
                {govFees?.ratesVerified && govFees.registrationFee !== null
                  ? `₹${govFees.registrationFee.toLocaleString("en-IN")}`
                  : "Awaiting Official Rates API"}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-gov-muted">Government User Charges</span>
              <span className="font-mono font-semibold text-gov-navy">
                {govFees?.ratesVerified && govFees.userCharges !== null
                  ? `₹${govFees.userCharges.toLocaleString("en-IN")}`
                  : "Awaiting Official Rates API"}
              </span>
            </div>
            <div className="flex justify-between pt-1.5 border-t border-slate-300 font-bold text-gov-navy">
              <span>Total Payable Amount</span>
              <span className="font-mono">
                {govFees?.ratesVerified && govFees.totalPayable !== null
                  ? `₹${govFees.totalPayable.toLocaleString("en-IN")}`
                  : "Unverified (Pending Bhu Bharati API)"}
              </span>
            </div>
          </div>

          <div className="p-3 rounded bg-amber-50 border border-amber-200 text-xs text-amber-900 space-y-1.5">
            <p className="font-bold">
              {gw?.govGatewayConfigured
                ? "Authorized Telangana Bhu Bharati Treasury Gateway Connected"
                : "Government Gateway Integration Pending — Direct Treasury Portal Only"}
            </p>
            <p>
              Government stamp duty &amp; registration fees are NEVER collected into developer
              wallets or Razorpay merchant accounts.
              {!gw?.govGatewayConfigured && gw && (
                <>
                  {" "}
                  Missing server credentials: <code>{gw.missingGovEnv.join(", ")}</code>.
                </>
              )}
            </p>
            <a
              href="https://bhubharati.telangana.gov.in/"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 font-bold text-gov-blue hover:underline"
            >
              Open Official Telangana Bhu Bharati Portal <ExternalLink className="w-3.5 h-3.5" />
            </a>
          </div>

          <div className="flex items-center justify-between gap-3 flex-wrap">
            <div>
              <span className="text-[11px] text-gov-muted block">Challan Status</span>
              <span
                className={`inline-block text-xs font-bold px-2.5 py-0.5 rounded border mt-0.5 ${
                  PAY_BADGE[latestGov?.paymentStatus || "Pending"]
                }`}
              >
                {latestGov?.governmentChallanNumber
                  ? `${latestGov.governmentChallanNumber} (${latestGov.paymentStatus})`
                  : gw?.govGatewayConfigured
                  ? latestGov?.paymentStatus || "Pending"
                  : "Integration Pending"}
              </span>
            </div>

            <div className="flex gap-2 flex-wrap">
              <button
                type="button"
                onClick={handlePayGovFees}
                disabled={!gw?.govGatewayConfigured || busy === "gov" || govVerified}
                className="gov-btn-primary text-xs inline-flex items-center gap-1.5 disabled:opacity-40"
              >
                <Landmark className="w-4 h-4" />
                {govVerified ? "Challan Verified ✓" : "Pay Government Fees"}
              </button>
              {latestGov?.paymentStatus === "Successful" && latestGov.receiptUrl && (
                <a
                  href={`/api/payments/gov/receipt?paymentId=${latestGov.paymentId}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="gov-btn-secondary text-xs inline-flex items-center gap-1"
                >
                  <Receipt className="w-3.5 h-3.5" /> Official Receipt
                </a>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Combined Independent Reconciliation Summary */}
      <div className="gov-card p-5 border border-slate-200 bg-slate-50/70">
        <div className="flex items-center justify-between flex-wrap gap-3">
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-5 h-5 text-gov-blue" />
            <div>
              <p className="text-sm font-bold text-gov-navy">
                Independent Two-Payment Reconciliation Summary (Property #{parcel.id})
              </p>
              <p className="text-xs text-gov-muted">
                Payment confirmation never transfers land automatically — official Registrar &amp;
                blockchain confirmation is required.
              </p>
            </div>
          </div>
          <div className="flex flex-wrap gap-2 text-xs font-semibold">
            <span
              className={`px-2.5 py-1 rounded inline-flex items-center gap-1 ${
                sellerVerified
                  ? "bg-green-100 text-gov-green"
                  : "bg-slate-200 text-gov-navy"
              }`}
            >
              {sellerVerified ? <CheckCircle2 className="w-3.5 h-3.5" /> : <Clock className="w-3.5 h-3.5" />}
              Seller Payment: {sellerVerified ? "Verified ✓" : latestSeller?.paymentStatus || "Pending"}
            </span>
            <span
              className={`px-2.5 py-1 rounded inline-flex items-center gap-1 ${
                govVerified
                  ? "bg-green-100 text-gov-green"
                  : "bg-amber-100 text-amber-800"
              }`}
            >
              {govVerified ? <CheckCircle2 className="w-3.5 h-3.5" /> : <Clock className="w-3.5 h-3.5" />}
              Gov Challan: {govVerified ? "Verified ✓" : gw?.govStatusLabel || "Integration Pending"}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
