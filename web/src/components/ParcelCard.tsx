"use client";

import Link from "next/link";
import { cn } from "@/lib/utils";
import type { Parcel, ParcelStatus } from "@/lib/types";
import { StatusBadge } from "./StatusBadge";
import { ParcelSatellitePreview } from "./ParcelSatellitePreview";
import { shortenAddress } from "@/lib/wallet";
import { formatULPIN } from "@/lib/utils";
import { useLanguage } from "@/lib/i18n";
import { MapPin, Ruler, User, Lock, ShieldAlert, Gavel, Users } from "lucide-react";

function statusForParcel(status: ParcelStatus): "verified" | "pending" {
  return status === "InTransfer" ? "pending" : "verified";
}

export function ParcelCard({ parcel, className }: { parcel: Parcel; className?: string }) {
  const { t } = useLanguage();

  return (
    <div
      className={cn(
        "gov-card rounded-xl border border-slate-200 shadow-sm overflow-hidden group transition-all duration-300 hover:shadow-xl hover:-translate-y-0.5",
        className
      )}
    >
      <div className="p-2 pb-0 bg-slate-50">
        <div className="rounded-lg overflow-hidden border border-slate-200/80 shadow-inner">
          <ParcelSatellitePreview
            geo={parcel.geo}
            surveyNumber={parcel.surveyNumber}
            area={parcel.area}
            status={parcel.status}
            lienActive={Boolean(parcel.lien?.active)}
            freezeActive={Boolean(parcel.ownerFreeze?.active)}
            courtStayActive={Boolean(parcel.courtStay?.active)}
          />
        </div>
      </div>

      <div className="p-5">
        <div className="flex justify-between items-start mb-3">
          <div>
            <p className="font-mono text-sm font-bold text-gov-blue">
              {t.parcelWord} #{parcel.id}
            </p>
            <p className="text-xs mt-0.5 text-gov-muted font-mono">
              {parcel.ulpin ? formatULPIN(parcel.ulpin) : `${t.surveyNoWord} ${parcel.surveyNumber}`}
            </p>
          </div>
          <StatusBadge status={statusForParcel(parcel.status)} />
        </div>

        <div className="space-y-2 mb-4">
          <div className="flex items-center gap-2 text-sm text-gov-text">
            <MapPin className="w-4 h-4 text-gov-blue shrink-0" />
            <span>{parcel.district}</span>
          </div>
          <div className="flex items-center gap-2 text-sm text-gov-text">
            <Ruler className="w-4 h-4 text-gov-blue shrink-0" />
            <span>{parcel.area.toLocaleString()} sq.ft</span>
          </div>
          <div className="flex items-center gap-2 text-sm text-gov-text">
            <User className="w-4 h-4 text-gov-blue shrink-0" />
            <span>{shortenAddress(parcel.owner)}</span>
          </div>
          {parcel.lien?.active && (
            <div className="flex items-center gap-1.5 text-xs text-orange-700 font-semibold bg-orange-50 border border-orange-200 rounded px-2 py-1">
              <Lock className="w-3.5 h-3.5 shrink-0" />
              <span>
                {t.linkBankLien}: {parcel.lien.bank} ({parcel.lien.amount})
              </span>
            </div>
          )}
          {parcel.ownerFreeze?.active && (
            <div className="flex items-center gap-1.5 text-xs text-blue-700 font-semibold bg-blue-50 border border-blue-200 rounded px-2 py-1">
              <ShieldAlert className="w-3.5 h-3.5 shrink-0" />
              <span>Owner LandFreeze Active</span>
            </div>
          )}
          {parcel.courtStay?.active && (
            <div className="flex items-center gap-1.5 text-xs text-red-700 font-semibold bg-red-50 border border-red-200 rounded px-2 py-1">
              <Gavel className="w-3.5 h-3.5 shrink-0" />
              <span>Court Stay: {parcel.courtStay.caseNumber}</span>
            </div>
          )}
          {parcel.heirs && parcel.heirs.length > 1 && (
            <div className="flex items-center gap-1.5 text-xs text-slate-700 font-medium bg-slate-100 rounded px-2 py-1">
              <Users className="w-3.5 h-3.5 shrink-0 text-gov-blue" />
              <span>
                Co-Heir Shield: {parcel.heirs.filter((h) => h.signed).length}/{parcel.heirs.length}{" "}
                Signed
              </span>
            </div>
          )}
        </div>

        <div className="flex gap-2 flex-wrap pt-3 border-t border-gov-border items-center">
          <StatusBadge status="onchain" />
          <Link
            href={`/verify/${parcel.id}`}
            className="text-xs font-semibold text-gov-blue hover:underline ml-auto"
          >
            {t.verifySatelliteLink}
          </Link>
        </div>
      </div>
    </div>
  );
}
