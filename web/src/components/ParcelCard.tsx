"use client";

import Link from "next/link";
import { cn } from "@/lib/utils";
import type { Parcel, ParcelStatus } from "@/lib/types";
import { StatusBadge } from "./StatusBadge";
import { ParcelSatellitePreview } from "./ParcelSatellitePreview";
import { shortenAddress } from "@/lib/wallet";
import { formatULPIN } from "@/lib/utils";
import { useLanguage } from "@/lib/i18n";
import { MapPin, Ruler, User, Lock } from "lucide-react";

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
