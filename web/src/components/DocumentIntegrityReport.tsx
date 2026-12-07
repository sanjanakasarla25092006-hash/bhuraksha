"use client";

import type { AiReport } from "@/lib/types";
import { ShieldCheck, ShieldAlert, ShieldX } from "lucide-react";

export function DocumentIntegrityReport({ report }: { report: AiReport }) {
  const Icon =
    report.verdict === "LIKELY_GENUINE"
      ? ShieldCheck
      : report.verdict === "SUSPICIOUS"
      ? ShieldAlert
      : ShieldX;

  const color =
    report.verdict === "LIKELY_GENUINE"
      ? "text-gov-green border-green-200 bg-green-50"
      : report.verdict === "SUSPICIOUS"
      ? "text-amber-700 border-amber-200 bg-amber-50"
      : "text-red-700 border-red-200 bg-red-50";

  const barColor =
    report.verdict === "LIKELY_GENUINE"
      ? "bg-gov-green"
      : report.verdict === "SUSPICIOUS"
      ? "bg-amber-500"
      : "bg-red-600";

  const fs = report.forensicsSummary;

  return (
    <div className={`gov-card p-5 border ${color}`}>
      <div className="flex items-start gap-3">
        <Icon className="w-8 h-8 shrink-0" />
        <div className="flex-1 min-w-0">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <h3 className="font-bold">Document Integrity &amp; AI Forensic Report</h3>
            <span className="text-[11px] font-mono bg-white/80 px-2 py-0.5 rounded border border-current/20">
              {report.model}
            </span>
          </div>

          <p className="text-sm mt-1">
            Verdict: <strong>{report.verdict.replace(/_/g, " ")}</strong> · Risk Score:{" "}
            <strong>{report.riskScore}/100</strong>
          </p>

          <div className="w-full h-2 bg-white/80 rounded-full overflow-hidden border border-slate-200 mt-2">
            <div
              className={`h-full transition-all duration-500 ${barColor}`}
              style={{ width: `${Math.max(4, report.riskScore)}%` }}
            />
          </div>

          {report.hashMatch !== null && (
            <p className="text-xs mt-2 font-semibold">
              Cryptographic check:{" "}
              {report.hashMatch
                ? "✓ Ledger & Survey/Area Anchor Verified"
                : "✗ HASH MISMATCH — TAMPERED"}
            </p>
          )}

          {fs && (
            <div className="mt-2.5 flex flex-wrap gap-1.5 text-[11px] font-mono">
              {fs.producer && (
                <span className="bg-white/80 px-2 py-0.5 rounded border border-slate-200 text-gov-navy">
                  Producer: {fs.producer}
                </span>
              )}
              {typeof fs.eofCount === "number" && fs.eofCount > 0 && (
                <span className="bg-white/80 px-2 py-0.5 rounded border border-slate-200 text-gov-navy">
                  Revisions (%%EOF): {fs.eofCount}
                </span>
              )}
              {fs.detectedSurvey && (
                <span className="bg-white/80 px-2 py-0.5 rounded border border-slate-200 text-gov-navy">
                  Survey: {fs.detectedSurvey}
                </span>
              )}
              {fs.detectedAreaSqFt && (
                <span className="bg-white/80 px-2 py-0.5 rounded border border-slate-200 text-gov-navy">
                  Area: {fs.detectedAreaSqFt.toLocaleString()} sq.ft
                </span>
              )}
              {typeof fs.hasStampCertificateNo === "boolean" && (
                <span className="bg-white/80 px-2 py-0.5 rounded border border-slate-200 text-gov-navy">
                  e-Stamp GRN: {fs.hasStampCertificateNo ? "Present ✓" : "Missing ✗"}
                </span>
              )}
            </div>
          )}

          <ul className="mt-3 space-y-1 text-sm">
            {report.reasons.map((r, i) => (
              <li key={i}>• {r}</li>
            ))}
          </ul>

          <div className="mt-3 grid sm:grid-cols-2 gap-2 text-xs">
            {Object.entries(report.indicators).map(([k, v]) => (
              <div key={k} className="bg-white/75 rounded-btn px-2.5 py-1.5 border border-slate-200/70">
                <span className="text-gov-muted capitalize font-semibold">
                  {k.replace(/([A-Z])/g, " $1")}:
                </span>{" "}
                <span className="text-gov-navy">{v}</span>
              </div>
            ))}
          </div>

          {fs?.recommendation && (
            <p className="mt-3 text-xs font-bold bg-white/85 px-3 py-2 rounded border border-current/20">
              Recommendation: {fs.recommendation}
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
