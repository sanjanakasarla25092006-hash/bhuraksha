"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { ArrowRight, Wallet, ShieldAlert, Unlock } from "lucide-react";
import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";
import { PageHeader } from "@/components/PageHeader";
import { ParcelCard } from "@/components/ParcelCard";
import { OwnerAlertFeed } from "@/components/OwnerAlertFeed";
import { FadeIn } from "@/components/PageTransition";
import { connectWallet, getAuthorizedAddress, getConnectedAddress } from "@/lib/wallet";
import { DEMO_WALLETS } from "@/lib/demo-constants";
import { bhumiApi } from "@/lib/api-client";
import { useLanguage } from "@/lib/i18n";
import type { OwnerAlert, Parcel } from "@/lib/types";

export default function PortalParcelsPage() {
  const { t } = useLanguage();
  const [parcels, setParcels] = useState<Parcel[]>([]);
  const [alerts, setAlerts] = useState<OwnerAlert[]>([]);
  const [wallet, setWallet] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [freezingId, setFreezingId] = useState<number | null>(null);
  const [error, setError] = useState("");
  const [connecting, setConnecting] = useState(false);

  const load = useCallback(async (owner?: string | null) => {
    setLoading(true);
    setError("");
    try {
      bhumiApi.getOwnerAlerts().then(setAlerts).catch(() => {});
      if (!owner) {
        setParcels([]);
        return;
      }
      const data = await bhumiApi.getParcelsByOwner(owner);
      setParcels(data);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to load parcels");
      setParcels([]);
    } finally {
      setLoading(false);
    }
  }, []);

  const toggleFreeze = async (p: Parcel) => {
    const nextActive = !Boolean(p.ownerFreeze?.active);
    setFreezingId(p.id);
    setError("");
    try {
      await bhumiApi.setOwnerFreeze({ parcelId: p.id, active: nextActive });
      await load(wallet);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to toggle LandFreeze");
    } finally {
      setFreezingId(null);
    }
  };

  useEffect(() => {
    const existing = getConnectedAddress();
    if (existing) {
      setWallet(existing);
      load(existing);
      return;
    }
    getAuthorizedAddress().then((addr) => {
      if (addr) {
        setWallet(addr);
        load(addr);
      } else {
        setLoading(false);
      }
    });
  }, [load]);

  const handleConnect = async () => {
    setConnecting(true);
    setError("");
    try {
      const { address } = await connectWallet();
      setWallet(address);
      await load(address);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Wallet connection failed");
    } finally {
      setConnecting(false);
    }
  };

  const selectDemoWallet = (addr: string) => {
    setError("");
    setWallet(addr);
    load(addr);
  };

  return (
    <div className="min-h-screen flex flex-col bg-surface-light">
      <Navbar />
      <PageHeader
        title={t.linkMyParcels}
        hindiTitle="मेरे पार्सल"
        subtitle={t.myParcelsSub}
        breadcrumbs={[{ label: t.grpCitizen, href: "/portal/parcels" }, { label: t.linkMyParcels }]}
      />

      <main id="main-content" className="flex-1 py-10 px-4 md:px-8">
        <div className="max-w-4xl mx-auto">
          <div className="gov-card p-4 mb-6 flex flex-wrap items-center gap-2 text-xs">
            <span className="font-semibold text-gov-navy mr-1">{t.switchDemoAccount}</span>
            {[
              { label: "Seller (0x7099…79C8)", addr: DEMO_WALLETS.seller },
              { label: "Buyer (0x3C44…93BC)", addr: DEMO_WALLETS.buyer },
              { label: "Owner #3 (0x90F7…b906)", addr: DEMO_WALLETS.owner3 },
            ].map((item) => (
              <button
                key={item.addr}
                type="button"
                onClick={() => selectDemoWallet(item.addr)}
                className={`px-2.5 py-1 rounded font-mono transition-colors ${
                  wallet?.toLowerCase() === item.addr.toLowerCase()
                    ? "bg-gov-blue text-white"
                    : "bg-gov-blue-light text-gov-blue hover:bg-gov-blue hover:text-white"
                }`}
              >
                {item.label}
              </button>
            ))}
            <button
              type="button"
              onClick={handleConnect}
              disabled={connecting}
              className="ml-auto px-2.5 py-1 rounded border border-gov-border hover:bg-gov-grey text-gov-navy font-medium disabled:opacity-50"
            >
              {connecting ? t.connecting : t.useMetaMask}
            </button>
          </div>

          {!wallet && (
            <div className="gov-card-elevated p-8 text-center">
              <Wallet className="w-12 h-12 text-gov-blue mx-auto mb-4" />
              <h2 className="text-lg font-bold text-gov-navy">{t.connectYourWallet}</h2>
              <p className="text-gov-muted text-sm mt-2 mb-6">
                {t.connectYourWalletSub}
              </p>
              <div className="flex flex-wrap justify-center gap-3">
                <button
                  onClick={handleConnect}
                  disabled={connecting}
                  className="gov-btn-primary disabled:opacity-50"
                >
                  {connecting ? t.connecting : t.connectWallet}
                </button>
                <button
                  onClick={() => selectDemoWallet(DEMO_WALLETS.seller)}
                  className="gov-btn-secondary"
                >
                  {t.useDemoSeller}
                </button>
              </div>
            </div>
          )}

          {wallet && (
            <p className="text-sm text-gov-muted mb-6 font-mono">
              {t.activeWallet} {wallet}
            </p>
          )}

          {loading && (
            <div className="gov-card p-8 text-center">
              <div className="w-10 h-10 border-4 border-gov-blue border-t-transparent rounded-full animate-spin mx-auto mb-4" />
              <p className="text-gov-muted text-sm">{t.loadingParcels}</p>
            </div>
          )}

          {error && (
            <div className="gov-card p-6 mb-6 text-red-700 bg-red-50 border-red-200">{error}</div>
          )}

          {!loading && !error && wallet && parcels.length === 0 && (
            <div className="gov-card p-8 text-center">
              <p className="text-gov-navy font-semibold">{t.noParcelsFound}</p>
              <p className="text-gov-muted text-sm mt-2">
                {t.noParcelsFoundSub}
              </p>
              <Link href="/verify" className="gov-btn-primary mt-6 inline-flex items-center gap-2">
                {t.searchPublicRegistry} <ArrowRight className="w-4 h-4" />
              </Link>
            </div>
          )}

          {!loading && parcels.length > 0 && (
            <div className="grid md:grid-cols-2 gap-5">
              {parcels.map((p, i) => {
                const isFrozen = Boolean(p.ownerFreeze?.active);
                return (
                  <FadeIn key={p.id} delay={i * 0.1}>
                    <div className="space-y-2">
                      <ParcelCard parcel={p} />
                      <div className="flex gap-2">
                        <Link
                          href={`/passbook?parcelId=${p.id}`}
                          className="flex-1 py-2 px-3 rounded-lg border border-gov-green text-gov-green hover:bg-green-50 text-xs font-bold text-center transition-colors"
                        >
                          Open Digital Passbook
                        </Link>
                        <Link
                          href={`/verify/${p.id}`}
                          className="flex-1 py-2 px-3 rounded-lg border border-gov-border text-gov-navy hover:bg-slate-100 text-xs font-bold text-center transition-colors"
                        >
                          Verify Parcel #{p.id}
                        </Link>
                      </div>
                      <button
                        type="button"
                        onClick={() => toggleFreeze(p)}
                        disabled={freezingId === p.id}
                        className={`w-full py-2.5 px-4 rounded-lg text-xs font-bold inline-flex items-center justify-center gap-2 transition-colors disabled:opacity-40 ${
                          isFrozen
                            ? "bg-gov-green text-white hover:bg-green-700"
                            : "bg-blue-600 text-white hover:bg-blue-700"
                        }`}
                      >
                        {isFrozen ? (
                          <>
                            <Unlock className="w-4 h-4" />
                            {freezingId === p.id ? "Updating…" : "Unfreeze Land (Allow Sales & Liens)"}
                          </>
                        ) : (
                          <>
                            <ShieldAlert className="w-4 h-4" />
                            {freezingId === p.id
                              ? "Freezing…"
                              : "Panic Switch: Freeze My Land Against Fraud"}
                          </>
                        )}
                      </button>
                    </div>
                  </FadeIn>
                );
              })}
            </div>
          )}

          {wallet && parcels.length > 0 && (
            <FadeIn delay={0.3}>
              <Link href="/portal/transfer" className="gov-btn-primary mt-8 inline-flex items-center gap-2">
                {t.initiateTransferBtn} <ArrowRight className="w-4 h-4" />
              </Link>
            </FadeIn>
          )}

          <div className="mt-8">
            <OwnerAlertFeed alerts={alerts} />
          </div>
        </div>
      </main>

      <Footer />
    </div>
  );
}
