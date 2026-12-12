"use client";

import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import { ShieldX, ArrowRight, CheckCircle2 } from "lucide-react";
import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";
import { PageHeader } from "@/components/PageHeader";
import { TransferTimeline } from "@/components/TransferTimeline";
import { PageTransition } from "@/components/PageTransition";
import { CoHeirConsentCard } from "@/components/CoHeirConsentCard";
import { SignatureBiometricPad } from "@/components/SignatureBiometricPad";
import {
  StampDutyEscrowCalculator,
  type EscrowSummary,
} from "@/components/StampDutyEscrowCalculator";
import { bhumiApi } from "@/lib/api-client";
import { DEMO_WALLETS } from "@/lib/demo-constants";
import { getAuthorizedAddress } from "@/lib/wallet";
import { useLanguage } from "@/lib/i18n";
import type { Parcel, PartyProof } from "@/lib/types";

function TransferContent() {
  const searchParams = useSearchParams();
  const { t } = useLanguage();
  const [parcelId, setParcelId] = useState("");
  const [allParcels, setAllParcels] = useState<Parcel[]>([]);
  const [parcel, setParcel] = useState<Parcel | null>(null);
  const [step, setStep] = useState<"input" | "blocked" | "progress">("input");
  const [blockReason, setBlockReason] = useState("");
  const [buyerWallet, setBuyerWallet] = useState(DEMO_WALLETS.buyer);
  const [transferId, setTransferId] = useState<number | null>(null);
  const [txHash, setTxHash] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [loadingParcel, setLoadingParcel] = useState(false);
  const [parcelError, setParcelError] = useState("");
  const [resetting, setResetting] = useState(false);
  const [escrowSummary, setEscrowSummary] = useState<EscrowSummary | null>(null);
  const [sellerProof, setSellerProof] = useState<PartyProof | null>(null);

  const refreshParcelList = () => {
    bhumiApi.getParcels().then(setAllParcels).catch(() => {});
  };

  const loadParcelById = (id: number) => {
    setLoadingParcel(true);
    setParcelError("");
    bhumiApi
      .getParcel(id)
      .then((data) => {
        setParcel(data.parcel);
        setParcelError("");
      })
      .catch((e) => {
        setParcel(null);
        setParcelError(e instanceof Error ? e.message : "Parcel not found");
      })
      .finally(() => setLoadingParcel(false));
  };

  const handleResetDemo = async () => {
    setResetting(true);
    try {
      await bhumiApi.resetDemo();
      setStep("input");
      setBlockReason("");
      refreshParcelList();
      const id = Number(parcelId) || 1;
      setParcelId(String(id));
      loadParcelById(id);
    } finally {
      setResetting(false);
    }
  };

  useEffect(() => {
    refreshParcelList();
  }, []);

  useEffect(() => {
    const id = searchParams.get("parcelId");
    if (id) setParcelId(id);
  }, [searchParams]);

  useEffect(() => {
    const id = Number(parcelId);
    if (!id || Number.isNaN(id)) {
      setParcel(null);
      setParcelError("");
      return;
    }
    loadParcelById(id);
  }, [parcelId]);

  const handleSubmit = async () => {
    const id = Number(parcelId);
    if (!id || Number.isNaN(id)) return;

    if (parcel?.status === "InTransfer") {
      setBlockReason("This parcel already has an active transfer in progress.");
      setStep("blocked");
      bhumiApi.simulateDoubleSale(id).catch(() => {});
      return;
    }

    setSubmitting(true);
    try {
      let documentHash = "0x" + "e".repeat(64);
      let docUrl: string | undefined;
      if (file) {
        const upload = await bhumiApi.uploadDocument(file, id);
        documentHash = upload.sha256;
        docUrl = upload.url;
      }

      const connected = await getAuthorizedAddress();
      const seller =
        connected && parcel?.owner && connected.toLowerCase() === parcel.owner.toLowerCase()
          ? connected
          : parcel?.owner || DEMO_WALLETS.seller;

      const result = await bhumiApi.chainAction({
        action: "initiate",
        seller,
        parcelId: id,
        buyer: buyerWallet,
        newDocumentHash: documentHash,
        docUrl,
        escrow: escrowSummary,
        sellerProof,
      });
      setTransferId(result.transferId ?? null);
      setTxHash(result.txHash || "");
      await bhumiApi.scanFraud({ transferId: result.transferId, parcelId: id });
      refreshParcelList();
      setStep("progress");
    } catch (e) {
      setBlockReason(e instanceof Error ? e.message : "Transfer blocked");
      setStep("blocked");
    } finally {
      setSubmitting(false);
    }
  };

  const quickList =
    allParcels.length > 0
      ? allParcels
      : ([
          { id: 1, district: "Medak", status: "Active" },
          { id: 2, district: "Pune", status: "InTransfer" },
          { id: 3, district: "Medak", status: "Active" },
        ] as Array<Pick<Parcel, "id" | "district" | "status">>);

  return (
    <PageTransition>
      <section className="py-10 px-4 md:px-8">
        <div className="max-w-4xl mx-auto">
          <AnimatePresence mode="wait">
            {step === "input" && (
              <motion.div
                key="input"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className="gov-card-elevated p-6 md:p-8"
              >
                <div className="flex items-center justify-between mb-4 flex-wrap gap-2">
                  <p className="metric-label">{t.step1SelectParcel}</p>
                  <div className="flex items-center gap-4">
                    <Link
                      href="/portal/agreement"
                      className="text-xs text-gov-blue hover:underline font-semibold"
                    >
                      Installment Sale Agreement &amp; Milestones →
                    </Link>
                    <button
                      type="button"
                      onClick={handleResetDemo}
                      disabled={resetting}
                      className="text-xs text-gov-blue hover:underline font-medium disabled:opacity-40"
                    >
                      {resetting ? t.resetting : t.resetDemoParcels}
                    </button>
                  </div>
                </div>
                <label className="metric-label" htmlFor="parcel-id">{t.parcelIdLabel}</label>
                <input
                  id="parcel-id"
                  type="number"
                  min={1}
                  value={parcelId}
                  onChange={(e) => setParcelId(e.target.value)}
                  placeholder="Enter on-chain parcel ID (e.g. 1)"
                  className="gov-input mt-2"
                />

                <div className="mt-3 flex flex-wrap items-center gap-2 text-xs">
                  <span className="text-gov-muted">{t.quickSelect}</span>
                  {quickList.map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => setParcelId(String(p.id))}
                      className={`px-2.5 py-1 rounded font-mono transition-colors ${
                        parcelId === String(p.id)
                          ? "bg-gov-blue text-white"
                          : "bg-gov-blue-light text-gov-blue hover:bg-gov-blue hover:text-white"
                      }`}
                    >
                      Parcel #{p.id} · {p.district} ({p.status})
                    </button>
                  ))}
                </div>

                {loadingParcel && (
                  <p className="text-sm text-gov-muted mt-3">Loading parcel details…</p>
                )}

                {parcelError && !loadingParcel && (
                  <p className="text-sm text-red-600 mt-3">{parcelError}</p>
                )}

                {parcel && !loadingParcel && (
                  <div className="mt-4 space-y-2">
                    <div className="p-4 bg-gov-blue-light rounded-card text-sm">
                      <p className="font-semibold text-gov-navy">
                        Survey {parcel.surveyNumber} · {parcel.district}
                      </p>
                      <p className="text-gov-muted mt-1">
                        Status: <strong>{parcel.status}</strong> · Area: {parcel.area.toLocaleString()} sq.ft
                      </p>
                    </div>
                    {parcel.lien?.active && (
                      <div className="p-3 bg-orange-50 border border-orange-200 rounded-card text-xs text-orange-800 flex items-center justify-between gap-2 flex-wrap">
                        <span>
                          <strong>Bank LienLock Active:</strong> {parcel.lien.bank} ({parcel.lien.amount}) — transfer will be blocked until Bank NOC is issued.
                        </span>
                        <Link href="/bank" className="underline font-semibold">
                          Open Bank LienLock →
                        </Link>
                      </div>
                    )}
                    {parcel.ownerFreeze?.active && (
                      <div className="p-3 bg-blue-50 border border-blue-200 rounded-card text-xs text-blue-800 flex items-center justify-between gap-2 flex-wrap">
                        <span>
                          <strong>Owner LandFreeze Active:</strong> The owner froze this parcel against unauthorized sales.
                        </span>
                        <Link href="/portal/parcels" className="underline font-semibold">
                          Manage in My Parcels →
                        </Link>
                      </div>
                    )}
                    {parcel.courtStay?.active && (
                      <div className="p-3 bg-red-50 border border-red-200 rounded-card text-xs text-red-800 flex items-center justify-between gap-2 flex-wrap">
                        <span>
                          <strong>Court Stay Order Active:</strong> {parcel.courtStay.courtName} ({parcel.courtStay.caseNumber}).
                        </span>
                        <Link href="/bank" className="underline font-semibold">
                          Open Court / Bank Portal →
                        </Link>
                      </div>
                    )}
                    {parcel.heirs && parcel.heirs.length > 1 && (
                      <CoHeirConsentCard
                        parcelId={parcel.id}
                        heirs={parcel.heirs}
                        onSigned={() => loadParcelById(parcel.id)}
                        compact={true}
                      />
                    )}
                  </div>
                )}

                {parcel && (
                  <div className="mt-6">
                    <StampDutyEscrowCalculator
                      areaSqFt={parcel.area}
                      district={parcel.district}
                      showEscrowToggle={true}
                      onEscrowChange={setEscrowSummary}
                    />
                  </div>
                )}

                <div className="mt-8">
                  <label className="metric-label" htmlFor="buyer-wallet">{t.buyerWalletLabel}</label>
                  <input
                    id="buyer-wallet"
                    type="text"
                    value={buyerWallet}
                    onChange={(e) => setBuyerWallet(e.target.value)}
                    className="gov-input mt-2 font-mono text-sm"
                  />
                </div>

                <div className="mt-6">
                  <label className="metric-label" htmlFor="title-deed">{t.newTitleDeedLabel}</label>
                  <input
                    id="title-deed"
                    type="file"
                    accept="image/*,.pdf"
                    onChange={(e) => setFile(e.target.files?.[0] ?? null)}
                    className="gov-input mt-2"
                  />
                  <p className="text-xs text-gov-muted mt-1">
                    {t.deedHint}
                  </p>
                </div>

                <div className="mt-6">
                  <SignatureBiometricPad
                    roleLabel="Seller Digital Signature / Biometric Verification (Before Sale)"
                    signerHint="Ramesh Goud (Seller)"
                    value={sellerProof}
                    onChange={setSellerProof}
                  />
                </div>

                <button
                  onClick={handleSubmit}
                  disabled={!parcelId || !file || !sellerProof || submitting || !parcel}
                  className="gov-btn-primary mt-8 flex items-center gap-2 disabled:opacity-40"
                >
                  {submitting ? t.signingInitiating : t.signInitiateBtn}{" "}
                  <ArrowRight className="w-4 h-4" />
                </button>

                {(!parcelId || !parcel || !file || !sellerProof) && (
                  <p className="text-xs text-amber-700 mt-2">
                    {!parcelId
                      ? "Enter or quick-select a Parcel ID (e.g. 1)."
                      : !parcel
                      ? "Waiting for valid parcel details."
                      : !file
                      ? "Upload a title deed PDF or image to enable Initiate Transfer."
                      : "Complete Seller Signature, Fingerprint, Iris Scan, or OTP Witness above before initiating."}
                  </p>
                )}

                <p className="text-xs text-gov-muted mt-4 gov-disclaimer">
                  {t.sellerSignsDisclaimer}
                </p>
              </motion.div>
            )}

            {step === "blocked" && (
              <motion.div
                key="blocked"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                className="gov-card p-8 bg-red-50 border-red-200"
              >
                <ShieldX className="w-14 h-14 text-red-600 mx-auto mb-4" />
                <h2 className="text-xl font-bold text-center text-red-800">{t.transferBlockedTitle}</h2>
                <p className="text-center text-red-700 mt-2">{blockReason}</p>
                <p className="text-center text-xs text-red-600 mt-2">
                  A live DOUBLE_SALE fraud alert has been dispatched to the Registrar Fraud War-Room.
                </p>
                <div className="flex flex-wrap justify-center gap-3 mt-6">
                  <button onClick={() => setStep("input")} className="gov-btn-primary">
                    {t.tryAnotherParcel}
                  </button>
                  <button
                    onClick={handleResetDemo}
                    disabled={resetting}
                    className="gov-btn-secondary disabled:opacity-40"
                  >
                    {resetting ? t.resetting : t.resetDemoState}
                  </button>
                  <Link href="/dashboard" className="gov-btn-outline">
                    {t.viewWarRoomAlert}
                  </Link>
                </div>
              </motion.div>
            )}

            {step === "progress" && (
              <motion.div
                key="progress"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                className="grid md:grid-cols-2 gap-6"
              >
                <div className="gov-card p-6 space-y-3">
                  <div className="flex items-center gap-2 text-gov-green font-semibold text-sm">
                    <CheckCircle2 className="w-5 h-5" />
                    {t.sellerSigRecorded}
                  </div>
                  <div>
                    <p className="metric-label">Transfer ID</p>
                    <p className="text-2xl font-bold text-gov-navy">#{transferId ?? "—"}</p>
                  </div>
                  <p className="text-gov-muted text-sm">
                    {t.parcelWord} #{parcelId} → {buyerWallet.slice(0, 10)}…
                  </p>
                  {txHash && (
                    <p className="text-xs font-mono text-gov-muted break-all bg-gov-grey/50 p-2 rounded">
                      Tx / Sig Hash: {txHash}
                    </p>
                  )}
                  <div className="pt-2 flex flex-wrap gap-3">
                    <Link href="/portal/approvals" className="gov-btn-primary text-sm inline-flex items-center gap-1.5">
                      {t.nextStepBuyer} <ArrowRight className="w-4 h-4" />
                    </Link>
                    <button
                      type="button"
                      onClick={() => {
                        setStep("input");
                        setFile(null);
                      }}
                      className="gov-btn-secondary text-sm"
                    >
                      {t.newTransferBtn}
                    </button>
                  </div>
                </div>
                <div className="gov-card p-6">
                  <p className="metric-label mb-4">{t.transferProgress}</p>
                  <TransferTimeline currentStep={1} />
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </section>
    </PageTransition>
  );
}

export default function PortalTransferPage() {
  const { t } = useLanguage();
  return (
    <div className="min-h-screen flex flex-col bg-surface-light">
      <Navbar />
      <PageHeader
        title={t.transferPageTitle}
        hindiTitle="हस्तांतरण प्रारंभ करें"
        subtitle={t.transferPageSub}
        breadcrumbs={[
          { label: t.grpCitizen, href: "/portal/parcels" },
          { label: t.transferPageTitle },
        ]}
      />

      <main id="main-content" className="flex-1">
        <Suspense fallback={<div className="py-16 text-center text-gov-muted">Loading…</div>}>
          <TransferContent />
        </Suspense>
      </main>

      <Footer />
    </div>
  );
}
