import QRCode from "qrcode";
import { getPassbookForParcel } from "./seed";
import { formatULPIN } from "./utils";

function esc(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

export async function generatePassbookHtml(
  parcelId: number,
  origin: string
): Promise<string | null> {
  const pb = await getPassbookForParcel(parcelId);
  if (!pb) return null;

  const verifyUrl = `${origin}/verify/${parcelId}`;
  const qrDataUrl = await QRCode.toDataURL(verifyUrl, { width: 156, margin: 1 });

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Digital Land Passbook - ${esc(pb.passbookNumber)}</title>
  <style>
    * { box-sizing: border-box; }
    body { font-family: 'Segoe UI', Arial, sans-serif; background: #eef2f7; margin: 0; padding: 24px; color: #0f172a; }
    .toolbar { max-width: 820px; margin: 0 auto 14px; display: flex; justify-content: space-between; align-items: center; gap: 12px; background: #1e3a8a; color: #fff; padding: 12px 18px; border-radius: 8px; }
    .toolbar button { background: #f59e0b; color: #0f172a; border: none; padding: 9px 16px; font-weight: 700; border-radius: 6px; cursor: pointer; font-size: 13px; }
    .book { max-width: 820px; margin: 0 auto; background: #fff; border: 3px solid #15803d; outline: 2px solid #d97706; outline-offset: -8px; border-radius: 10px; overflow: hidden; box-shadow: 0 8px 24px rgba(15,23,42,0.12); }
    .top-bar { background: linear-gradient(90deg, #14532d, #166534); color: #fff; padding: 22px 30px; display: flex; justify-content: space-between; align-items: center; gap: 16px; }
    .top-bar h1 { margin: 0; font-size: 21px; }
    .top-bar p { margin: 4px 0 0; font-size: 12px; opacity: 0.88; }
    .pill { background: #dcfce7; color: #166534; padding: 5px 12px; border-radius: 999px; font-size: 11px; font-weight: 800; }
    .body { padding: 26px 32px; }
    .disclaimer { background: #fffbeb; border: 1px solid #fcd34d; color: #92400e; padding: 10px 14px; border-radius: 6px; font-size: 12px; margin-bottom: 18px; line-height: 1.45; }
    table.kv { width: 100%; border-collapse: collapse; font-size: 13px; }
    table.kv td { padding: 9px 10px; border-bottom: 1px solid #e2e8f0; vertical-align: top; }
    table.kv td.k { width: 35%; font-weight: 700; color: #334155; }
    .bottom { display: grid; grid-template-columns: 1fr 190px; gap: 18px; margin-top: 20px; align-items: center; }
    .ref-box { background: #f8fafc; border: 1px solid #cbd5e1; border-radius: 6px; padding: 10px 12px; margin-top: 8px; font-family: monospace; font-size: 11px; word-break: break-all; }
    .qr { border: 1px solid #cbd5e1; border-radius: 8px; padding: 10px; text-align: center; }
    .qr img { width: 145px; height: 145px; display: block; margin: 0 auto 6px; }
    @media print {
      body { background: #fff; padding: 0; }
      .toolbar { display: none !important; }
      .book { box-shadow: none; }
    }
  </style>
</head>
<body>
  <div class="toolbar">
    <span style="font-size:13px;"><strong>Digital Pattadar Passbook (${esc(pb.passbookNumber)})</strong></span>
    <button onclick="window.print()">Print / Save Passbook PDF</button>
  </div>

  <div class="book">
    <div class="top-bar">
      <div>
        <div style="font-size:10px;letter-spacing:0.1em;font-weight:700;color:#fde68a;">BHURAKSHA • REVENUE MUTATION PASSBOOK</div>
        <h1>Digital Pattadar Passbook &amp; Khata Ownership Record</h1>
        <p>${esc(pb.revenueAuthority)} · Synced ${esc(new Date(pb.syncedAt).toLocaleString("en-IN"))}</p>
      </div>
      <span class="pill">✓ ${esc(pb.mutationStatus.toUpperCase())}</span>
    </div>

    <div class="body">
      <div class="disclaimer"><strong>Legal Notice:</strong> ${esc(pb.legalDisclaimer)}</div>

      <table class="kv">
        <tr><td class="k">Passbook Number</td><td><strong>${esc(pb.passbookNumber)}</strong></td></tr>
        <tr><td class="k">Khata Number</td><td><strong>${esc(pb.khataNumber)}</strong></td></tr>
        <tr><td class="k">Revenue Mutation Order</td><td><code>${esc(pb.mutationOrderNo)}</code> (${esc(pb.mutationStatus)})</td></tr>
        <tr><td class="k">Updated Registered Owner</td><td><strong style="font-size:15px;color:#15803d;">${esc(pb.ownerName)}</strong><br/><span style="font-family:monospace;font-size:11px;color:#475569;">${esc(pb.ownerWallet)}</span>${pb.previousOwnerName ? `<br/><span style="font-size:11px;color:#64748b;">Previous Owner: ${esc(pb.previousOwnerName)}</span>` : ""}</td></tr>
        <tr><td class="k">Survey No. &amp; ULPIN</td><td>Survey No. <strong>${esc(pb.surveyNumber)}</strong> &nbsp;|&nbsp; ULPIN: <code>${esc(pb.ulpin ? formatULPIN(pb.ulpin) : "N/A")}</code></td></tr>
        <tr><td class="k">Village &amp; District</td><td>${esc(pb.village)} · ${esc(pb.district)}</td></tr>
        <tr><td class="k">Land Extent</td><td><strong>${pb.areaAcres} acres</strong> &nbsp;|&nbsp; ${pb.areaSqFt.toLocaleString()} sq.ft &nbsp;|&nbsp; ${pb.areaSqYards.toLocaleString()} sq.yards &nbsp;|&nbsp; ${pb.areaSqM.toLocaleString()} sq.m</td></tr>
        <tr><td class="k">Land Classification</td><td>${esc(pb.landClassification)}</td></tr>
      </table>

      <div class="bottom">
        <div>
          <div class="ref-box"><strong>BLOCKCHAIN TRANSACTION REFERENCE</strong><br/>${esc(pb.txHash)}</div>
          <div class="ref-box"><strong>DOCUMENT INTEGRITY SHA-256 HASH</strong><br/>${esc(pb.documentHash)}</div>
        </div>
        <div class="qr">
          <div style="font-size:11px;font-weight:700;color:#14532d;margin-bottom:4px;">QR VERIFICATION</div>
          <img src="${qrDataUrl}" alt="Passbook QR Verification" />
          <div style="font-size:9px;color:#475569;word-break:break-all;">${esc(verifyUrl)}</div>
        </div>
      </div>
    </div>
  </div>
</body>
</html>`;
}
