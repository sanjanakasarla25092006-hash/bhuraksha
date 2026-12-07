"use client";

import { useEffect, useState } from "react";
import { ShieldCheck, UserX } from "lucide-react";
import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";
import { PageHeader } from "@/components/PageHeader";
import { bhumiApi, type AdminUser, type AuditEntry } from "@/lib/api-client";
import { DEMO_WALLETS } from "@/lib/demo-constants";
import { shortenAddress } from "@/lib/wallet";

export default function AdminPage() {
  const [wallet, setWallet] = useState("");
  const [name, setName] = useState("");
  const [message, setMessage] = useState("");
  const [users, setUsers] = useState<AdminUser[]>([]);
  const [logs, setLogs] = useState<AuditEntry[]>([]);
  const [loading, setLoading] = useState(false);

  const loadAdminState = () => {
    bhumiApi
      .getAdminState()
      .then((res) => {
        setUsers(res.users);
        setLogs(res.logs);
      })
      .catch(() => {});
  };

  useEffect(() => {
    loadAdminState();
  }, []);

  const grantRole = async () => {
    if (!wallet.trim()) return;
    setLoading(true);
    setMessage("");
    try {
      const updated = await bhumiApi.setRegistrarRole({
        wallet: wallet.trim(),
        name: name.trim() || undefined,
        role: "REGISTRAR",
      });
      setMessage(`REGISTRAR_ROLE granted to ${updated.name} (${shortenAddress(updated.wallet)}).`);
      setWallet("");
      setName("");
      loadAdminState();
    } catch (e) {
      setMessage(e instanceof Error ? e.message : "Failed to grant role");
    } finally {
      setLoading(false);
    }
  };

  const toggleRole = async (u: AdminUser) => {
    const nextRole = u.role === "REGISTRAR" ? "CITIZEN" : "REGISTRAR";
    setLoading(true);
    try {
      await bhumiApi.setRegistrarRole({ wallet: u.wallet, name: u.name, role: nextRole });
      setMessage(`Updated ${u.name} to ${nextRole}.`);
      loadAdminState();
    } catch (e) {
      setMessage(e instanceof Error ? e.message : "Role update failed");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-surface-light">
      <Navbar />
      <PageHeader
        title="Government Admin Panel"
        hindiTitle="सरकारी व्यवस्थापक पैनल"
        subtitle="Grant or revoke REGISTRAR_ROLE on the permissioned blockchain network"
        breadcrumbs={[{ label: "Admin" }]}
      />

      <main id="main-content" className="flex-1 py-10 px-4 md:px-8">
        <div className="max-w-4xl mx-auto space-y-8">
          <div className="gov-card-elevated p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-sm text-gov-muted">
                Default Admin (Hardhat #0): <code className="text-xs">{DEMO_WALLETS.registrar}</code>
              </p>
              <button
                type="button"
                onClick={() => {
                  setWallet("0x9965507D1a55bcC2695C58ba16FB37d819B0A4dc");
                  setName("District Registrar (Rangareddy)");
                }}
                className="text-xs text-gov-blue font-semibold hover:underline"
              >
                Auto-Fill Sample Officer
              </button>
            </div>
            <div className="grid md:grid-cols-2 gap-4">
              <div>
                <label className="metric-label">Officer Name (optional)</label>
                <input
                  className="gov-input mt-1 text-sm"
                  placeholder="e.g. Sub-Registrar Medak"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                />
              </div>
              <div>
                <label className="metric-label">Wallet to grant REGISTRAR_ROLE</label>
                <input
                  className="gov-input mt-1 font-mono text-sm"
                  placeholder="0x…"
                  value={wallet}
                  onChange={(e) => setWallet(e.target.value)}
                />
              </div>
            </div>
            <button onClick={grantRole} className="gov-btn-primary w-full" disabled={!wallet || loading}>
              {loading ? "Updating AccessControl…" : "Grant Registrar Role"}
            </button>
            {message && <p className="gov-disclaimer text-sm">{message}</p>}
          </div>

          <div className="gov-card p-6">
            <h2 className="font-bold text-gov-navy mb-4">Authorized Accounts &amp; Roles</h2>
            <div className="space-y-3">
              {users.map((u) => (
                <div
                  key={u.id}
                  className="flex items-center justify-between gap-4 border-b border-gov-border pb-3 last:border-0 last:pb-0 flex-wrap"
                >
                  <div>
                    <p className="font-semibold text-sm text-gov-navy">{u.name}</p>
                    <p className="font-mono text-xs text-gov-muted">{u.wallet}</p>
                  </div>
                  <div className="flex items-center gap-3">
                    <span
                      className={`text-xs font-semibold px-2.5 py-1 rounded ${
                        u.role === "REGISTRAR"
                          ? "bg-green-100 text-gov-green"
                          : "bg-slate-100 text-slate-600"
                      }`}
                    >
                      {u.role}
                    </span>
                    <button
                      type="button"
                      onClick={() => toggleRole(u)}
                      disabled={loading}
                      className="text-xs px-3 py-1.5 rounded border border-gov-border hover:bg-gov-grey font-medium inline-flex items-center gap-1 disabled:opacity-40"
                    >
                      {u.role === "REGISTRAR" ? (
                        <>
                          <UserX className="w-3.5 h-3.5 text-red-600" /> Revoke
                        </>
                      ) : (
                        <>
                          <ShieldCheck className="w-3.5 h-3.5 text-gov-green" /> Grant Registrar
                        </>
                      )}
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="gov-card p-6">
            <h2 className="font-bold text-gov-navy mb-4">System Audit Trail</h2>
            {logs.length === 0 ? (
              <p className="text-sm text-gov-muted">No audit events recorded yet. Perform any registration, transfer, or role update to populate.</p>
            ) : (
              <div className="space-y-2 text-xs font-mono">
                {logs.map((l) => (
                  <div key={l.id} className="flex flex-wrap justify-between gap-2 border-b border-gov-border pb-2 last:border-0">
                    <span className="font-semibold text-gov-blue">{l.action}</span>
                    <span className="text-gov-muted">
                      Actor: {l.actor.startsWith("0x") ? shortenAddress(l.actor) : l.actor} · Target: {l.target}
                    </span>
                    <span className="text-gov-muted">{new Date(l.createdAt).toLocaleTimeString()}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </main>
      <Footer />
    </div>
  );
}
