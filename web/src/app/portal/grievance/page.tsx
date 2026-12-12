"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  FileWarning,
  Search,
  CheckCircle2,
  Clock,
  AlertTriangle,
  MessageSquare,
} from "lucide-react";
import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";
import { PageHeader } from "@/components/PageHeader";
import { bhumiApi } from "@/lib/api-client";
import type {
  GrievanceCategory,
  GrievanceStatus,
  GrievanceTicket,
  Parcel,
} from "@/lib/types";

const STATUS_BADGE: Record<GrievanceStatus, string> = {
  Submitted: "bg-amber-100 text-amber-800 border-amber-200",
  UnderReview: "bg-blue-100 text-blue-800 border-blue-200",
  Resolved: "bg-green-100 text-gov-green border-green-200",
  Rejected: "bg-red-100 text-red-700 border-red-200",
};

export default function GrievancePortalPage() {
  const [parcels, setParcels] = useState<Parcel[]>([]);
  const [grievances, setGrievances] = useState<GrievanceTicket[]>([]);
  const [trackQuery, setTrackQuery] = useState("");
  const [tracked, setTracked] = useState<GrievanceTicket | null>(null);
  const [trackError, setTrackError] = useState("");

  const [parcelId, setParcelId] = useState(1);
  const [category, setCategory] = useState<GrievanceCategory>("FRAUDULENT_REGISTRATION");
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("+91 98480 22410");
  const [description, setDescription] = useState("");
  const [evidenceFile, setEvidenceFile] = useState<File | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [createdTicket, setCreatedTicket] = useState<GrievanceTicket | null>(null);

  const [replyText, setReplyText] = useState<Record<string, string>>({});
  const [replyStatus, setReplyStatus] = useState<Record<string, GrievanceStatus>>({});
  const [respondingId, setRespondingId] = useState<string | null>(null);

  const loadAll = () => {
    bhumiApi.getParcels().then(setParcels).catch(() => {});
    bhumiApi.getGrievances().then(setGrievances).catch(() => {});
  };

  useEffect(() => {
    loadAll();
  }, []);

  const handleTrack = async () => {
    const q = trackQuery.trim();
    if (!q) return;
    setTrackError("");
    setTracked(null);
    try {
      const hits = await bhumiApi.getGrievances({ complaintId: q });
      if (hits.length === 0) {
        setTrackError(`No grievance found for Complaint ID "${q}". Try GRV-2026-101.`);
      } else {
        setTracked(hits[0]);
      }
    } catch (e) {
      setTrackError(e instanceof Error ? e.message : "Lookup failed");
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !description.trim()) return;
    setSubmitting(true);
    setCreatedTicket(null);
    try {
      let evidenceUrl: string | undefined;
      let evidenceSha256: string | undefined;
      if (evidenceFile) {
        const up = await bhumiApi.uploadDocument(evidenceFile, parcelId);
        evidenceUrl = up.url;
        evidenceSha256 = up.sha256;
      }
      const created = await bhumiApi.submitGrievance({
        parcelId,
        category,
        complainantName: name,
        complainantPhone: phone,
        description,
        evidenceUrl,
        evidenceSha256,
      });
      setCreatedTicket(created);
      setDescription("");
      setEvidenceFile(null);
      loadAll();
    } catch (err) {
      alert(err instanceof Error ? err.message : "Submission failed");
    } finally {
      setSubmitting(false);
    }
  };

  const handleRegistrarRespond = async (cid: string) => {
    const text = (replyText[cid] || "").trim();
    if (!text) return;
    setRespondingId(cid);
    try {
      const updated = await bhumiApi.respondGrievance({
        complaintId: cid,
        status: replyStatus[cid] || "Resolved",
        registrarResponse: text,
      });
      if (tracked?.complaintId === cid) setTracked(updated);
      setReplyText((prev) => ({ ...prev, [cid]: "" }));
      loadAll();
    } catch (err) {
      alert(err instanceof Error ? err.message : "Response failed");
    } finally {
      setRespondingId(null);
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-surface-light">
      <Navbar />
      <PageHeader
        title="Land Grievance Portal"
        hindiTitle="भूमि शिकायत निवारण पोर्टल"
        subtitle="Report fraudulent registrations, ownership errors & boundary disputes with evidence upload, Complaint ID tracking & Registrar resolution"
        breadcrumbs={[{ label: "Citizen Portal", href: "/portal/parcels" }, { label: "Grievance Portal" }]}
      />

      <main id="main-content" className="flex-1 py-10 px-4 md:px-8">
        <div className="max-w-5xl mx-auto space-y-8">
          {/* Status Tracking Card */}
          <div className="gov-card-elevated p-6">
            <div className="flex items-center gap-2 mb-3">
              <Search className="w-5 h-5 text-gov-blue" />
              <h2 className="font-bold text-gov-navy">Track Complaint Status by ID</h2>
            </div>
            <div className="flex flex-wrap gap-3">
              <input
                type="text"
                value={trackQuery}
                onChange={(e) => setTrackQuery(e.target.value)}
                placeholder="Enter Complaint ID (e.g. GRV-2026-101)"
                className="gov-input flex-1 min-w-[220px] font-mono text-sm"
              />
              <button type="button" onClick={handleTrack} className="gov-btn-primary text-sm">
                Track Status
              </button>
              <button
                type="button"
                onClick={() => {
                  setTrackQuery("GRV-2026-101");
                }}
                className="text-xs px-3 py-2 rounded bg-gov-blue-light text-gov-blue font-mono font-semibold"
              >
                Sample: GRV-2026-101
              </button>
            </div>

            {trackError && <p className="text-xs text-red-600 mt-3">{trackError}</p>}

            {tracked && (
              <div className="mt-4 p-4 rounded-lg border border-slate-200 bg-slate-50 space-y-2 text-xs">
                <div className="flex items-center justify-between flex-wrap gap-2">
                  <span className="font-mono font-bold text-gov-blue text-sm">
                    {tracked.complaintId} · Parcel #{tracked.parcelId}
                  </span>
                  <span className={`px-2.5 py-0.5 rounded border font-bold ${STATUS_BADGE[tracked.status]}`}>
                    {tracked.status}
                  </span>
                </div>
                <p className="text-gov-navy">{tracked.description}</p>
                {tracked.registrarResponse && (
                  <p className="p-2.5 rounded bg-white border border-green-200 text-gov-green font-medium">
                    <strong>Registrar Response ({tracked.respondedBy || "SRO"}):</strong>{" "}
                    {tracked.registrarResponse}
                  </p>
                )}
              </div>
            )}
          </div>

          {/* Submit New Grievance */}
          <form onSubmit={handleSubmit} className="gov-card-elevated p-6 space-y-4">
            <div className="flex items-center gap-2">
              <FileWarning className="w-5 h-5 text-red-600" />
              <h2 className="font-bold text-gov-navy">File a New Land Grievance</h2>
            </div>

            <div className="grid md:grid-cols-2 gap-4">
              <div>
                <label className="metric-label">Affected Land Parcel</label>
                <select
                  className="gov-input mt-1 text-sm"
                  value={parcelId}
                  onChange={(e) => setParcelId(Number(e.target.value))}
                >
                  {(parcels.length > 0
                    ? parcels
                    : [{ id: 1, surveyNumber: "142/2A", district: "Medak" }]
                  ).map((p) => (
                    <option key={p.id} value={p.id}>
                      Parcel #{p.id} · Survey {p.surveyNumber} ({p.district})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="metric-label">Grievance Category</label>
                <select
                  className="gov-input mt-1 text-sm"
                  value={category}
                  onChange={(e) => setCategory(e.target.value as GrievanceCategory)}
                >
                  <option value="FRAUDULENT_REGISTRATION">Fraudulent Registration</option>
                  <option value="OWNERSHIP_ERROR">Incorrect Ownership Details</option>
                  <option value="BOUNDARY_DISPUTE">Boundary / Encroachment Dispute</option>
                </select>
              </div>
              <div>
                <label className="metric-label">Complainant Full Name</label>
                <input
                  required
                  className="gov-input mt-1 text-sm"
                  placeholder="e.g. Ramesh Goud"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                />
              </div>
              <div>
                <label className="metric-label">Mobile Number (SMS Updates)</label>
                <input
                  className="gov-input mt-1 text-sm font-mono"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                />
              </div>
            </div>

            <div>
              <label className="metric-label">Dispute / Error Details</label>
              <textarea
                required
                rows={3}
                className="gov-input mt-1 text-sm"
                placeholder="Describe the fraudulent deed, incorrect owner name, or boundary encroachment…"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
              />
            </div>

            <div>
              <label className="metric-label">Upload Evidence (Sale Deed / Survey Sketch / Photo)</label>
              <input
                type="file"
                accept="image/*,.pdf"
                className="gov-input mt-1 text-sm"
                onChange={(e) => setEvidenceFile(e.target.files?.[0] ?? null)}
              />
            </div>

            <button type="submit" disabled={submitting} className="gov-btn-primary text-sm disabled:opacity-40">
              {submitting ? "Submitting Grievance…" : "Submit Grievance & Generate Complaint ID"}
            </button>

            {createdTicket && (
              <div className="p-4 rounded-lg bg-green-50 border border-green-200 text-xs text-gov-green space-y-1">
                <p className="font-bold flex items-center gap-1.5 text-sm">
                  <CheckCircle2 className="w-4 h-4" /> Complaint Filed Successfully —{" "}
                  <span className="font-mono">{createdTicket.complaintId}</span>
                </p>
                {createdTicket.evidenceSha256 && (
                  <p className="font-mono break-all">
                    Evidence SHA-256: {createdTicket.evidenceSha256}
                  </p>
                )}
              </div>
            )}
          </form>

          {/* All Complaints & Registrar Response Queue */}
          <div className="space-y-4">
            <h2 className="gov-section-title">All Registered Grievances &amp; Registrar Response Desk</h2>
            {grievances.map((g) => (
              <div key={g.complaintId} className="gov-card p-5 space-y-3 border border-slate-200">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-mono font-bold text-gov-blue">{g.complaintId}</span>
                    <span className="text-xs px-2 py-0.5 rounded bg-slate-100 text-gov-navy font-semibold">
                      {g.category.replace(/_/g, " ")}
                    </span>
                    <Link
                      href={`/verify/${g.parcelId}`}
                      className="text-xs text-gov-blue hover:underline font-medium"
                    >
                      Parcel #{g.parcelId} →
                    </Link>
                  </div>
                  <span className={`text-xs px-2.5 py-0.5 rounded border font-bold ${STATUS_BADGE[g.status]}`}>
                    {g.status}
                  </span>
                </div>

                <p className="text-sm text-gov-navy">{g.description}</p>
                <p className="text-xs text-gov-muted">
                  Filed by <strong>{g.complainantName}</strong> ({g.complainantPhone}) ·{" "}
                  {new Date(g.createdAt).toLocaleString("en-IN")}
                </p>

                {g.evidenceSha256 && (
                  <p className="text-[11px] font-mono text-gov-muted bg-slate-50 p-2 rounded border border-slate-200 break-all">
                    Evidence Anchored SHA-256: {g.evidenceSha256}
                  </p>
                )}

                {g.registrarResponse && (
                  <div className="p-3 rounded bg-green-50 border border-green-200 text-xs text-gov-green">
                    <strong>Registrar Response ({g.respondedBy || "Registrar Rao"}):</strong>{" "}
                    {g.registrarResponse}
                  </div>
                )}

                <div className="pt-3 border-t border-slate-200 flex flex-wrap gap-2 items-center">
                  <MessageSquare className="w-4 h-4 text-gov-blue shrink-0" />
                  <input
                    type="text"
                    value={replyText[g.complaintId] || ""}
                    onChange={(e) =>
                      setReplyText((prev) => ({ ...prev, [g.complaintId]: e.target.value }))
                    }
                    placeholder="Registrar official response / resolution action…"
                    className="gov-input text-xs py-1.5 flex-1 min-w-[200px]"
                  />
                  <select
                    value={replyStatus[g.complaintId] || "Resolved"}
                    onChange={(e) =>
                      setReplyStatus((prev) => ({
                        ...prev,
                        [g.complaintId]: e.target.value as GrievanceStatus,
                      }))
                    }
                    className="gov-input text-xs py-1.5 w-36"
                  >
                    <option value="UnderReview">Under Review</option>
                    <option value="Resolved">Resolved</option>
                    <option value="Rejected">Rejected</option>
                  </select>
                  <button
                    type="button"
                    onClick={() => handleRegistrarRespond(g.complaintId)}
                    disabled={respondingId === g.complaintId || !(replyText[g.complaintId] || "").trim()}
                    className="gov-btn-primary text-xs py-1.5 px-3 disabled:opacity-40"
                  >
                    {respondingId === g.complaintId ? (
                      <Clock className="w-3.5 h-3.5 inline" />
                    ) : (
                      "Send Registrar Response"
                    )}
                  </button>
                </div>
              </div>
            ))}
            {grievances.length === 0 && (
              <div className="gov-card p-6 text-center text-sm text-gov-muted flex items-center justify-center gap-2">
                <AlertTriangle className="w-4 h-4" /> No grievances filed yet.
              </div>
            )}
          </div>
        </div>
      </main>
      <Footer />
    </div>
  );
}
