"use client";

import { useState, useEffect, useCallback } from "react";
import {
  connectWallet,
  getAuthorizedAddress,
  getConnectedAddress,
  setDemoAddress,
  shortenAddress,
} from "@/lib/wallet";
import { Wallet } from "lucide-react";

export function WalletButton() {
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
        const demo = setDemoAddress();
        setAddress(demo);
        setIsDemo(true);
        setError("");
      } else {
        setError(msg);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  return (
    <div className="flex items-center gap-2">
      {error && <span className="text-xs text-red-600 max-w-[200px] truncate" title={error}>{error}</span>}
      <button
        onClick={connect}
        disabled={loading}
        className="gov-btn-secondary text-xs py-1.5 px-3 flex items-center gap-1.5"
      >
        <Wallet className="w-3.5 h-3.5" />
        {address
          ? `${shortenAddress(address)}${isDemo ? " (Demo)" : ""}`
          : loading
          ? "Connecting…"
          : "Connect Wallet"}
      </button>
    </div>
  );
}
