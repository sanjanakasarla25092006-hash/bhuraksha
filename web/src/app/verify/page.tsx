"use client";

import { useState, useEffect, Suspense } from "react";
import { useSearchParams } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import { Download, Share2, Printer, QrCode as QrCodeIcon, ShieldX, FileCheck2, Volume2 } from "lucide-react";
import { useLanguage, speakVerificationSummary } from "@/lib/i18n";
import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";
import { PageHeader } from "@/components/PageHeader";
import { ULPINInput } from "@/components/ULPINInput";
import { StatusBadge } from "@/components/StatusBadge";
import { PageTransition } from "@/components/PageTransition";
import Link from "next/link";
import { getParcel, DEMO_PARCELS } from "@/lib/data";
import { formatULPIN, normalizeULPIN, isValidULPIN } from "@/lib/utils";
import { bhumiApi } from "@/lib/api-client";
import { ULPIN_TO_PARCEL } from "@/lib/demo-constants";
import type { Parcel } from "@/lib/data";
import type { TimelineEvent, AiReport } from "@/lib/types";
import { OwnershipTimeline } from "@/components/OwnershipTimeline";
import { QrCode } from "@/components/QrCode";
import { DocumentIntegrityReport } from "@/components/DocumentIntegrityReport";
import { ParcelSatellitePreview } from "@/components/ParcelSatellitePreview";
import { VoiceAssistantBar } from "@/components/VoiceAssistantBar";
import { GpsBoundaryChecker, type GpsUserDot } from "@/components/GpsBoundaryChecker";
import { CoHeirConsentCard } from "@/components/CoHeirConsentCard";
import { SatelliteTimeMachine } from "@/components/SatelliteTimeMachine";
import { StampDutyEscrowCalculator } from "@/components/StampDutyEscrowCalculator";
import { extractDocForensics } from "@/lib/doc-forensics";
import type { Parcel as ChainParcel } from "@/lib/types";

