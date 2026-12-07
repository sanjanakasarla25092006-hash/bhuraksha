"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Lock, Unlock, Landmark, ArrowRight, Gavel } from "lucide-react";
import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";
import { PageHeader } from "@/components/PageHeader";
import { ParcelSatellitePreview } from "@/components/ParcelSatellitePreview";
import { bhumiApi } from "@/lib/api-client";
import { useLanguage } from "@/lib/i18n";
import type { Parcel } from "@/lib/types";

export default function BankLienLockPage() {
  const { t } = useLanguage();
  const [parcels, setParcels] = useState<Parcel[]>([]);
  const [bankName, setBankName] = useState("State Bank of India");
  const [loanAmount, setLoanAmount] = useState("₹12,00,000");
  const [courtName, setCourtName] = useState("Telangana Revenue Tribunal");
  const [caseNumber, setCaseNumber] = useState("OS-412/2026");
  const [busyId, setBusyId] = useState<number | null>(null);
  const [notice, setNotice] = useState("");

  const load = () => {
    bhumiApi.getParcels().then(setParcels).catch(() => {});
  };

  useEffect(() => {
    load();
  }, []);

  const toggleCourtStay = async (p: Parcel, active: boolean) => {
    setBusyId(p.id);
    setNotice("");
    try {
      await bhumiApi.setCourtStay({
        parcelId: p.id,
        active,
        courtName,
        caseNumber,
      });
      setNotice(
        active
          ? `NyaySetu Court Stay placed on Parcel #${p.id} (${courtName} · ${caseNumber}).`
          : `Court Stay vacated on Parcel #${p.id} (${caseNumber}).`
      );
      load();
    } catch (e) {
      setNotice(e instanceof Error ? e.message : "Failed to update court stay");
    } finally {
      setBusyId(null);
    }
  };

  const toggleLien = async (p: Parcel, active: boolean) => {
    setBusyId(p.id);
    setNotice("");
    try {
      await bhumiApi.setParcelLien({
        parcelId: p.id,
        active,
        bank: bankName,
        amount: loanAmount,
      });
      setNotice(
        active
          ? `LienLock placed on Parcel #${p.id} (${bankName} · ${loanAmount}). Sales are now frozen.`
          : `Bank NOC issued for Parcel #${p.id}. Mortgage lien cleared and parcel unlocked for sale.`
      );
      load();
    } catch (e) {
      setNotice(e instanceof Error ? e.message : "Failed to update lien");
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-surface-light">
      <Navbar />
      <PageHeader
        title={t.bankPageTitle}
        hindiTitle="बैंक लियन-लॉक और बंधक पोर्टल"
        subtitle={t.bankPageSub}
        breadcrumbs={[{ label: t.linkBankLien }]}
      />

      <main id="main-content" className="flex-1 py-10 px-4 md:px-8">
        <div className="max-w-5xl mx-auto space-y-6">
          <div className="gov-card-elevated p-6">
            <div className="flex items-center gap-2 mb-3">
              <Landmark className="w-5 h-5 text-gov-blue" />
              <h2 className="font-semibold text-gov-navy">{t.bankCredsTitle}</h2>
            </div>
            <div className="grid md:grid-cols-2 gap-4">
              <div>
                <label className="metric-label">{t.bankNameLabel}</label>
                <input
                  className="gov-input mt-1 text-sm"
                  value={bankName}
                  onChange={(e) => setBankName(e.target.value)}
                />
              </div>
              <div>
                <label className="metric-label">{t.loanAmountLabel}</label>
                <input
                  className="gov-input mt-1 text-sm"
                  value={loanAmount}
                  onChange={(e) => setLoanAmount(e.target.value)}
                />
              </div>
              <div>
                <label className="metric-label">NyaySetu Court / Tribunal Name</label>
                <input
                  className="gov-input mt-1 text-sm"
                  value={courtName}
                  onChange={(e) => setCourtName(e.target.value)}
                />
              </div>
              <div>
                <label className="metric-label">Litigation / Stay Case No.</label>
                <input
                  className="gov-input mt-1 text-sm font-mono"
                  value={caseNumber}
                  onChange={(e) => setCaseNumber(e.target.value)}
                />
              </div>
            </div>
            {notice && <p className="gov-disclaimer text-sm mt-4">{notice}</p>}
          </div>

          <div className="grid md:grid-cols-3 gap-5">
            {parcels.map((p) => {
              const locked = Boolean(p.lien?.active);
              return (
                <div key={p.id} className="gov-card overflow-hidden flex flex-col">
                  <ParcelSatellitePreview
                    geo={p.geo}
                    surveyNumber={p.surveyNumber}
                    area={p.area}
                    status={p.status}
                    lienActive={locked}
                    freezeActive={Boolean(p.ownerFreeze?.active)}
                    courtStayActive={Boolean(p.courtStay?.active)}
                    heightClass="h-40"
                  />
                  <div className="p-5 flex-1 flex flex-col">
                    <div className="flex items-center justify-between gap-2 mb-2">
                      <p className="font-mono font-bold text-gov-blue">Parcel #{p.id}</p>
                      <span
                        className={`text-[11px] font-semibold px-2 py-0.5 rounded ${
                          locked
                            ? "bg-orange-100 text-orange-800"
                            : "bg-green-100 text-gov-green"
                        }`}
                      >
                        {locked ? "LIEN LOCKED" : "CLEAR TITLE"}
                      </span>
                    </div>
                    <p className="text-sm text-gov-navy font-medium">
                      Survey {p.surveyNumber} · {p.district}
                    </p>
                    <p className="text-xs text-gov-muted mt-1">
                      {locked
                        ? `Mortgaged to ${p.lien?.bank} (${p.lien?.amount})`
                        : "No active bank encumbrance"}
                    </p>

                    <div className="mt-auto pt-4 space-y-2">
                      {locked ? (
                        <button
                          type="button"
                          onClick={() => toggleLien(p, false)}
                          disabled={busyId === p.id}
                          className="w-full gov-btn-primary text-xs inline-flex items-center justify-center gap-1.5 disabled:opacity-40"
                        >
                          <Unlock className="w-3.5 h-3.5" />
                          {busyId === p.id ? "…" : t.releaseLienBtn}
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => toggleLien(p, true)}
                          disabled={busyId === p.id}
                          className="w-full px-3 py-2 rounded-md bg-orange-600 hover:bg-orange-700 text-white font-semibold text-xs inline-flex items-center justify-center gap-1.5 disabled:opacity-40 transition-colors"
                        >
                          <Lock className="w-3.5 h-3.5" />
                          {busyId === p.id ? "…" : t.placeLienBtn}
                        </button>
                      )}
                      {p.courtStay?.active ? (
                        <button
                          type="button"
                          onClick={() => toggleCourtStay(p, false)}
                          disabled={busyId === p.id}
                          className="w-full px-3 py-2 rounded-md bg-slate-800 hover:bg-slate-900 text-white font-semibold text-xs inline-flex items-center justify-center gap-1.5 disabled:opacity-40 transition-colors"
                        >
                          <Gavel className="w-3.5 h-3.5" />
                          Vacate Court Stay ({p.courtStay.caseNumber})
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => toggleCourtStay(p, true)}
                          disabled={busyId === p.id}
                          className="w-full px-3 py-2 rounded-md bg-red-600 hover:bg-red-700 text-white font-semibold text-xs inline-flex items-center justify-center gap-1.5 disabled:opacity-40 transition-colors"
                        >
                          <Gavel className="w-3.5 h-3.5" />
                          Place NyaySetu Court Stay
                        </button>
                      )}
                      <Link
                        href={`/portal/transfer?parcelId=${p.id}`}
                        className="text-xs text-gov-blue hover:underline inline-flex items-center gap-1"
                      >
                        Test Transfer Guard <ArrowRight className="w-3 h-3" />
                      </Link>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </main>

      <Footer />
    </div>
  );
}
