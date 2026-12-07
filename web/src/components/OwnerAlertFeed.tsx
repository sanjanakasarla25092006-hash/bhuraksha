"use client";

import { MessageSquareWarning, BellRing } from "lucide-react";
import type { OwnerAlert } from "@/lib/types";

export function OwnerAlertFeed({ alerts }: { alerts: OwnerAlert[] }) {
  return (
    <div className="gov-card p-5 border border-slate-200">
      <div className="flex items-center justify-between gap-2 mb-3">
        <div className="flex items-center gap-2">
          <BellRing className="w-5 h-5 text-gov-blue" />
          <div>
            <h3 className="font-bold text-gov-navy text-sm">
              Live Owner SMS / WhatsApp Watchdog Alerts
            </h3>
            <p className="text-xs text-gov-muted">
              Real-time notifications dispatched to owner mobile whenever a deed, transfer, or lock event occurs
            </p>
          </div>
        </div>
        <span className="text-[11px] font-mono px-2 py-0.5 rounded bg-green-100 text-gov-green font-semibold">
          {alerts.length} Dispatched
        </span>
      </div>

      {alerts.length === 0 ? (
        <p className="text-xs text-gov-muted py-3">
          No owner alerts recorded yet. Toggle LandFreeze or test a transfer to see instant alerts.
        </p>
      ) : (
        <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
          {alerts.map((a) => (
            <div
              key={a.id}
              className={`p-3 rounded-md border text-xs flex items-start gap-2.5 ${
                a.severity === "ALERT"
                  ? "bg-red-50 border-red-200 text-red-900"
                  : "bg-slate-50 border-slate-200 text-gov-navy"
              }`}
            >
              <MessageSquareWarning
                className={`w-4 h-4 shrink-0 mt-0.5 ${
                  a.severity === "ALERT" ? "text-red-600" : "text-gov-green"
                }`}
              />
              <div className="flex-1 min-w-0">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <span className="font-mono font-bold text-[11px]">
                    [{a.channel}] → {a.phone} · Parcel #{a.parcelId}
                  </span>
                  <span className="text-[10px] opacity-70">
                    {new Date(a.createdAt).toLocaleTimeString("en-IN")}
                  </span>
                </div>
                <p className="mt-0.5">{a.message}</p>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
