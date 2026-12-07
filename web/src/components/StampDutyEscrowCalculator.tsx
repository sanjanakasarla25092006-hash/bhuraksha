"use client";

import { useEffect, useMemo, useState } from "react";
import { Calculator, AlertTriangle, ShieldCheck, Lock } from "lucide-react";

export interface EscrowSummary {
  active: boolean;
  declaredPrice: number;
  circleRateTotal: number;
  stampDuty: number;
  registrationFee: number;
  underValued: boolean;
}

const STATE_RATES: Record<
  string,
  { label: string; stampMale: number; stampFemale: number; regPct: number; ratePerSqFt: number }
> = {
  telangana: {
    label: "Telangana (HMDA / Medak)",
    stampMale: 5.5,
    stampFemale: 4.5,
    regPct: 0.5,
    ratePerSqFt: 650,
  },
  maharashtra: {
    label: "Maharashtra (Pune / MMR)",
    stampMale: 6.0,
    stampFemale: 5.0,
    regPct: 1.0,
    ratePerSqFt: 4800,
  },
  karnataka: {
    label: "Karnataka (Bengaluru / Rural)",
    stampMale: 5.6,
    stampFemale: 4.6,
    regPct: 1.0,
    ratePerSqFt: 2200,
  },
};

export function StampDutyEscrowCalculator({
  areaSqFt,
  district,
  showEscrowToggle = false,
  onEscrowChange,
}: {
  areaSqFt: number;
  district?: string;
  showEscrowToggle?: boolean;
  onEscrowChange?: (summary: EscrowSummary) => void;
}) {
  const defaultStateKey = district?.toLowerCase().includes("pune") ? "maharashtra" : "telangana";
  const [stateKey, setStateKey] = useState(defaultStateKey);
  const [buyerGender, setBuyerGender] = useState<"female" | "male">("female");
  const [lockEscrow, setLockEscrow] = useState(true);

  const preset = STATE_RATES[stateKey] ?? STATE_RATES.telangana;
  const circleRateTotal = useMemo(
    () => Math.max(500000, Math.round((areaSqFt || 1000) * preset.ratePerSqFt)),
    [areaSqFt, preset.ratePerSqFt]
  );

  const [declaredPrice, setDeclaredPrice] = useState<number>(() =>
    Math.round(circleRateTotal * 1.08)
  );

  useEffect(() => {
    setDeclaredPrice(Math.round(circleRateTotal * 1.08));
  }, [circleRateTotal]);

  const stampPct = buyerGender === "female" ? preset.stampFemale : preset.stampMale;
  const effectiveBase = Math.max(declaredPrice || 0, circleRateTotal);
  const stampDuty = Math.round((effectiveBase * stampPct) / 100);
  const registrationFee = Math.round((effectiveBase * preset.regPct) / 100);
  const underValued = declaredPrice > 0 && declaredPrice < circleRateTotal * 0.8;

  useEffect(() => {
    onEscrowChange?.({
      active: lockEscrow,
      declaredPrice: declaredPrice || 0,
      circleRateTotal,
      stampDuty,
      registrationFee,
      underValued,
    });
  }, [lockEscrow, declaredPrice, circleRateTotal, stampDuty, registrationFee, underValued, onEscrowChange]);

  return (
    <div className="gov-card p-6 border border-slate-200 space-y-4">
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <div className="flex items-center gap-2">
          <Calculator className="w-5 h-5 text-gov-blue" />
          <div>
            <h3 className="font-bold text-gov-navy text-sm">
              Stamp Duty, Circle-Rate Valuation &amp; Smart Escrow
            </h3>
            <p className="text-xs text-gov-muted">
              Check official Govt Circle Rate, rebate savings &amp; under-valuation fraud flags
            </p>
          </div>
        </div>
        <span className="text-[11px] font-mono bg-gov-blue-light text-gov-blue px-2.5 py-0.5 rounded font-semibold">
          ~₹{preset.ratePerSqFt.toLocaleString("en-IN")}/sq.ft Circle Rate
        </span>
      </div>

      <div className="grid md:grid-cols-3 gap-3">
        <div>
          <label className="metric-label">State / Circle Zone</label>
          <select
            className="gov-input mt-1 text-xs"
            value={stateKey}
            onChange={(e) => setStateKey(e.target.value)}
          >
            {Object.entries(STATE_RATES).map(([k, v]) => (
              <option key={k} value={k}>
                {v.label}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="metric-label">Buyer Category</label>
          <select
            className="gov-input mt-1 text-xs"
            value={buyerGender}
            onChange={(e) => setBuyerGender(e.target.value as "female" | "male")}
          >
            <option value="female">Female Buyer (1% Rebate)</option>
            <option value="male">Male / Joint Ownership</option>
          </select>
        </div>

        <div>
          <label className="metric-label">Declared Sale Price (₹)</label>
          <input
            type="number"
            min={0}
            step={50000}
            className="gov-input mt-1 text-xs font-mono"
            value={declaredPrice}
            onChange={(e) => setDeclaredPrice(Number(e.target.value) || 0)}
          />
        </div>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-3 text-xs">
        <div className="p-3 rounded bg-slate-50 border border-slate-200">
          <p className="text-gov-muted">Govt Circle Value</p>
          <p className="font-bold text-gov-navy text-sm mt-0.5">
            ₹{circleRateTotal.toLocaleString("en-IN")}
          </p>
        </div>
        <div className="p-3 rounded bg-slate-50 border border-slate-200">
          <p className="text-gov-muted">Stamp Duty ({stampPct}%)</p>
          <p className="font-bold text-gov-navy text-sm mt-0.5">
            ₹{stampDuty.toLocaleString("en-IN")}
          </p>
        </div>
        <div className="p-3 rounded bg-slate-50 border border-slate-200">
          <p className="text-gov-muted">Reg. Fee ({preset.regPct}%)</p>
          <p className="font-bold text-gov-navy text-sm mt-0.5">
            ₹{registrationFee.toLocaleString("en-IN")}
          </p>
        </div>
        <div className="p-3 rounded bg-gov-blue-light border border-gov-blue/20">
          <p className="text-gov-blue font-semibold">Total Govt Charges</p>
          <p className="font-bold text-gov-navy text-sm mt-0.5">
            ₹{(stampDuty + registrationFee).toLocaleString("en-IN")}
          </p>
        </div>
      </div>

      {underValued ? (
        <div className="p-3 rounded bg-red-50 border border-red-200 text-xs text-red-800 flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 shrink-0 text-red-600" />
          <span>
            <strong>Under-Valuation / Benami Alert:</strong> Declared price is more than 20% below
            Govt Circle Rate (₹{circleRateTotal.toLocaleString("en-IN")}). Duty will still be
            assessed on Circle Value.
          </span>
        </div>
      ) : (
        <div className="p-2.5 rounded bg-green-50 border border-green-200 text-xs text-gov-green flex items-center gap-2">
          <ShieldCheck className="w-4 h-4 shrink-0" />
          <span>Valuation aligns cleanly with Government Circle Rate guidelines.</span>
        </div>
      )}

      {showEscrowToggle && (
        <label className="flex items-start gap-2.5 p-3 rounded border border-gov-blue/25 bg-gov-blue-light/50 cursor-pointer text-xs">
          <input
            type="checkbox"
            checked={lockEscrow}
            onChange={(e) => setLockEscrow(e.target.checked)}
            className="mt-0.5"
          />
          <div>
            <span className="font-bold text-gov-navy inline-flex items-center gap-1">
              <Lock className="w-3.5 h-3.5 text-gov-blue" />
              Lock Booking Advance in Atomic Smart Escrow (10% = ₹
              {Math.round(declaredPrice * 0.1).toLocaleString("en-IN")})
            </span>
            <p className="text-gov-muted mt-0.5">
              Funds release to seller only after Registrar finalization; auto-refunded if Lien, Court
              Stay, or AI Forgery blocks the sale.
            </p>
          </div>
        </label>
      )}
    </div>
  );
}
