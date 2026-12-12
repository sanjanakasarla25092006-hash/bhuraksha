"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import { Download, ShieldCheck, Volume2, Lock, ShieldAlert, Gavel } from "lucide-react";
import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";
import { PageHeader } from "@/components/PageHeader";
import { OwnershipTimeline } from "@/components/OwnershipTimeline";
import { QrCode } from "@/components/QrCode";
import { DocumentIntegrityReport } from "@/components/DocumentIntegrityReport";
import { ParcelSatellitePreview } from "@/components/ParcelSatellitePreview";
import { GpsBoundaryChecker, type GpsUserDot } from "@/components/GpsBoundaryChecker";
import { CoHeirConsentCard } from "@/components/CoHeirConsentCard";
import { SatelliteTimeMachine } from "@/components/SatelliteTimeMachine";
import { StampDutyEscrowCalculator } from "@/components/StampDutyEscrowCalculator";
import { OwnerAlertFeed } from "@/components/OwnerAlertFeed";
import { bhumiApi } from "@/lib/api-client";
import { useLanguage, speakVerificationSummary } from "@/lib/i18n";
import type { Parcel, TimelineEvent, AiReport, OwnerAlert } from "@/lib/types";
import { shortenAddress } from "@/lib/wallet";

export default function VerifyByIdPage() {
  const params = useParams();
  const id = params.id as string;
  const { lang, t } = useLanguage();
  const [parcel, setParcel] = useState<Parcel | null>(null);
  const [history, setHistory] = useState<TimelineEvent[]>([]);
  const [aiReport, setAiReport] = useState<AiReport | null>(null);
  const [alerts, setAlerts] = useState<OwnerAlert[]>([]);
  const [userDot, setUserDot] = useState<GpsUserDot | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const reload = () => {
    setLoading(true);
    bhumiApi
      .getParcel(id)
      .then((data) => {
        setParcel(data.parcel);
        setHistory(data.history);
        setAiReport(data.document?.aiReport ?? null);
        bhumiApi.getOwnerAlerts(data.parcel.id).then(setAlerts).catch(() => {});
      })
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    reload();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  const verifyUrl =
    typeof window !== "undefined"
      ? `${window.location.origin}/verify/${id}`
      : `/verify/${id}`;

  return (
    <div className="min-h-screen flex flex-col bg-surface-light">
      <Navbar />
      <PageHeader
        title={t.verifyIdTitle}
        hindiTitle="सार्वजनिक सत्यापन"
        subtitle={t.verifyIdSub}
        breadcrumbs={[{ label: t.navVerify, href: "/verify" }, { label: `${t.parcelWord} ${id}` }]}
      />

      <main id="main-content" className="flex-1 py-10 px-4 md:px-8">
        <div className="max-w-4xl mx-auto">
          {loading && <p className="text-center text-gov-muted">Loading from blockchain…</p>}
          {error && (
            <div className="gov-card p-6 text-red-700 bg-red-50 border-red-200">{error}</div>
          )}

          {parcel && (
            <div className="space-y-6">
              <div className="gov-card-elevated overflow-hidden">
                <ParcelSatellitePreview
                  geo={parcel.geo}
                  surveyNumber={parcel.surveyNumber}
                  area={parcel.area}
                  status={parcel.status}
                  lienActive={Boolean(parcel.lien?.active)}
                  freezeActive={Boolean(parcel.ownerFreeze?.active)}
                  courtStayActive={Boolean(parcel.courtStay?.active)}
                  userDot={userDot}
                  heightClass="h-64"
                  interactive={true}
                />
                <div className="p-6 md:p-8">
                <div className="flex flex-col md:flex-row justify-between gap-6">
                  <div>
                    <div className="flex items-center gap-2 text-gov-green font-bold mb-3">
                      <ShieldCheck className="w-6 h-6" />
                      {t.verifiedOnBhuraksha}
                    </div>
                    <h2 className="text-xl font-bold text-gov-navy">
                      {t.parcelWord} #{parcel.id} · {t.labelSurvey} {parcel.surveyNumber}
                    </h2>
                    <p className="text-gov-muted mt-2">{parcel.district}</p>
                    <p className="mt-4">
                      <span className="metric-label">{t.currentOwner}</span>
                      <br />
                      <span className="font-mono font-semibold">{shortenAddress(parcel.owner)}</span>
                    </p>
                    <p className="mt-2 text-sm">
                      {t.labelOnChain}: <strong>{parcel.status}</strong> · {t.labelArea}: {parcel.area.toLocaleString()} sq.ft
                    </p>
                    <div className="flex flex-wrap gap-2 mt-2">
                      {parcel.lien?.active && (
                        <p className="inline-flex items-center gap-1.5 text-xs font-semibold text-orange-800 bg-orange-50 border border-orange-200 rounded px-2.5 py-1">
                          <Lock className="w-3.5 h-3.5" />
                          Bank LienLock: {parcel.lien.bank} ({parcel.lien.amount})
                        </p>
                      )}
                      {parcel.ownerFreeze?.active && (
                        <p className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-800 bg-blue-50 border border-blue-200 rounded px-2.5 py-1">
                          <ShieldAlert className="w-3.5 h-3.5" />
                          Owner LandFreeze Panic Switch Active
                        </p>
                      )}
                      {parcel.courtStay?.active && (
                        <p className="inline-flex items-center gap-1.5 text-xs font-semibold text-red-800 bg-red-50 border border-red-200 rounded px-2.5 py-1">
                          <Gavel className="w-3.5 h-3.5" />
                          Court Stay Order: {parcel.courtStay.caseNumber}
                        </p>
                      )}
                    </div>
                  </div>
                  <div className="text-center">
                    <QrCode value={verifyUrl} />
                    <p className="text-xs text-gov-muted mt-2">{t.scanToVerify}</p>
                  </div>
                </div>

                <div className="flex gap-3 mt-6 flex-wrap">
                  <a
                    href={`/api/bhumi?op=certificate&id=${parcel.id}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="gov-btn-primary flex items-center gap-2 text-sm"
                  >
                    <Download className="w-4 h-4" /> {t.downloadCertificate}
                  </a>
                  <Link href={`/passbook?parcelId=${parcel.id}`} className="gov-btn-saffron text-sm">
                    Digital Passbook
                  </Link>
                  <Link href={`/portal/transfer?parcelId=${parcel.id}`} className="gov-btn-secondary text-sm">
                    {t.initiateTransferBtn}
                  </Link>
                  <Link href="/portal/grievance" className="gov-btn-outline text-sm">
                    Report Grievance / Dispute
                  </Link>
                  <Link href="/portal/inheritance" className="gov-btn-outline text-sm">
                    Inheritance Mutation
                  </Link>
                  <button
                    type="button"
                    onClick={() => {
                      const blockedNote = parcel.ownerFreeze?.active
                        ? "Frozen by owner panic switch."
                        : parcel.courtStay?.active
                        ? `Frozen by court stay ${parcel.courtStay.caseNumber}.`
                        : parcel.lien?.active
                        ? `Locked under bank mortgage by ${parcel.lien.bank}.`
                        : "Clear title, safe to verify.";
                      const summaryText =
                        lang === "te"
                          ? `భూరక్ష ధృవీకరణ నివేదిక. పార్సెల్ ${parcel.id}, సర్వే నంబర్ ${parcel.surveyNumber}, జిల్లా ${parcel.district}. విస్తీర్ణం ${parcel.area} చదరపు అడుగులు. ${blockedNote}`
                          : lang === "hi"
                          ? `भूरक्षा सत्यापन रिपोर्ट। पार्सल ${parcel.id}, सर्वे नंबर ${parcel.surveyNumber}, जिला ${parcel.district}। क्षेत्रफल ${parcel.area} वर्ग फीट। ${blockedNote}`
                          : `Verified on BhuRaksha. Parcel ${parcel.id}, Survey ${parcel.surveyNumber} in ${parcel.district}. Area ${parcel.area} square feet. Status ${parcel.status}. ${blockedNote}`;
                      speakVerificationSummary(summaryText, lang);
                    }}
                    className="gov-btn-outline flex items-center gap-2 text-sm"
                  >
                    <Volume2 className="w-4 h-4" /> {t.listenBtn}
                  </button>
                </div>
                </div>
              </div>

              <GpsBoundaryChecker
                geo={parcel.geo}
                areaSqFt={parcel.area}
                onLocationUpdate={setUserDot}
              />

              {parcel.heirs && parcel.heirs.length > 0 && (
                <CoHeirConsentCard
                  parcelId={parcel.id}
                  heirs={parcel.heirs}
                  onSigned={reload}
                />
              )}

              <SatelliteTimeMachine
                geo={parcel.geo}
                surveyNumber={parcel.surveyNumber}
                area={parcel.area}
                flagged={Boolean(parcel.courtStay?.active)}
              />

              <StampDutyEscrowCalculator
                areaSqFt={parcel.area}
                district={parcel.district}
              />

              <OwnerAlertFeed alerts={alerts} />

              {aiReport && <DocumentIntegrityReport report={aiReport} />}

              <div className="gov-card p-6">
                <h3 className="font-bold text-gov-navy mb-4">{t.ownershipHistory}</h3>
                <OwnershipTimeline events={history} />
              </div>
            </div>
          )}
        </div>
      </main>
      <Footer />
    </div>
  );
}
