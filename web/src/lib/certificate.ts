import QRCode from "qrcode";
import { getHistory } from "./chain";
import { DEMO_PARCELS } from "./data";
import { prisma } from "./db";
import { buildHeirsForParcel, getParcelSecurityState, getPassbookForParcel, getSaleAgreements, mergeParcelWithMeta } from "./seed";
import { formatULPIN } from "./utils";

function esc(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function getTileCoords(geo: string, zoom = 17) {
  const parts = geo.split(",").map((s) => Number(s.trim()));
  const lat = Number.isFinite(parts[0]) && parts[0] !== 0 ? parts[0] : 17.75;
  const lng = Number.isFinite(parts[1]) && parts[1] !== 0 ? parts[1] : 78.05;
  const n = 2 ** zoom;
  const x = Math.floor(((lng + 180) / 360) * n);
  const latRad = (lat * Math.PI) / 180;
  const y = Math.floor(
    ((1 - Math.log(Math.tan(latRad) + 1 / Math.cos(latRad)) / Math.PI) / 2) * n
  );
  return { lat, lng, x, y, zoom };
}

export async function generateCertificateHtml(
  parcelId: number,
  origin: string
): Promise<string | null> {
  const parcel = await mergeParcelWithMeta(parcelId);
  if (!parcel) return null;

  const [history, sec, users, latestCompleted, latestAny, agreements, passbook] = await Promise.all([
    getHistory(parcelId),
    getParcelSecurityState(),
    prisma.user.findMany(),
    prisma.transferMeta.findFirst({
      where: { parcelId, status: "Completed" },
      orderBy: { createdAt: "desc" },
    }),
    prisma.transferMeta.findFirst({
      where: { parcelId },
      orderBy: { createdAt: "desc" },
    }),
    getSaleAgreements(parcelId),
    getPassbookForParcel(parcelId),
  ]);
  const latestAgreement = agreements[0];

  const transfer = latestCompleted ?? latestAny;
  const userMap = new Map(users.map((u) => [u.wallet.toLowerCase(), u.name]));
  const ownerName = userMap.get(parcel.owner.toLowerCase()) || "Verified Title Holder";

  const sellerWallet = transfer?.seller || null;
  const buyerWallet = transfer?.buyer || parcel.owner;
  const sellerName = sellerWallet
    ? userMap.get(sellerWallet.toLowerCase()) || "Previous Registered Owner"
    : "Original Allottee / Revenue Department";
  const buyerName = userMap.get(buyerWallet.toLowerCase()) || ownerName;

  const sqFt = Number(parcel.area || 0);
  const sqYards = Math.round(sqFt / 9);
  const sqMeters = Math.round(sqFt * 0.092903);
  const acres = (sqFt / 43560).toFixed(3);
  const sideFt = sqFt > 0 ? Math.round(Math.sqrt(sqFt)) : 0;
  const perimeterFt = sideFt * 4;

  const demoInfo = parcel.ulpin ? DEMO_PARCELS[parcel.ulpin.toUpperCase()] : undefined;
  const isAgricultural =
    demoInfo?.landType === "Agricultural" || (!demoInfo && sqFt >= 2500);
  const landUseLabel = demoInfo?.landType || (isAgricultural ? "Agricultural" : "Residential");
  const farmingStatus = isAgricultural
    ? "YES — Currently Under Active Farming / Agricultural Cultivation"
    : "NO — Non-Agricultural / Urban Residential Plot (Not Under Farming)";

  const lien = sec.lienMap.get(parcelId);
  const freeze = sec.freezeMap.get(parcelId);
  const courtStay = sec.courtStayMap.get(parcelId);
  const escrow = sec.escrowMap.get(parcelId);
  const heirs = buildHeirsForParcel(parcelId, sec.heirSignedMap);
  const signedHeirsCount = heirs.filter((h) => h.signed).length;
  const proofs =
    (transfer ? sec.transferProofMap.get(transfer.id) : undefined) ??
    sec.parcelProofMap.get(parcelId);
  const safeSigImg = (url?: string) =>
    url && (url.startsWith("data:image/png;base64,") || url.startsWith("data:image/svg+xml;"))
      ? url
      : "";
  const heirStatus =
    heirs.length > 1
      ? `${signedHeirsCount}/${heirs.length} Co-Heirs Signed (${heirs
          .map((h) => `${h.name}: ${h.signed ? `✓ ${h.method || "SIGN"}` : "Pending"}`)
          .join(", ")})`
      : "Sole Ownership (1/1 Verified)";

  const lienStatus = lien?.active
    ? `ENCUMBERED — Active Bank LienLock (${lien.bank} · ${lien.amount})`
    : "CLEAR TITLE — No Active Bank Mortgage or Lien";
  const freezeStatus = freeze?.active
    ? `OWNER FROZEN — Panic Lock Active (${freeze.phone})`
    : "UNLOCKED — Owner Panic Freeze Not Active";
  const courtStatus = courtStay?.active
    ? `STAY ORDER ACTIVE — ${courtStay.courtName} (${courtStay.caseNumber})`
    : "NONE — No Active Court Stay or Litigation Order";

  const verifyUrl = `${origin}/verify/${parcelId}`;
  const qrDataUrl = await QRCode.toDataURL(verifyUrl, { width: 160, margin: 1 });

  const verificationHash =
    latestCompleted?.verificationHash ||
    transfer?.newDocumentHash ||
    parcel.documentHash ||
    "N/A";
  const txHash = history.length > 0 ? history[history.length - 1].txHash : "N/A";

  const { lat, lng, x, y, zoom } = getTileCoords(parcel.geo, 17);
  const satTileUrl = `https://mt1.google.com/vt/lyrs=y&hl=en&x=${x}&y=${y}&z=${zoom}`;

  const historyRows =
    history.length > 0
      ? history
          .map(
            (ev) => `
        <tr>
          <td><strong>${esc(ev.type)}</strong></td>
          <td>${ev.from ? esc(ev.from) : "—"}</td>
          <td>${esc(ev.to)}</td>
          <td>${ev.at ? new Date(ev.at * 1000).toLocaleDateString("en-IN") : "Recorded"}</td>
          <td style="font-family:monospace;font-size:11px;">${esc(ev.txHash.slice(0, 18))}…</td>
        </tr>`
          )
          .join("")
      : `<tr><td colspan="5" style="text-align:center;color:#64748b;">Initial registration recorded on ledger.</td></tr>`;

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>BhuRaksha Land Title & Sale Certificate - Parcel #${parcelId}</title>
  <style>
    * { box-sizing: border-box; }
    body { font-family: 'Segoe UI', Arial, sans-serif; background: #eef2f7; margin: 0; padding: 24px; color: #0f172a; }
    .toolbar { max-width: 860px; margin: 0 auto 14px; display: flex; justify-content: space-between; align-items: center; gap: 12px; background: #1e3a8a; color: #fff; padding: 12px 18px; border-radius: 8px; }
    .toolbar button { background: #f59e0b; color: #0f172a; border: none; padding: 9px 16px; font-weight: 700; border-radius: 6px; cursor: pointer; font-size: 13px; }
    .toolbar button:hover { background: #fbbf24; }
    .certificate { background: #fff; max-width: 860px; margin: 0 auto; border: 3px solid #1e3a8a; outline: 2px solid #d97706; outline-offset: -8px; border-radius: 8px; overflow: hidden; box-shadow: 0 8px 24px rgba(15,23,42,0.12); }
    .estamp-strip { display: flex; justify-content: space-between; align-items: center; gap: 12px; flex-wrap: wrap; background: linear-gradient(90deg, #eff6ff, #fffbeb); border: 1px solid #bfdbfe; border-radius: 6px; padding: 10px 14px; margin-bottom: 16px; font-size: 11px; font-family: monospace; color: #1e3a8a; }
    .tricolor { display: flex; height: 7px; }
    .tricolor div:nth-child(1) { flex: 1; background: #f59e0b; }
    .tricolor div:nth-child(2) { flex: 1; background: #ffffff; }
    .tricolor div:nth-child(3) { flex: 1; background: #16a34a; }
    .inner { padding: 30px 36px; }
    .header { display: flex; justify-content: space-between; align-items: center; border-bottom: 2px solid #1e3a8a; padding-bottom: 16px; margin-bottom: 20px; gap: 16px; }
    .header h1 { margin: 0; font-size: 24px; color: #1e3a8a; }
    .header p { margin: 4px 0 0; color: #475569; font-size: 13px; }
    .badge-verified { display: inline-block; background: #dcfce7; color: #15803d; border: 1px solid #86efac; padding: 5px 12px; border-radius: 999px; font-weight: 700; font-size: 12px; }
    .section-title { font-size: 12px; font-weight: 800; letter-spacing: 0.06em; text-transform: uppercase; color: #1e3a8a; background: #eff6ff; border-left: 4px solid #1e3a8a; padding: 6px 10px; margin: 20px 0 10px; }
    .grid-2 { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; }
    .box { border: 1px solid #cbd5e1; border-radius: 6px; padding: 12px 14px; background: #f8fafc; }
    .box .lbl { font-size: 11px; text-transform: uppercase; color: #64748b; font-weight: 700; margin-bottom: 4px; }
    .box .val { font-size: 14px; font-weight: 600; color: #0f172a; word-break: break-all; }
    .box .sub { font-size: 11px; font-family: monospace; color: #475569; margin-top: 3px; word-break: break-all; }
    table.details { width: 100%; border-collapse: collapse; font-size: 13px; }
    table.details td { padding: 8px 10px; border-bottom: 1px solid #e2e8f0; vertical-align: top; }
    table.details td.k { width: 34%; font-weight: 700; color: #334155; }
    table.history { width: 100%; border-collapse: collapse; font-size: 12px; margin-top: 6px; }
    table.history th { text-align: left; background: #f1f5f9; color: #334155; padding: 7px 8px; border-bottom: 1px solid #cbd5e1; }
    table.history td { padding: 7px 8px; border-bottom: 1px solid #e2e8f0; word-break: break-all; }
    .bottom-grid { display: grid; grid-template-columns: 1fr 220px; gap: 18px; margin-top: 20px; align-items: start; }
    .qr-card { border: 1px solid #cbd5e1; border-radius: 8px; padding: 12px; text-align: center; background: #fff; }
    .qr-card img { width: 150px; height: 150px; display: block; margin: 0 auto 6px; }
    .sat-card { position: relative; border-radius: 6px; overflow: hidden; border: 1px solid #cbd5e1; height: 150px; background: #0f172a; }
    .sat-card img { width: 100%; height: 100%; object-fit: cover; }
    .sat-overlay { position: absolute; inset: 0; display: flex; align-items: center; justify-content: center; pointer-events: none; }
    .sat-box { width: 64px; height: 64px; border: 2px solid #22c55e; background: rgba(34,197,94,0.22); box-shadow: 0 0 0 2px rgba(255,255,255,0.85); }
    .sat-cap { position: absolute; bottom: 0; left: 0; right: 0; background: rgba(15,23,42,0.8); color: #fff; font-size: 10px; font-family: monospace; padding: 4px 8px; display: flex; justify-content: space-between; }
    .hash-box { background: #f8fafc; padding: 10px 12px; border-radius: 6px; border: 1px solid #cbd5e1; margin-top: 10px; }
    .hash-box .lbl { font-size: 10px; font-weight: 700; color: #64748b; }
    .hash-box .val { font-family: monospace; font-size: 11px; color: #1e293b; word-break: break-all; margin-top: 2px; }
    @media print {
      body { background: #fff; padding: 0; }
      .toolbar { display: none !important; }
      .certificate { box-shadow: none; border: 2px solid #1e3a8a; }
    }
  </style>
</head>
<body>
  <div class="toolbar">
    <span style="font-size:13px;"><strong>BhuRaksha Buyer Title Certificate</strong> — Click Print / Save as PDF and select "Save as PDF".</span>
    <button onclick="window.print()">Print / Save as PDF</button>
  </div>

  <div class="certificate">
    <div class="tricolor"><div></div><div></div><div></div></div>
    <div class="inner">
      <div class="header">
        <div>
          <div style="font-size:10px;font-weight:800;letter-spacing:0.12em;color:#b45309;margin-bottom:3px;">INDIA NON-JUDICIAL • DEPARTMENT OF REGISTRATION &amp; STAMPS</div>
          <h1>BhuRaksha — Certified Land Title &amp; Sale Deed</h1>
          <p>Government of India • Tamper-Evident Blockchain Land Registry</p>
        </div>
        <div style="display:flex;align-items:center;gap:12px;">
          <svg width="64" height="64" viewBox="0 0 80 80" aria-label="Official Sub-Registrar Seal">
            <circle cx="40" cy="40" r="36" fill="none" stroke="#1e3a8a" stroke-width="2.2" />
            <circle cx="40" cy="40" r="27" fill="none" stroke="#1e3a8a" stroke-width="1" stroke-dasharray="3 2" />
            <text x="40" y="31" text-anchor="middle" font-size="7.5" font-weight="bold" fill="#1e3a8a">SUB-REGISTRAR</text>
            <text x="40" y="43" text-anchor="middle" font-size="8.5" font-weight="bold" fill="#15803d">VERIFIED</text>
            <text x="40" y="54" text-anchor="middle" font-size="6.8" font-weight="bold" fill="#1e3a8a">BHURAKSHA</text>
          </svg>
          <span class="badge-verified">✓ ON-CHAIN VERIFIED</span>
        </div>
      </div>

      <div class="estamp-strip">
        <span><strong>e-STAMP CERT:</strong> IN-TS9482710${parcelId}814W</span>
        <span><strong>GRN CHALLAN:</strong> BRK-2026-00${parcelId}49</span>
        <span><strong>ACT:</strong> Registration Act 1908 &amp; IT Act Sec 65B</span>
      </div>

      <div class="section-title">1. Purchase &amp; Ownership Parties (Seller → Buyer)</div>
      <div class="grid-2">
        <div class="box">
          <div class="lbl">Purchased From (Seller / Previous Owner)</div>
          <div class="val">${esc(sellerName)}</div>
          <div class="sub">${sellerWallet ? esc(sellerWallet) : "Initial Registered Deed"}</div>
        </div>
        <div class="box" style="background:#f0fdf4;border-color:#86efac;">
          <div class="lbl">Purchased By (Current Registered Buyer / Owner)</div>
          <div class="val">${esc(buyerName)}</div>
          <div class="sub">${esc(parcel.owner)}</div>
        </div>
      </div>

      <div class="section-title">2. Land Measurements, Farming Status &amp; Property Details</div>
      <table class="details">
        <tr><td class="k">Parcel ID / ULPIN</td><td><strong>#${parcelId}</strong> &nbsp;|&nbsp; ULPIN: <code>${esc(parcel.ulpin ? formatULPIN(parcel.ulpin) : "Pending")}</code></td></tr>
        ${
          passbook
            ? `<tr><td class="k">Khata &amp; Revenue Mutation</td><td>Khata No. <strong>${esc(passbook.khataNumber)}</strong> &nbsp;|&nbsp; Passbook: <strong>${esc(passbook.passbookNumber)}</strong> &nbsp;|&nbsp; Order: <code>${esc(passbook.mutationOrderNo)}</code> (${esc(passbook.mutationStatus)})</td></tr>`
            : ""
        }
        <tr><td class="k">Survey Number &amp; District</td><td>Survey No. <strong>${esc(parcel.surveyNumber)}</strong> · ${esc(parcel.district)} (${lat.toFixed(4)}°N, ${lng.toFixed(4)}°E)</td></tr>
        <tr><td class="k">Schedule Boundaries (Chaturseema)</td><td><strong>North:</strong> 30 ft Panchayat Road &nbsp;|&nbsp; <strong>South:</strong> Adjacent Patta Survey &nbsp;|&nbsp; <strong>East:</strong> Feeder Canal &nbsp;|&nbsp; <strong>West:</strong> Survey Border Line</td></tr>
        <tr><td class="k">Exact Land Purchased (Feet &amp; Units)</td><td><strong>${sqFt.toLocaleString()} sq.ft</strong> &nbsp;(~${sideFt} ft × ${sideFt} ft, Perimeter ~${perimeterFt} ft) &nbsp;|&nbsp; ${sqYards.toLocaleString()} sq.yards &nbsp;|&nbsp; ${sqMeters.toLocaleString()} sq.m &nbsp;|&nbsp; ${acres} acres</td></tr>
        <tr><td class="k">Land Classification</td><td><strong>${esc(landUseLabel)}</strong></td></tr>
        <tr><td class="k">Current Farming / Cultivation Status</td><td><strong>${esc(farmingStatus)}</strong></td></tr>
        <tr><td class="k">Bank Mortgage / Lien Status</td><td><strong style="color:${lien?.active ? "#c2410c" : "#15803d"};">${esc(lienStatus)}</strong></td></tr>
        <tr><td class="k">Owner LandFreeze &amp; Court Stay</td><td><strong style="color:${freeze?.active || courtStay?.active ? "#b91c1c" : "#15803d"};">${esc(freezeStatus)}</strong><br/><span style="font-size:12px;color:#334155;">Court Litigation: ${esc(courtStatus)}</span></td></tr>
        <tr><td class="k">Family Co-Heir Consent (VanshPariksha)</td><td><strong>${esc(heirStatus)}</strong></td></tr>
        ${
          escrow
            ? `<tr><td class="k">Smart Escrow &amp; Valuation</td><td>Declared Price: <strong>₹${escrow.declaredPrice.toLocaleString("en-IN")}</strong> (Govt Circle Rate Est.: ₹${escrow.circleRateTotal.toLocaleString("en-IN")}) · Stamp Duty: ₹${escrow.stampDuty.toLocaleString("en-IN")} · Reg. Fee: ₹${escrow.registrationFee.toLocaleString("en-IN")} · <strong>${escrow.active ? "LOCKED IN SMART ESCROW" : "SETTLED"}</strong></td></tr>`
            : ""
        }
        ${
          latestAgreement
            ? `<tr><td class="k">Sale Agreement &amp; Milestones</td><td><strong>${esc(latestAgreement.agreementId)}</strong> (${esc(latestAgreement.status)}) · Paid ₹${latestAgreement.paidTotal.toLocaleString("en-IN")} / ₹${latestAgreement.totalPrice.toLocaleString("en-IN")} · Outstanding: ₹${latestAgreement.outstandingBalance.toLocaleString("en-IN")}</td></tr>`
            : ""
        }
        <tr><td class="k">Registry Status</td><td>${esc(parcel.status)} · Transfer Record: ${transfer ? `#${transfer.id} (${esc(transfer.status)})` : "Original Registration"}</td></tr>
      </table>

      <div class="section-title">3. Satellite Location, Cryptographic Proofs &amp; QR Scanner</div>
      <div class="bottom-grid">
        <div>
          <div class="sat-card">
            <img src="${satTileUrl}" referrerpolicy="no-referrer" alt="Satellite View of Parcel ${parcelId}" />
            <div class="sat-overlay"><div class="sat-box"></div></div>
            <div class="sat-cap">
              <span>GIS SATELLITE · Survey ${esc(parcel.surveyNumber)}</span>
              <span>${lat.toFixed(4)}°N, ${lng.toFixed(4)}°E</span>
            </div>
          </div>

          <div class="hash-box">
            <div class="lbl">DOCUMENT SHA-256 HASH (ANCHORED ON-CHAIN)</div>
            <div class="val">${esc(parcel.documentHash)}</div>
          </div>
          <div class="hash-box">
            <div class="lbl">CERTIFICATE VERIFICATION HASH (SHA-256)</div>
            <div class="val">${esc(verificationHash)}</div>
          </div>
          <div class="hash-box">
            <div class="lbl">LATEST BLOCKCHAIN TRANSACTION HASH</div>
            <div class="val">${esc(txHash)}</div>
          </div>
        </div>

        <div class="qr-card">
          <div style="font-size:12px;font-weight:700;color:#1e3a8a;margin-bottom:6px;">SCAN TO VERIFY LIVE</div>
          <img src="${qrDataUrl}" alt="QR Scanner Code" />
          <div style="font-size:10px;color:#475569;word-break:break-all;">${esc(verifyUrl)}</div>
          <div style="margin-top:8px;font-size:10px;color:#15803d;font-weight:700;">Supplementary Digital Record • Official Rules Apply</div>
        </div>
      </div>

      <div class="section-title">4. Digital Signatures &amp; Biometric Attestation (Before &amp; After Sale)</div>
      <div class="grid-2" style="margin-bottom:14px;">
        <div class="box">
          <div class="lbl">Seller Verification (Before Sale)</div>
          ${
            proofs?.seller
              ? `${
                  safeSigImg(proofs.seller.signatureDataUrl)
                    ? `<img src="${safeSigImg(proofs.seller.signatureDataUrl)}" alt="Seller Signature" style="max-height:64px;max-width:100%;background:#fff;border:1px solid #cbd5e1;border-radius:4px;padding:4px;margin:4px 0;" />`
                    : ""
                }
                <div class="val" style="font-size:12px;">${esc(proofs.seller.label)}</div>
                <div class="sub">${esc(proofs.seller.signerName || sellerName)} · ${esc(proofs.seller.proofHash.slice(0, 22))}…</div>`
              : `<div class="val" style="font-size:12px;color:#475569;">Wallet Cryptographic Key Signed</div><div class="sub">${sellerWallet ? esc(sellerWallet) : "Initial Deed Holder"}</div>`
          }
        </div>
        <div class="box" style="background:#f0fdf4;border-color:#86efac;">
          <div class="lbl">Buyer Verification (Purchase Sign-Off)</div>
          ${
            proofs?.buyer
              ? `${
                  safeSigImg(proofs.buyer.signatureDataUrl)
                    ? `<img src="${safeSigImg(proofs.buyer.signatureDataUrl)}" alt="Buyer Signature" style="max-height:64px;max-width:100%;background:#fff;border:1px solid #cbd5e1;border-radius:4px;padding:4px;margin:4px 0;" />`
                    : ""
                }
                <div class="val" style="font-size:12px;">${esc(proofs.buyer.label)}</div>
                <div class="sub">${esc(proofs.buyer.signerName || buyerName)} · ${esc(proofs.buyer.proofHash.slice(0, 22))}…</div>`
              : `<div class="val" style="font-size:12px;color:#475569;">Wallet Cryptographic Acceptance</div><div class="sub">${esc(buyerWallet)}</div>`
          }
        </div>
      </div>

      <div class="section-title">5. Immutable Ownership &amp; Transfer History</div>
      <table class="history">
        <thead>
          <tr><th>Event</th><th>From</th><th>To</th><th>Date</th><th>Tx Hash</th></tr>
        </thead>
        <tbody>${historyRows}</tbody>
      </table>
    </div>
  </div>
</body>
</html>`;
}
