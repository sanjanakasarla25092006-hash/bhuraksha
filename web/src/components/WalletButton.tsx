"use client";

import { useState, useEffect, useCallback } from "react";
import {
  connectWallet,
  getAuthorizedAddress,
  getConnectedAddress,
  setDemoAddress,
  shortenAddress,
} from "@/lib/wallet";
import { useLanguage } from "@/lib/i18n";
import { Wallet } from "lucide-react";

export function WalletButton() {
  const { t } = useLanguage();
  const [address, setAddress] = useState<string | null>(null);
  const [isDemo, setIsDemo] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    const existing = getConnectedAddress();
    if (existing) {
      setAddress(existing);
      return;
    }
    getAuthorizedAddress().then((addr) => {
      if (addr) setAddress(addr);
    });
  }, []);

  const activateDemo = useCallback(() => {
    const demo = setDemoAddress();
    setAddress(demo);
    setIsDemo(true);
    setError("");
  }, []);

  const connect = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const { address: addr } = await connectWallet();
      setAddress(addr);
      setIsDemo(false);
    } catch (e) {
      const msg = e instanceof Error ? e.message : "Connection failed";
      if (typeof window !== "undefined" && !window.ethereum) {
        activateDemo();
      } else {
        setError(msg);
      }
    } finally {
      setLoading(false);
    }
  }, [activateDemo]);

  return (
    <div className="flex items-center gap-2">
      {error && (
        <div className="flex items-center gap-1.5">
          <span className="text-xs text-red-600 max-w-[190px] truncate" title={error}>
            {error}
          </span>
          <button
            type="button"
            onClick={activateDemo}
            className="text-xs underline text-gov-blue font-semibold whitespace-nowrap"
          >
            {t.useDemo}
          </button>
        </div>
      )}
      <button
        onClick={connect}
        disabled={loading}
        className="gov-btn-secondary text-xs py-1.5 px-3 flex items-center gap-1.5"
      >
        <Wallet className="w-3.5 h-3.5" />
        {address
          ? `${shortenAddress(address)}${isDemo ? " (Demo)" : ""}`
          : loading
          ? t.connecting
          : t.connectWallet}
      </button>
    </div>
  );
}
