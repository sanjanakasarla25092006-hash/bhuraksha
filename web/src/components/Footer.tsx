"use client";

import Link from "next/link";
import { ExternalLink } from "lucide-react";
import { useLanguage } from "@/lib/i18n";

export function Footer() {
  const { t } = useLanguage();

  return (
    <footer className="bg-gov-navy text-white mt-auto">
      <div className="tricolor-stripe" aria-hidden="true">
        <span />
        <span />
        <span />
      </div>

      <div className="max-w-7xl mx-auto px-4 md:px-8 py-10">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-8">
          <div>
            <p className="text-gov-saffron text-xs font-semibold uppercase tracking-wide mb-3">
              {t.footerCitizenTitle}
            </p>
            {[
              { label: t.verifyBtn, href: "/verify" },
              { label: t.linkMyParcels, href: "/portal/parcels" },
              { label: "Digital Passbook", href: "/passbook" },
              { label: t.transferPageTitle, href: "/portal/transfer" },
              { label: "Sale Agreement", href: "/portal/agreement" },
              { label: t.approvalsPageTitle, href: "/portal/approvals" },
              { label: "Payment Dashboard", href: "/payments" },
              { label: "Grievance Portal", href: "/portal/grievance" },
              { label: "Digital Inheritance", href: "/portal/inheritance" },
            ].map((l) => (
              <Link
                key={l.href}
                href={l.href}
                className="block text-white/70 hover:text-white py-1 text-sm transition-colors"
              >
                {l.label}
              </Link>
            ))}
          </div>

          <div>
            <p className="text-gov-saffron text-xs font-semibold uppercase tracking-wide mb-3">
              {t.footerRegTitle}
            </p>
            {[
              { label: t.linkWarRoom, href: "/dashboard" },
              { label: t.linkRegisterParcel, href: "/dashboard/register" },
              { label: t.linkTransferQueue, href: "/dashboard/transfers" },
              { label: t.linkBankLien, href: "/bank" },
              { label: t.linkAdmin, href: "/admin" },
            ].map((l) => (
              <Link
                key={l.href}
                href={l.href}
                className="block text-white/70 hover:text-white py-1 text-sm transition-colors"
              >
                {l.label}
              </Link>
            ))}
          </div>

          <div>
            <p className="text-gov-saffron text-xs font-semibold uppercase tracking-wide mb-3">
              {t.footerLinksTitle}
            </p>
            {[
              { label: "Digital India", href: "https://www.digitalindia.gov.in" },
              { label: "DILRMP", href: "https://dilrmp.gov.in" },
              { label: "India.gov.in", href: "https://www.india.gov.in" },
            ].map((l) => (
              <a
                key={l.label}
                href={l.href}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center gap-1 text-white/70 hover:text-white py-1 text-sm transition-colors"
              >
                {l.label}
                <ExternalLink className="w-3 h-3" />
              </a>
            ))}
          </div>

          <div>
            <p className="text-gov-saffron text-xs font-semibold uppercase tracking-wide mb-3">
              {t.footerContactTitle}
            </p>
            <p className="text-white/70 text-sm">support@bhuraksha.gov.in</p>
            <p className="text-white/70 text-sm mt-2">Helpline: 1800-XXX-XXXX</p>
            <p className="text-white/50 text-xs mt-4 leading-relaxed">
              {t.footerDesc}
            </p>
          </div>
        </div>

        <div className="mt-10 pt-6 border-t border-white/10 flex flex-col md:flex-row justify-between gap-4 text-xs text-white/50">
          <p>{t.footerCopy}</p>
          <div className="flex gap-4">
            <span>{t.footerPrivacy}</span>
            <span>{t.footerTerms}</span>
            <span>{t.footerAccessibility}</span>
          </div>
        </div>

        <p className="mt-4 text-[10px] text-white/40 leading-relaxed">
          {t.footerDisclaimer}
        </p>
      </div>
    </footer>
  );
}
