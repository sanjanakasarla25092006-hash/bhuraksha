"use client";

import { BrowserProvider, type Signer } from "ethers";
import { DEMO_WALLETS } from "./demo-constants";

const CHAIN_ID = Number(process.env.NEXT_PUBLIC_CHAIN_ID || 31337);

let cachedAddress: string | null = null;
let cachedProvider: BrowserProvider | null = null;

export async function connectWallet(): Promise<{ address: string; signer: Signer }> {
  if (typeof window === "undefined" || !window.ethereum) {
    throw new Error("MetaMask not found. Install MetaMask or use demo mode.");
  }

  // Fast path: if already authorized, return immediately without stalling
  const existing = await getAuthorizedAddress();
  if (existing) {
    cachedProvider = new BrowserProvider(window.ethereum);
    const signer = await cachedProvider.getSigner(existing);
    return { address: existing, signer };
  }

  const accounts = (await Promise.race([
    window.ethereum.request({ method: "eth_requestAccounts" }),
    new Promise<never>((_, reject) =>
      setTimeout(
        () => reject(new Error("MetaMask approval timed out — click the MetaMask fox icon in Chrome to approve.")),
        12_000
      )
    ),
  ])) as string[];

  if (!accounts || accounts.length === 0) {
    throw new Error("No MetaMask account selected.");
  }

  cachedAddress = accounts[0];
  cachedProvider = new BrowserProvider(window.ethereum);
  const signer = await cachedProvider.getSigner(accounts[0]);
  return { address: accounts[0], signer };
}

export async function getAuthorizedAddress(): Promise<string | null> {
  if (cachedAddress) return cachedAddress;
  if (typeof window === "undefined" || !window.ethereum) return null;
  try {
    const accounts = (await window.ethereum.request({ method: "eth_accounts" })) as string[];
    if (accounts && accounts.length > 0) {
      cachedAddress = accounts[0];
      return cachedAddress;
    }
  } catch {
    // ignore
  }
  return null;
}

export function setDemoAddress(addr: string = DEMO_WALLETS.seller): string {
  cachedAddress = addr;
  return cachedAddress;
}

export function getConnectedAddress(): string | null {
  return cachedAddress;
}

export async function ensureCorrectNetwork(): Promise<void> {
  if (typeof window === "undefined" || !window.ethereum) return;
  const chainIdHex = await window.ethereum.request({ method: "eth_chainId" });
  const current = parseInt(chainIdHex as string, 16);
  if (current === CHAIN_ID) return;

  try {
    await window.ethereum.request({
      method: "wallet_switchEthereumChain",
      params: [{ chainId: `0x${CHAIN_ID.toString(16)}` }],
    });
  } catch (err: unknown) {
    const e = err as { code?: number };
    if (e.code === 4902) {
      await window.ethereum.request({
        method: "wallet_addEthereumChain",
        params: [
          {
            chainId: `0x${CHAIN_ID.toString(16)}`,
            chainName: "BhuRaksha Local",
            rpcUrls: [process.env.NEXT_PUBLIC_CHAIN_RPC || "http://127.0.0.1:8545"],
            nativeCurrency: { name: "ETH", symbol: "ETH", decimals: 18 },
          },
        ],
      });
    } else {
      throw err;
    }
  }
}

export function shortenAddress(addr: string): string {
  return `${addr.slice(0, 6)}…${addr.slice(-4)}`;
}

declare global {
  interface Window {
    ethereum?: {
      request: (args: { method: string; params?: unknown[] }) => Promise<unknown>;
      on?: (event: string, handler: (...args: unknown[]) => void) => void;
    };
  }
}