function VerifyContent() {
  const searchParams = useSearchParams();
  const { lang, t } = useLanguage();
  const [segments, setSegments] = useState(["", "", "", ""]);
  const [parcel, setParcel] = useState<Parcel | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [verified, setVerified] = useState(false);
  const [chainParcelId, setChainParcelId] = useState<number | null>(null);
  const [chainParcel, setChainParcel] = useState<ChainParcel | null>(null);
  const [userDot, setUserDot] = useState<GpsUserDot | null>(null);
  const [parcelGeo, setParcelGeo] = useState<string>("17.75,78.05");
  const [history, setHistory] = useState<TimelineEvent[]>([]);
  const [copied, setCopied] = useState(false);
  const [docFile, setDocFile] = useState<File | null>(null);
  const [docParcelId, setDocParcelId] = useState<string>("");
  const [docLoading, setDocLoading] = useState(false);
  const [docError, setDocError] = useState("");
  const [docReport, setDocReport] = useState<AiReport | null>(null);

  const analyzeFileObject = async (targetFile: File, compareIdStr = docParcelId) => {
    setDocLoading(true);
    setDocError("");
    setDocReport(null);
    try {
      const buf = await targetFile.arrayBuffer();
      const digest = await crypto.subtle.digest("SHA-256", buf);
      const hex = Array.from(new Uint8Array(digest))
        .map((b) => b.toString(16).padStart(2, "0"))
        .join("");
      const sha256 = `0x${hex}`;
      const forensics = extractDocForensics(new Uint8Array(buf), targetFile.name, targetFile.type);
      const report = await bhumiApi.verifyDocument({
        sha256,
        parcelId: compareIdStr ? Number(compareIdStr) : undefined,
        forensics,
      });
      setDocReport(report);
    } catch (e) {
      setDocError(e instanceof Error ? e.message : "Document verification failed");
    } finally {
      setDocLoading(false);
    }
  };

  const handleVerifyDocument = async () => {
    if (!docFile) return;
    await analyzeFileObject(docFile, docParcelId);
  };

  const loadSampleDeedAndScan = async (filename: string, parcelCompareId: string) => {
    setDocError("");
    setDocParcelId(parcelCompareId);
    setDocLoading(true);
    try {
      const res = await fetch(`/samples/${filename}`);
      if (!res.ok) throw new Error("Could not load sample deed PDF");
      const blob = await res.blob();
      const f = new File([blob], filename, { type: "application/pdf" });
      setDocFile(f);
      await analyzeFileObject(f, parcelCompareId);
    } catch (e) {
      setDocError(e instanceof Error ? e.message : "Sample scan failed");
      setDocLoading(false);
    }
  };

  const selectUlpin = (raw: string) => {
    const clean = normalizeULPIN(raw);
    if (clean.length === 14) {
      setSegments([clean.slice(0, 4), clean.slice(4, 8), clean.slice(8, 12), clean.slice(12, 14)]);
      runVerify(clean);
    }
  };

  useEffect(() => {
    const ulpin = searchParams.get("ulpin");
    if (ulpin && normalizeULPIN(ulpin).length === 14) {
      selectUlpin(ulpin);
      return;
    }

    const q = searchParams.get("q")?.trim();
    if (!q) return;

    const normalizedQ = normalizeULPIN(q);
    if (normalizedQ.length === 14) {
      selectUlpin(normalizedQ);
      return;
    }

    const ql = q.toLowerCase();
    const localMatch = Object.values(DEMO_PARCELS).find(
      (p) =>
        p.surveyNo.toLowerCase().includes(ql) ||
        p.district.toLowerCase().includes(ql) ||
        p.state.toLowerCase().includes(ql) ||
        p.ulpin.toLowerCase().includes(normalizedQ.toLowerCase())
    );
    if (localMatch) {
      selectUlpin(localMatch.ulpin);
      return;
    }

    bhumiApi
      .getParcels(q)
      .then((matches) => {
        const hit = matches[0];
        if (hit?.ulpin) {
          selectUlpin(hit.ulpin);
        } else if (hit) {
          window.location.href = `/verify/${hit.id}`;
        } else {
          setError(`No parcel found matching "${q}". Try a 14-digit ULPIN or survey number like 142/2A.`);
        }
      })
      .catch(() => {
        setError(`No parcel found matching "${q}".`);
      });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchParams]);

  const runVerify = async (ulpin: string) => {
    setLoading(true);
    setError("");
    setVerified(false);
    setChainParcelId(null);
    setHistory([]);

    const normalized = normalizeULPIN(ulpin);
    if (!isValidULPIN(normalized)) {
      setError("Invalid ULPIN format. Must be 14 alphanumeric characters.");
      setParcel(null);
      setLoading(false);
      return;
    }

    let result = getParcel(normalized);
    if (!result) {
      try {
        const dynamicData = await bhumiApi.getParcel(normalized);
        const dp = dynamicData.parcel;
        result = {
          ulpin: dp.ulpin || normalized,
          state: "Telangana",
          district: dp.district,
          surveyNo: dp.surveyNumber,
          area: `${dp.area.toLocaleString()} sq.ft`,
          areaSqM: Math.round(dp.area * 0.0929),
          landType: "Registered Parcel",
          status: dp.status === "InTransfer" ? "pending_transfer" : "active",
          owners: [{ name: dp.owner, share: 100 }],
          hasLien: false,
          hasDispute: false,
          onChain: true,
          lastUpdated: new Date().toISOString().slice(0, 10),
        };
        setChainParcelId(dp.id);
        setChainParcel(dp);
        setParcelGeo(dp.geo || "17.75,78.05");
        setHistory(dynamicData.history);
        setParcel(result);
        setVerified(true);
        setLoading(false);
        return;
      } catch {
        setError("ULPIN not found in BhuRaksha registry. This parcel may not be digitised yet.");
        setParcel(null);
        setLoading(false);
        return;
      }
    }

    const parcelId = ULPIN_TO_PARCEL[normalized];
    if (parcelId) {
      try {
        const chainData = await bhumiApi.getParcel(parcelId);
        setChainParcelId(parcelId);
        setChainParcel(chainData.parcel);
        setParcelGeo(chainData.parcel.geo || "17.75,78.05");
        setHistory(chainData.history);
      } catch {
        setChainParcel(null);
        setParcelGeo(normalized === "27MH1234056789" ? "18.52,73.85" : "17.75,78.05");
      }
    } else {
      setParcelGeo(normalized === "27MH1234056789" ? "18.52,73.85" : "17.75,78.05");
    }

    setParcel(result);
    setVerified(true);
    setLoading(false);
  };

  return (
    <PageTransition>
      <section className="py-10 px-4 md:px-8 min-h-[60vh]">
        <div className="max-w-3xl mx-auto">
          <div className="gov-card-elevated p-6 md:p-8 mb-6">
            <h2 className="font-semibold text-gov-navy mb-1">{t.enterUlpinTitle}</h2>
            <p className="text-gov-muted text-sm mb-4">
              {t.enterUlpinSub}
            </p>
            <VoiceAssistantBar
              onVoiceQuery={(spoken) => {
                const clean = normalizeULPIN(spoken);
                if (clean.length === 14) {
                  selectUlpin(clean);
                  return;
                }
                const ql = spoken.toLowerCase();
                const hit = Object.values(DEMO_PARCELS).find(
                  (p) =>
                    p.surveyNo.toLowerCase().includes(ql) ||
                    p.district.toLowerCase().includes(ql) ||
                    p.state.toLowerCase().includes(ql)
                );
                if (hit) {
                  selectUlpin(hit.ulpin);
                } else {
                  setError(`No parcel matched voice query "${spoken}". Try 142/2A or Medak.`);
                }
              }}
              spokenSummary={
                parcel
                  ? lang === "te"
                    ? `భూరక్ష ట్రస్ట్‌సీల్: సర్వే ${parcel.surveyNo}, ${parcel.district}, విస్తీర్ణం ${parcel.area}.`
                    : lang === "hi"
                    ? `भूरक्षा ट्रस्टसील: सर्वे ${parcel.surveyNo}, ${parcel.district}, क्षेत्रफल ${parcel.area}।`
                    : `TrustSeal active for Survey ${parcel.surveyNo} in ${parcel.district}. Area ${parcel.area}.`
                  : undefined
              }
            />
            <ULPINInput
              value={segments}
              onChange={setSegments}
              onComplete={runVerify}
              error={!!error}
              size="large"
            />
            <button
              onClick={() => runVerify(segments.join(""))}
              disabled={segments.join("").length !== 14 || loading}
              className="gov-btn-primary mt-6 w-full md:w-auto disabled:opacity-40"
            >
              {loading ? t.verifyingBtn : t.verifyNowBtn}
            </button>
            <div className="mt-4 flex flex-wrap items-center gap-2 text-xs">
              <span className="text-gov-muted">{t.quickDemoUlpins}</span>
              {[
                { ulpin: "29KA0482017452", label: "29KA-0482-0174-52 (Medak)" },
                { ulpin: "27MH1234056789", label: "27MH-1234-0567-89 (Pune)" },
                { ulpin: "29KA0482017453", label: "29KA-0482-0174-53 (Lien)" },
              ].map((sample) => (
                <button
                  key={sample.ulpin}
                  type="button"
                  onClick={() => selectUlpin(sample.ulpin)}
                  className="px-2.5 py-1 rounded bg-gov-blue-light text-gov-blue hover:bg-gov-blue hover:text-white transition-colors font-mono"
                >
                  {sample.label}
                </button>
              ))}
            </div>
          </div>

          {loading && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              className="gov-card p-8 text-center"
            >
              <div className="w-10 h-10 border-4 border-gov-blue border-t-transparent rounded-full animate-spin mx-auto mb-4" />
              <p className="text-gov-muted text-sm">
                Checking blockchain records... Verifying liens... Checking disputes...
              </p>
            </motion.div>
          )}

          <AnimatePresence mode="wait">
            {error && (
              <motion.div
                key="error"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className="gov-card p-8 border-red-200 bg-red-50 text-center"
              >
                <ShieldX className="w-12 h-12 text-red-600 mx-auto mb-4" />
                <p className="text-red-700 font-medium">{error}</p>
              </motion.div>
            )}

            {verified && parcel && (
              <motion.div
                key="result"
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                className="gov-card-elevated p-6 md:p-8 border-gov-green/30"
              >
                <div className="flex flex-col md:flex-row justify-between items-start gap-6 mb-6 pb-6 border-b border-gov-border">
                  <div>
                    <StatusBadge status="verified" className="mb-3" />
                    <h2 className="text-xl font-bold text-gov-navy">{t.verifiedTitle}</h2>
                    <p className="font-mono text-sm text-gov-muted mt-1">{formatULPIN(parcel.ulpin)}</p>
                  </div>
                  <div className="w-20 h-20 bg-gov-blue-light border border-gov-border rounded-card flex items-center justify-center p-1">
                    {chainParcelId ? (
                      <QrCode value={`${typeof window !== "undefined" ? window.location.origin : ""}/verify/${chainParcelId}`} size={72} />
                    ) : (
                      <QrCodeIcon className="w-14 h-14 text-gov-blue" />
                    )}
                  </div>
                </div>

                <div className="mb-6 rounded-card overflow-hidden border border-gov-border">
                  <ParcelSatellitePreview
                    geo={parcelGeo}
                    surveyNumber={parcel.surveyNo}
                    area={Math.round(parcel.areaSqM * 10.764)}
                    status={parcel.status === "pending_transfer" ? "InTransfer" : "Active"}
                    lienActive={Boolean(chainParcel?.lien?.active ?? parcel.hasLien)}
                    freezeActive={Boolean(chainParcel?.ownerFreeze?.active)}
                    courtStayActive={Boolean(chainParcel?.courtStay?.active)}
                    userDot={userDot}
                    heightClass="h-52"
                    interactive={true}
                  />
                </div>

                <div className="grid md:grid-cols-2 gap-4 mb-6">
                  {[
                    { label: t.labelOwner, value: parcel.owners.map((o) => o.name).join(", ") },
                    { label: t.labelArea, value: parcel.area },
                    { label: t.labelDistrict, value: `${parcel.district}, ${parcel.state}` },
                    { label: t.labelSurvey, value: parcel.surveyNo },
                    { label: t.labelLandType, value: parcel.landType },
                    {
                      label: t.labelOnChain,
                      value: chainParcel
                        ? `${chainParcel.status} (${t.statusVerified})`
                        : parcel.onChain
                        ? t.statusVerified
                        : t.statusPending,
                    },
                    {
                      label: t.labelLiens,
                      value: chainParcel?.lien?.active
                        ? `${chainParcel.lien.bank} (${chainParcel.lien.amount})`
                        : parcel.hasLien
                        ? "Active lien"
                        : "None",
                    },
                    {
                      label: t.labelDisputes,
                      value: chainParcel?.courtStay?.active
                        ? `Court Stay: ${chainParcel.courtStay.caseNumber}`
                        : chainParcel?.ownerFreeze?.active
                        ? "Owner LandFreeze Active"
                        : parcel.hasDispute
                        ? "Active"
                        : "None",
                    },
                  ].map((row) => (
                    <div key={row.label} className="border-b border-gov-border pb-3">
                      <p className="metric-label">{row.label}</p>
                      <p className="metric-value mt-0.5">{row.value}</p>
                    </div>
                  ))}
                </div>

                <div className="flex gap-3 flex-wrap">
                  {chainParcelId && (
                    <Link href={`/verify/${chainParcelId}`} className="gov-btn-saffron text-sm">
                      {t.fullChainVerify}
                    </Link>
                  )}
                  {chainParcelId && (
                    <a
                      href={`/api/bhumi?op=certificate&id=${chainParcelId}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="gov-btn-primary flex items-center gap-2 text-sm"
                    >
                      <Download className="w-4 h-4" /> {t.downloadTrustSeal}
                    </a>
                  )}
                  {!chainParcelId && (
                    <button
                      type="button"
                      onClick={() => window.print()}
                      className="gov-btn-primary flex items-center gap-2 text-sm"
                    >
                      <Download className="w-4 h-4" /> {t.downloadTrustSeal}
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      const url = chainParcelId
                        ? `${window.location.origin}/verify/${chainParcelId}`
                        : `${window.location.origin}/verify?ulpin=${parcel.ulpin}`;
                      navigator.clipboard?.writeText(url);
                      setCopied(true);
                      setTimeout(() => setCopied(false), 2000);
                    }}
                    className="gov-btn-secondary flex items-center gap-2 text-sm"
                  >
                    <Share2 className="w-4 h-4" /> {copied ? t.copiedBtn : t.shareBtn}
                  </button>
                  <button
                    type="button"
                    onClick={() => window.print()}
                    className="gov-btn-outline flex items-center gap-2 text-sm"
                  >
                    <Printer className="w-4 h-4" /> {t.printBtn}
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      speakVerificationSummary(
                        `TrustSeal active for ${parcel.district}, Survey ${parcel.surveyNo}. Owner ${parcel.owners.map((o) => o.name).join(" and ")}. ${
                          parcel.hasLien ? "Note: active bank lien." : "No active liens or disputes."
                        }`,
                        lang
                      )
                    }
                    className="gov-btn-outline flex items-center gap-2 text-sm"
                  >
                    <Volume2 className="w-4 h-4" /> {t.listenBtn}
                  </button>
                </div>

                {history.length > 0 && (
                  <div className="mt-6 pt-6 border-t border-gov-border">
                    <h3 className="font-semibold text-gov-navy mb-3">{t.ownershipHistory}</h3>
                    <OwnershipTimeline events={history} />
                  </div>
                )}

                <div className="mt-6 space-y-5 pt-6 border-t border-gov-border">
                  <GpsBoundaryChecker
                    geo={parcelGeo}
                    areaSqFt={Math.round(parcel.areaSqM * 10.764)}
                    onLocationUpdate={setUserDot}
                  />
                  {chainParcel?.heirs && chainParcel.heirs.length > 0 && (
                    <CoHeirConsentCard
                      parcelId={chainParcel.id}
                      heirs={chainParcel.heirs}
                      onSigned={() => runVerify(parcel.ulpin)}
                      compact={true}
                    />
                  )}
                  <SatelliteTimeMachine
                    geo={parcelGeo}
                    surveyNumber={parcel.surveyNo}
                    area={Math.round(parcel.areaSqM * 10.764)}
                    flagged={Boolean(chainParcel?.courtStay?.active)}
                  />
                  <StampDutyEscrowCalculator
                    areaSqFt={Math.round(parcel.areaSqM * 10.764)}
                    district={parcel.district}
                  />
                </div>

                <p className="text-xs text-gov-muted mt-5 gov-disclaimer">
                  Valid for 30 days. Admissible under IT Act 2000, Section 65B.
                  On-chain transaction confirmed on Hyperledger Fabric permissioned network.
                </p>
              </motion.div>
            )}
          </AnimatePresence>

          <div className="gov-card-elevated p-6 md:p-8 mt-8">
            <div className="flex items-center gap-2 mb-1">
              <FileCheck2 className="w-5 h-5 text-gov-blue" />
              <h2 className="font-semibold text-gov-navy">{t.docVerifyTitle}</h2>
            </div>
            <p className="text-gov-muted text-sm mb-5">
              {t.docVerifySub}
            </p>

            <div className="grid md:grid-cols-2 gap-4">
              <div>
                <label className="metric-label" htmlFor="doc-file">{t.docFileLabel}</label>
                <input
                  id="doc-file"
                  type="file"
                  accept="image/*,.pdf"
                  onChange={(e) => {
                    setDocFile(e.target.files?.[0] ?? null);
                    setDocReport(null);
                    setDocError("");
                  }}
                  className="gov-input mt-2"
                />
              </div>
              <div>
                <label className="metric-label" htmlFor="doc-parcel">{t.docCompareLabel}</label>
                <select
                  id="doc-parcel"
                  value={docParcelId}
                  onChange={(e) => setDocParcelId(e.target.value)}
                  className="gov-input mt-2"
                >
                  <option value="">{t.docStandaloneOpt}</option>
                  <option value="1">Parcel #1 · Medak (29KA-0482-0174-52)</option>
                  <option value="2">Parcel #2 · Pune (27MH-1234-0567-89)</option>
                  <option value="3">Parcel #3 · Medak (29KA-0482-0174-53)</option>
                </select>
              </div>
            </div>

            <button
              type="button"
              onClick={handleVerifyDocument}
              disabled={!docFile || docLoading}
              className="gov-btn-primary mt-5 disabled:opacity-40"
            >
              {docLoading ? t.analyzingDocBtn : t.verifyDocBtn}
            </button>

            <div className="mt-4 pt-4 border-t border-gov-border flex flex-wrap items-center gap-2 text-xs">
              <span className="text-gov-muted font-semibold">
                Test Real-World Indian Sale Deeds:
              </span>
              {[
                {
                  file: "genuine-sale-deed.pdf",
                  parcel: "1",
                  label: "Genuine e-Stamp Sale Deed (Parcel #1)",
                  cls: "bg-green-100 text-gov-green hover:bg-green-200",
                },
                {
                  file: "forged-sale-deed.pdf",
                  parcel: "1",
                  label: "Tampered / Forged Sale Deed",
                  cls: "bg-red-100 text-red-700 hover:bg-red-200",
                },
                {
                  file: "suspicious-lien-deed.pdf",
                  parcel: "3",
                  label: "Suspicious Lien-Conflict Deed",
                  cls: "bg-amber-100 text-amber-800 hover:bg-amber-200",
                },
              ].map((s) => (
                <span key={s.file} className="inline-flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => loadSampleDeedAndScan(s.file, s.parcel)}
                    className={`px-2.5 py-1 rounded font-semibold transition-colors ${s.cls}`}
                  >
                    Scan: {s.label}
                  </button>
                  <a
                    href={`/samples/${s.file}`}
                    download={s.file}
                    className="px-1.5 py-1 rounded border border-gov-border text-gov-blue hover:bg-gov-blue-light"
                    title={`Download ${s.file}`}
                  >
                    ↓ PDF
                  </a>
                </span>
              ))}
            </div>

            {docError && (
              <div className="mt-4 p-4 rounded-card bg-red-50 border border-red-200 text-sm text-red-700">
                {docError}
              </div>
            )}

            {docReport && (
              <div className="mt-5">
                <DocumentIntegrityReport report={docReport} />
                <p className="text-xs text-gov-muted mt-2 font-mono break-all">
                  SHA-256: {docReport.sha256}
                </p>
              </div>
            )}
          </div>
        </div>
      </section>
    </PageTransition>
  );
}

export default function VerifyPage() {
  const { t } = useLanguage();
  return (
    <div className="min-h-screen flex flex-col bg-surface-light">
      <Navbar />
      <PageHeader
        title={t.verifyPageTitle}
        hindiTitle="ट्रस्टसील सत्यापन"
        subtitle={t.verifyPageSub}
        breadcrumbs={[{ label: t.navVerify }]}
      />
      <main id="main-content" className="flex-1">
        <Suspense fallback={<div className="py-16 text-center text-gov-muted">Loading...</div>}>
          <VerifyContent />
        </Suspense>
      </main>
      <Footer />
    </div>
  );
}
