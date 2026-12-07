"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowRight, CheckCircle2 } from "lucide-react";
import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";
import { PageHeader } from "@/components/PageHeader";
import { bhumiApi } from "@/lib/api-client";
import { connectWallet, getAuthorizedAddress, shortenAddress } from "@/lib/wallet";
import { DEMO_WALLETS } from "@/lib/demo-constants";
import { useLanguage } from "@/lib/i18n";
import type { TransferRequest } from "@/lib/types";

export default function ApprovalsPage() {
  const { t } = useLanguage();
  const [transfers, setTransfers] = useState<TransferRequest[]>([]);
  const [wallet, setWallet] = useState(DEMO_WALLETS.buyer);
  const [loading, setLoading] = useState<number | null>(null);
  const [receipt, setReceipt] = useState<string>("");

  const load = async (w: string) => {
    const data = await bhumiApi.getTransfers(w);
    setTransfers(data.filter((t) => t.status === "PendingBuyer"));
  };

  useEffect(() => {
    getAuthorizedAddress()
      .then((address) => {
        const active = address || DEMO_WALLETS.buyer;
        setWallet(active);
        return load(active);
      })
      .catch(() => {
        setWallet(DEMO_WALLETS.buyer);
        return load(DEMO_WALLETS.buyer);
      });
  }, []);

  const switchWallet = (addr: string) => {
    setWallet(addr);
    setReceipt("");
    load(addr);
  };

  const approve = async (tid: number) => {
    setLoading(tid);
    setReceipt("");
    try {
      const res = await bhumiApi.chainAction({ action: "buyerApprove", buyer: wallet, transferId: tid });
      setReceipt(`Transfer #${tid} signed by Buyer (${shortenAddress(wallet)}). Tx: ${res.txHash}`);
      await load(wallet);
    } catch (e) {
      alert(e instanceof Error ? e.message : "Approval failed");
    } finally {
      setLoading(null);
    }
  };

  const reject = async (tid: number) => {
    const reason = window.prompt("Enter reason for rejection:");
    if (!reason) return;
    setLoading(tid);
    setReceipt("");
    try {
      await bhumiApi.chainAction({ action: "reject", actor: wallet, transferId: tid, reason });
      setReceipt(`Transfer #${tid} rejected by Buyer. Parcel unlocked back to Active.`);
      await load(wallet);
    } catch (e) {
      alert(e instanceof Error ? e.message : "Rejection failed");
    } finally {
      setLoading(null);
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-surface-light">
      <Navbar />
      <PageHeader
        title={t.approvalsPageTitle}
        hindiTitle="खरीदार अनुमोदन"
        subtitle={t.approvalsPageSub}
        breadcrumbs={[{ label: t.approvalsPageTitle }]}
      />

      <main id="main-content" className="flex-1 py-10 px-4 md:px-8">
        <div className="max-w-3xl mx-auto space-y-4">
          <div className="gov-card p-4 flex flex-wrap items-center gap-2 text-xs">
            <span className="font-semibold text-gov-navy">{t.actingAsBuyer}</span>
            {[
              { label: "Demo Buyer (0x3C44…93BC)", addr: DEMO_WALLETS.buyer },
              { label: "Demo Seller (0x7099…79C8)", addr: DEMO_WALLETS.seller },
            ].map((item) => (
              <button
                key={item.addr}
                type="button"
                onClick={() => switchWallet(item.addr)}
                className={`px-2.5 py-1 rounded font-mono transition-colors ${
                  wallet.toLowerCase() === item.addr.toLowerCase()
                    ? "bg-gov-blue text-white"
                    : "bg-gov-blue-light text-gov-blue hover:bg-gov-blue hover:text-white"
                }`}
              >
                {item.label}
              </button>
            ))}
            <button
              type="button"
              onClick={() =>
                connectWallet()
                  .then(({ address }) => switchWallet(address))
                  .catch((e) => alert(e instanceof Error ? e.message : "MetaMask unavailable"))
              }
              className="ml-auto px-2.5 py-1 rounded border border-gov-border hover:bg-gov-grey text-gov-navy font-medium"
            >
              {t.useMetaMask}
            </button>
          </div>

          {receipt && (
            <div className="gov-card p-4 bg-green-50 border-green-200 text-sm text-gov-green flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <CheckCircle2 className="w-5 h-5 shrink-0" />
                <span>{receipt}</span>
              </div>
              <Link href="/dashboard/transfers" className="gov-btn-primary text-xs inline-flex items-center gap-1">
                {t.nextStepQueue} <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>
          )}

          {transfers.length === 0 && (
            <div className="gov-card p-6 text-center text-gov-muted space-y-3">
              <p>{t.noPendingApprovals} {shortenAddress(wallet)}.</p>
              <div className="flex justify-center gap-3 flex-wrap text-xs">
                <Link href="/portal/transfer" className="gov-btn-secondary">
                  {t.initiateTransferBtn} →
                </Link>
                <Link href="/dashboard/transfers" className="gov-btn-primary">
                  {t.linkTransferQueue} →
                </Link>
              </div>
            </div>
          )}

          {transfers.map((tItem) => (
            <div key={tItem.id} className="gov-card p-5 flex justify-between items-center gap-4 flex-wrap">
              <div>
                <p className="font-semibold">Transfer #{tItem.id} · {t.parcelWord} #{tItem.parcelId}</p>
                <p className="text-sm text-gov-muted">
                  {shortenAddress(tItem.seller)} → {shortenAddress(tItem.buyer)}
                </p>
              </div>
              <div className="flex gap-2">
                <button
                  onClick={() => approve(tItem.id)}
                  disabled={loading === tItem.id}
                  className="gov-btn-primary text-sm disabled:opacity-40"
                >
                  {loading === tItem.id ? t.signing : t.reviewAndSign}
                </button>
                <button
                  onClick={() => reject(tItem.id)}
                  disabled={loading === tItem.id}
                  className="px-4 py-2 bg-red-100 text-red-700 hover:bg-red-200 rounded-md font-semibold text-sm disabled:opacity-40 transition-colors"
                >
                  {t.rejectBtn}
                </button>
              </div>
            </div>
          ))}
        </div>
      </main>
      <Footer />
    </div>
  );
}
