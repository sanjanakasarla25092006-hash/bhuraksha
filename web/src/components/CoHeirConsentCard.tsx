"use client";

import { useState } from "react";
import { Users, CheckCircle2, ShieldCheck, Fingerprint, Eye, PenTool, UserCheck } from "lucide-react";
import { bhumiApi } from "@/lib/api-client";
import type { HeirConsent, VerificationMethod } from "@/lib/types";

export function CoHeirConsentCard({
  parcelId,
  heirs,
  onSigned,
  compact = false,
}: {
  parcelId: number;
  heirs: HeirConsent[];
  onSigned?: () => void;
  compact?: boolean;
}) {
  const [signingName, setSigningName] = useState<string | null>(null);
  const [notice, setNotice] = useState("");

  if (!heirs || heirs.length === 0) return null;

  const signedCount = heirs.filter((h) => h.signed).length;
  const allSigned = signedCount === heirs.length;

  const handleSign = async (heirName: string, method: VerificationMethod) => {
    setSigningName(`${heirName}:${method}`);
    setNotice("");
    try {
      const proofHash = `0x${Array.from(
        new TextEncoder().encode(`${parcelId}-${heirName}-${method}-${Date.now()}`)
      )
        .map((b) => b.toString(16).padStart(2, "0"))
        .join("")
        .slice(0, 64)
        .padEnd(64, "0")}`;
      await bhumiApi.signHeirConsent({ parcelId, heirName, method, proofHash });
      setNotice(`${method} verification recorded for ${heirName}.`);
      onSigned?.();
    } catch (e) {
      setNotice(e instanceof Error ? e.message : "Failed to record consent");
    } finally {
      setSigningName(null);
    }
  };

  return (
    <div
      className={`rounded-card border ${
        allSigned ? "bg-green-50/60 border-green-200" : "bg-amber-50/70 border-amber-200"
      } ${compact ? "p-4" : "p-6"}`}
    >
      <div className="flex items-center justify-between gap-3 flex-wrap mb-3">
        <div className="flex items-center gap-2">
          <Users className={`w-5 h-5 ${allSigned ? "text-gov-green" : "text-amber-700"}`} />
          <div>
            <h3 className="font-bold text-sm text-gov-navy">
              VanshPariksha — Family Co-Heir Consent Shield
            </h3>
            <p className="text-xs text-gov-muted">
              Prevents secret sales of ancestral/joint property without family approval
            </p>
          </div>
        </div>
        <span
          className={`text-xs font-mono font-bold px-2.5 py-1 rounded-full ${
            allSigned ? "bg-green-100 text-gov-green" : "bg-amber-100 text-amber-800"
          }`}
        >
          {signedCount}/{heirs.length} Heirs Signed
        </span>
      </div>

      <div className="w-full h-2 bg-white/80 rounded-full overflow-hidden border border-slate-200 mb-3">
        <div
          className={`h-full transition-all duration-300 ${
            allSigned ? "bg-gov-green" : "bg-amber-500"
          }`}
          style={{ width: `${Math.round((signedCount / heirs.length) * 100)}%` }}
        />
      </div>

      <div className="space-y-2">
        {heirs.map((h) => (
          <div
            key={h.name}
            className="flex items-center justify-between gap-2 bg-white rounded-md border border-slate-200 px-3 py-2 text-xs"
          >
            <div>
              <span className="font-semibold text-gov-navy">{h.name}</span>{" "}
              <span className="text-gov-muted">· {h.relation}</span>
            </div>
            {h.signed ? (
              <span className="inline-flex items-center gap-1 text-gov-green font-semibold">
                <CheckCircle2 className="w-3.5 h-3.5" /> Verified ({h.method || "SIGNATURE"})
              </span>
            ) : (
              <div className="flex flex-wrap gap-1.5">
                {[
                  { m: "SIGNATURE" as const, label: "e-Sign", icon: PenTool },
                  { m: "FINGERPRINT" as const, label: "Fingerprint", icon: Fingerprint },
                  { m: "IRIS" as const, label: "Eye / Iris", icon: Eye },
                  { m: "WITNESS_OTP" as const, label: "OTP Witness", icon: UserCheck },
                ].map((opt) => {
                  const Icon = opt.icon;
                  const busy = signingName === `${h.name}:${opt.m}`;
                  return (
                    <button
                      key={opt.m}
                      type="button"
                      onClick={() => handleSign(h.name, opt.m)}
                      disabled={Boolean(signingName)}
                      className="inline-flex items-center gap-1 px-2 py-1 rounded bg-gov-blue text-white hover:bg-gov-navy font-semibold disabled:opacity-40 transition-colors"
                      title={`Verify ${h.name} via ${opt.label}`}
                    >
                      <Icon className="w-3 h-3" />
                      {busy ? "…" : opt.label}
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        ))}
      </div>

      {notice && (
        <p className="mt-2.5 text-xs font-medium text-gov-green flex items-center gap-1.5">
          <ShieldCheck className="w-3.5 h-3.5" /> {notice}
        </p>
      )}
    </div>
  );
}
