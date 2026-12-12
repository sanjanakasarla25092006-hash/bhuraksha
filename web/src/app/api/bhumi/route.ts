import { NextRequest } from "next/server";
import crypto from "crypto";
import { ok, fail } from "@/lib/api-utils";
import { prisma } from "@/lib/db";
import {
  buildHeirsForParcel,
  dispatchOwnerAlert,
  ensureSeeded,
  findParcelIdByUlpin,
  getGrievances,
  getInheritanceRequests,
  getOwnerAlerts,
  getParcelSecurityState,
  getPassbookForParcel,
  getSaleAgreements,
  mergeParcelWithMeta,
  recordRevenueMutationSync,
  resetDatabase,
} from "@/lib/seed";
import * as sim from "@/lib/simulator";
import { getHistory, getParcel, listTransfers } from "@/lib/chain";
import { buildAiReport, getFraudAlerts, scanParcel, scanTransfer } from "@/lib/fraud";
import { logAudit } from "@/lib/audit";
import { sha256 } from "@/lib/hash";
import { saveDocument } from "@/lib/storage";
import { generateCertificateHtml } from "@/lib/certificate";
import { generatePassbookHtml } from "@/lib/passbook";
import { extractDocForensics, type DocForensicSignals } from "@/lib/doc-forensics";
import { reconcilePayments } from "@/lib/payment-store";
import type { AiReport, Parcel, ParcelStatus, PaymentInstallment } from "@/lib/types";

async function listAllParcels(filters: { q?: string; owner?: string; district?: string }): Promise<Parcel[]> {
  const [metas, simParcels, sec] = await Promise.all([
    prisma.parcelMeta.findMany(),
    prisma.simParcel.findMany(),
    getParcelSecurityState(),
  ]);
  const metaMap = new Map(metas.map((m) => [m.id, m]));
  const simMap = new Map(simParcels.map((sp) => [sp.id, sp]));
  const allIds = Array.from(new Set([...metas.map((m) => m.id), ...simParcels.map((sp) => sp.id)]));

  const q = filters.q?.toLowerCase();
  const owner = filters.owner?.toLowerCase();
  const district = filters.district?.toLowerCase();

  const parcels: Parcel[] = [];
  for (const id of allIds) {
    const meta = metaMap.get(id);
    const chain = simMap.get(id);
    if (!chain && !meta) continue;
    const merged: Parcel = {
      id,
      surveyNumber: chain?.surveyNumber ?? meta?.surveyNumber ?? "",
      district: chain?.district ?? meta?.district ?? "",
      geo: chain?.geo ?? `${meta?.lat},${meta?.lng}`,
      area: chain?.area ?? meta?.area ?? 0,
      documentHash: chain?.documentHash ?? "0x0",
      registeredAt: chain?.registeredAt ?? 0,
      status: (chain?.status ?? "Active") as ParcelStatus,
      owner: chain?.ownerWallet ?? meta?.ownerWallet ?? "",
      ulpin: meta?.ulpin ?? undefined,
      lien: sec.lienMap.get(id),
      ownerFreeze: sec.freezeMap.get(id),
      courtStay: sec.courtStayMap.get(id),
      heirs: buildHeirsForParcel(id, sec.heirSignedMap),
      escrow: sec.escrowMap.get(id),
    };
    if (owner && merged.owner.toLowerCase() !== owner) continue;
    if (district && !merged.district.toLowerCase().includes(district)) continue;
    if (q) {
      const hay = `${merged.surveyNumber} ${merged.district} ${merged.ulpin ?? ""} ${merged.id}`.toLowerCase();
      if (!hay.includes(q)) continue;
    }
    parcels.push(merged);
  }
  return parcels;
}

export async function GET(req: NextRequest) {
  try {
    await ensureSeeded();
    const { searchParams } = new URL(req.url);
    const op = searchParams.get("op");

    switch (op) {
      case "parcels": {
        const parcels = await listAllParcels({
          q: searchParams.get("q") ?? undefined,
          owner: searchParams.get("owner") ?? undefined,
          district: searchParams.get("district") ?? undefined,
        });
        return ok(parcels);
      }
      case "parcel": {
        const rawId = searchParams.get("id") || "";
        let parcelId = parseInt(rawId, 10);
        if (isNaN(parcelId) || String(parcelId) !== rawId.trim()) {
          const byUlpin = await findParcelIdByUlpin(rawId);
          if (!byUlpin) return fail("Parcel not found", 404);
          parcelId = byUlpin;
        }
        const parcel = await mergeParcelWithMeta(parcelId);
        if (!parcel) return fail("Parcel not found", 404);
        const sec = await getParcelSecurityState();
        const parcelWithSecurity: Parcel = {
          ...parcel,
          ulpin: parcel.ulpin ?? undefined,
          status: parcel.status as ParcelStatus,
          lien: sec.lienMap.get(parcelId),
          ownerFreeze: sec.freezeMap.get(parcelId),
          courtStay: sec.courtStayMap.get(parcelId),
          heirs: buildHeirsForParcel(parcelId, sec.heirSignedMap),
          escrow: sec.escrowMap.get(parcelId),
        };
        const meta = await prisma.parcelMeta.findUnique({ where: { id: parcelId } });
        const history = await getHistory(parcelId);
        let document: { url: string; sha256: string; aiReport: AiReport | null } | null = null;
        if (meta?.currentDocId) {
          const doc = await prisma.document.findUnique({ where: { id: meta.currentDocId } });
          if (doc) {
            document = {
              url: doc.storageUrl,
              sha256: doc.sha256,
              aiReport: doc.aiReport ? (JSON.parse(doc.aiReport) as AiReport) : null,
            };
          }
        }
        return ok({
          parcel: parcelWithSecurity,
          meta: meta
            ? {
                id: meta.id,
                surveyNumber: meta.surveyNumber,
                district: meta.district,
                addressText: meta.addressText,
                lat: meta.lat,
                lng: meta.lng,
                area: meta.area,
                currentDocId: meta.currentDocId,
                ulpin: meta.ulpin ?? undefined,
                ownerWallet: meta.ownerWallet,
              }
            : null,
          document,
          history,
        });
      }
      case "transfers": {
        const wallet = searchParams.get("wallet") ?? undefined;
        const role = searchParams.get("role") ?? undefined;
        const [transfers, sec] = await Promise.all([
          listTransfers({ wallet, role }),
          getParcelSecurityState(),
        ]);
        const enriched = transfers.map((tr) => {
          const tProof = sec.transferProofMap.get(tr.id);
          const pProof = sec.parcelProofMap.get(tr.parcelId);
          return {
            ...tr,
            sellerProof: tProof?.seller ?? pProof?.seller,
            buyerProof: tProof?.buyer ?? pProof?.buyer,
          };
        });
        return ok(enriched);
      }
      case "fraud": {
        const resolved = searchParams.get("resolved") === "true";
        const alerts = await getFraudAlerts(resolved);
        return ok(alerts);
      }
      case "alerts": {
        const pidParam = searchParams.get("parcelId");
        const alerts = await getOwnerAlerts(pidParam ? Number(pidParam) : undefined);
        return ok(alerts);
      }
      case "grievances": {
        const complaintId = searchParams.get("complaintId") ?? undefined;
        const pidParam = searchParams.get("parcelId");
        const list = await getGrievances({
          complaintId,
          parcelId: pidParam ? Number(pidParam) : undefined,
        });
        return ok(list);
      }
      case "inheritances": {
        const pidParam = searchParams.get("parcelId");
        const list = await getInheritanceRequests(pidParam ? Number(pidParam) : undefined);
        return ok(list);
      }
      case "agreements": {
        const pidParam = searchParams.get("parcelId");
        const list = await getSaleAgreements(pidParam ? Number(pidParam) : undefined);
        return ok(list);
      }
      case "passbook": {
        const parcelId = parseInt(searchParams.get("id") || "1", 10);
        const pb = await getPassbookForParcel(parcelId);
        if (!pb) return fail("Parcel passbook not found", 404);
        return ok(pb);
      }
      case "passbookPdf": {
        const parcelId = parseInt(searchParams.get("id") || "1", 10);
        const origin =
          req.nextUrl.origin || process.env.NEXT_PUBLIC_APP_URL || "https://bhuraksha-n32l.vercel.app";
        const html = await generatePassbookHtml(parcelId, origin);
        if (!html) return fail("Parcel passbook not found", 404);
        return new Response(html, {
          headers: { "Content-Type": "text/html; charset=utf-8" },
        });
      }
      case "chainMode": {
        const available = await sim.isChainAvailable();
        return ok({ mode: available && process.env.NEXT_PUBLIC_CONTRACT_ADDRESS ? "hardhat" : "simulator" });
      }
      case "certificate": {
        const parcelId = parseInt(searchParams.get("id") || "0", 10);
        const origin = req.nextUrl.origin || process.env.NEXT_PUBLIC_APP_URL || "https://bhuraksha-n32l.vercel.app";
        const html = await generateCertificateHtml(parcelId, origin);
        if (!html) return fail("Parcel not found", 404);
        return new Response(html, {
          headers: { "Content-Type": "text/html; charset=utf-8" },
        });
      }
      case "adminState": {
        const [users, logs] = await Promise.all([
          prisma.user.findMany({ orderBy: { createdAt: "desc" } }),
          prisma.auditLog.findMany({ orderBy: { createdAt: "desc" } }),
        ]);
        return ok({
          users: users.map((u) => ({
            id: u.id,
            wallet: u.wallet,
            name: u.name,
            role: u.role,
          })),
          logs: logs.slice(0, 20).map((l) => ({
            id: l.id,
            actor: l.actor,
            action: l.action,
            target: l.target,
            meta: l.meta,
            createdAt: l.createdAt instanceof Date ? l.createdAt.toISOString() : String(l.createdAt),
          })),
        });
      }
      default:
        return fail(`Unknown op: ${op}`);
    }
  } catch (e) {
    return fail(e instanceof Error ? e.message : "Request failed", 500);
  }
}

export async function POST(req: NextRequest) {
  try {
    await ensureSeeded();
    const contentType = req.headers.get("content-type") || "";
    if (contentType.includes("multipart/form-data")) {
      const form = await req.formData();
      const file = form.get("file") as File | null;
      const parcelIdStr = form.get("parcelId") as string | null;
      if (!file) return fail("file is required");
      const { url } = await saveDocument(file);
      const hash = await sha256(file);
      const bytes = new Uint8Array(await file.arrayBuffer());
      const forensics = extractDocForensics(bytes, file.name, file.type);
      if (parcelIdStr) {
        const parcelId = parseInt(parcelIdStr, 10);
        const [pChain, pMeta, sec] = await Promise.all([
          getParcel(parcelId),
          prisma.parcelMeta.findUnique({ where: { id: parcelId } }),
          getParcelSecurityState(),
        ]);
        const preReport = await buildAiReport(
          hash,
          pChain?.documentHash ?? null,
          forensics,
          pChain
            ? {
                id: parcelId,
                surveyNumber: pChain.surveyNumber,
                area: pChain.area,
                district: pChain.district,
                ulpin: pMeta?.ulpin ?? undefined,
                lienActive: Boolean(sec.lienMap.get(parcelId)?.active),
              }
            : null
        );
        const doc = await prisma.document.create({
          data: {
            parcelId,
            storageUrl: url,
            sha256: hash,
            uploadedBy: "system",
            aiReport: JSON.stringify(preReport),
          },
        });
        await prisma.parcelMeta.update({
          where: { id: parcelId },
          data: { currentDocId: doc.id },
        });
      }
      return ok({ url, sha256: hash });
    }

    const body = await req.json();
    const op = body?.op as string;

    switch (op) {
      case "verifyDoc": {
        const { documentId, url, sha256: providedSha256, parcelId, forensics } = body as {
          documentId?: string;
          url?: string;
          sha256?: string;
          parcelId?: number;
          forensics?: DocForensicSignals;
        };
        let sha256Value: string | undefined = providedSha256;
        let docParcelId = parcelId;
        let savedReport: AiReport | null = null;
        if (documentId) {
          const doc = await prisma.document.findUnique({ where: { id: documentId } });
          if (!doc && !sha256Value) return fail("Document not found", 404);
          if (doc) {
            sha256Value = doc.sha256;
            docParcelId = doc.parcelId;
            if (doc.aiReport) savedReport = JSON.parse(doc.aiReport) as AiReport;
          }
        } else if (url && !sha256Value) {
          const doc = await prisma.document.findFirst({ where: { storageUrl: url } });
          sha256Value = doc?.sha256;
          docParcelId = doc?.parcelId ?? parcelId;
          if (doc?.aiReport) savedReport = JSON.parse(doc.aiReport) as AiReport;
        } else if (docParcelId && !forensics) {
          const doc = await prisma.document.findFirst({
            where: { parcelId: docParcelId, sha256: sha256Value },
            orderBy: { createdAt: "desc" },
          });
          if (doc?.aiReport) savedReport = JSON.parse(doc.aiReport) as AiReport;
        }
        if (!sha256Value) return fail("documentId, url, or sha256 required");
        if (savedReport && !forensics && savedReport.forensicsSummary?.producer) {
          return ok(savedReport);
        }
        let onChainHash: string | null = null;
        let expectedParcel = null;
        if (docParcelId) {
          const [parcel, pMeta, sec] = await Promise.all([
            getParcel(docParcelId),
            prisma.parcelMeta.findUnique({ where: { id: docParcelId } }),
            getParcelSecurityState(),
          ]);
          onChainHash = parcel?.documentHash ?? null;
          if (parcel) {
            expectedParcel = {
              id: docParcelId,
              surveyNumber: parcel.surveyNumber,
              area: parcel.area,
              district: parcel.district,
              ulpin: pMeta?.ulpin ?? undefined,
              lienActive: Boolean(sec.lienMap.get(docParcelId)?.active),
            };
          }
        }
        const report = await buildAiReport(sha256Value, onChainHash, forensics ?? null, expectedParcel);
        if (docParcelId) {
          await dispatchOwnerAlert(
            docParcelId,
            `Document AI scan run on Parcel #${docParcelId}: verdict ${report.verdict} (Risk ${report.riskScore}/100).`,
            report.verdict === "LIKELY_GENUINE" ? "INFO" : "ALERT"
          );
        }
        if (documentId) {
          await prisma.document.update({
            where: { id: documentId },
            data: { aiReport: JSON.stringify(report) },
          });
        } else if (docParcelId) {
          const latestDoc = await prisma.document.findFirst({
            where: { parcelId: docParcelId },
            orderBy: { createdAt: "desc" },
          });
          if (latestDoc) {
            await prisma.document.update({
              where: { id: latestDoc.id },
              data: { aiReport: JSON.stringify(report) },
            });
          }
        }
        return ok(report);
      }

      case "chain": {
        const { action } = body;
        switch (action) {
          case "initiate": {
            const { seller, parcelId, buyer, newDocumentHash, docUrl, escrow, sellerProof } = body;
            const pidNum = Number(parcelId);
            const sec = await getParcelSecurityState();
            const ownerFreeze = sec.freezeMap.get(pidNum);
            if (ownerFreeze?.active) {
              await dispatchOwnerAlert(
                pidNum,
                `BLOCKED: Unauthorized transfer attempt on Parcel #${pidNum} stopped by Owner LandFreeze Panic Switch.`,
                "ALERT",
                "SMS"
              );
              return fail(
                `Parcel #${pidNum} is protected by Owner LandFreeze Panic Switch. The owner must unfreeze it before any sale can start.`,
                400
              );
            }
            const courtStay = sec.courtStayMap.get(pidNum);
            if (courtStay?.active) {
              await dispatchOwnerAlert(
                pidNum,
                `BLOCKED: Transfer attempt on Parcel #${pidNum} stopped by Court Stay (${courtStay.caseNumber}).`,
                "ALERT",
                "SMS"
              );
              return fail(
                `Parcel #${pidNum} is frozen under Court Stay Order (${courtStay.courtName} · ${courtStay.caseNumber}).`,
                400
              );
            }
            const lien = sec.lienMap.get(pidNum);
            if (lien?.active) {
              await dispatchOwnerAlert(
                pidNum,
                `BLOCKED: Transfer on Parcel #${pidNum} stopped by Bank LienLock (${lien.bank} · ${lien.amount}).`,
                "ALERT",
                "SMS"
              );
              return fail(
                `Parcel #${pidNum} is frozen by Bank LienLock (${lien.bank} · ${lien.amount}). Bank NOC release required before transfer.`,
                400
              );
            }
            const result = await sim.simInitiateTransfer(seller, parcelId, buyer, newDocumentHash);
            if (docUrl && newDocumentHash) {
              const existingDoc = await prisma.document.findFirst({
                where: { parcelId, sha256: newDocumentHash },
              });
              if (!existingDoc) {
                const doc = await prisma.document.create({
                  data: {
                    parcelId,
                    storageUrl: docUrl,
                    sha256: newDocumentHash,
                    uploadedBy: seller.toLowerCase(),
                  },
                });
                await prisma.parcelMeta.update({
                  where: { id: parcelId },
                  data: { currentDocId: doc.id },
                });
              }
            }
            await prisma.transferMeta.upsert({
              where: { id: result.transferId },
              create: {
                id: result.transferId,
                parcelId,
                seller: seller.toLowerCase(),
                buyer: buyer.toLowerCase(),
                status: "PendingBuyer",
                newDocumentHash,
              },
              update: { status: "PendingBuyer" },
            });
            if (escrow && typeof escrow === "object" && escrow.active) {
              await logAudit(
                buyer,
                "ESCROW_LOCK",
                String(pidNum),
                JSON.stringify({
                  declaredPrice: Number(escrow.declaredPrice || 0),
                  circleRateTotal: Number(escrow.circleRateTotal || 0),
                  stampDuty: Number(escrow.stampDuty || 0),
                  registrationFee: Number(escrow.registrationFee || 0),
                  underValued: Boolean(escrow.underValued),
                  buyerWallet: String(buyer),
                })
              );
            }
            if (sellerProof && typeof sellerProof === "object") {
              await logAudit(
                seller,
                "PARTY_SIGN",
                String(pidNum),
                JSON.stringify({
                  stage: "SELLER",
                  transferId: result.transferId,
                  proof: sellerProof,
                })
              );
            }
            await dispatchOwnerAlert(
              pidNum,
              `Transfer #${result.transferId} initiated on Parcel #${pidNum} to buyer ${String(buyer).slice(0, 8)}…. Approve only if authorized.`,
              "INFO"
            );
            await scanTransfer(result.transferId);
            await logAudit(
              seller,
              "TRANSFER_INITIATE",
              parcelId.toString(),
              JSON.stringify({ buyer, transferId: result.transferId })
            );
            return ok(result);
          }
          case "buyerApprove": {
            const { buyer, transferId, buyerProof } = body;
            const result = await sim.simBuyerApprove(buyer, transferId);
            const tMeta = await prisma.transferMeta.findUnique({ where: { id: transferId } });
            await prisma.transferMeta.update({
              where: { id: transferId },
              data: { status: "PendingRegistrar" },
            });
            if (buyerProof && typeof buyerProof === "object" && tMeta) {
              await logAudit(
                buyer,
                "PARTY_SIGN",
                String(tMeta.parcelId),
                JSON.stringify({
                  stage: "BUYER",
                  transferId,
                  proof: buyerProof,
                })
              );
            }
            if (tMeta) {
              await dispatchOwnerAlert(
                tMeta.parcelId,
                `Buyer signed Transfer #${transferId} via ${
                  buyerProof?.method || "Digital Signature"
                } verification.`,
                "INFO"
              );
            }
            await logAudit(buyer, "TRANSFER_APPROVE", transferId.toString());
            return ok(result);
          }
          case "registrarFinalize": {
            const { registrar, transferId, enforcePaymentGates } = body;
            const existingT = await prisma.transferMeta.findUnique({ where: { id: transferId } });
            if (existingT) {
              const sec = await getParcelSecurityState();
              const heirs = buildHeirsForParcel(existingT.parcelId, sec.heirSignedMap);
              const pendingHeirs = heirs.filter((h) => !h.signed);
              if (pendingHeirs.length > 0) {
                return fail(
                  `Co-Heir Consent Shield (VanshPariksha): Missing e-Sign consent from ${pendingHeirs
                    .map((h) => h.name)
                    .join(", ")} on Parcel #${existingT.parcelId}. Collect family consent before finalization.`,
                  400
                );
              }
              const rec = await reconcilePayments(existingT.parcelId, transferId);
              if (
                rec.latestSellerPayment &&
                !rec.sellerPaymentVerified &&
                ["Pending", "Processing", "Failed"].includes(rec.latestSellerPayment.paymentStatus)
              ) {
                return fail(
                  `Payment Verification Gate: Seller Payment (${rec.latestSellerPayment.paymentId}) is ${rec.latestSellerPayment.paymentStatus}. Failed or unconfirmed payments cannot trigger ownership transfer.`,
                  400
                );
              }
              if (
                rec.latestGovPayment &&
                !rec.govPaymentVerified &&
                ["Pending", "Processing", "Failed"].includes(rec.latestGovPayment.paymentStatus)
              ) {
                return fail(
                  `Payment Verification Gate: Government Fee Payment (${rec.latestGovPayment.paymentId}) is ${rec.latestGovPayment.paymentStatus}.`,
                  400
                );
              }
              if (
                (process.env.ENFORCE_PAYMENT_GATES === "true" || Boolean(enforcePaymentGates)) &&
                !rec.bothVerified
              ) {
                const missing: string[] = [];
                if (!rec.sellerPaymentVerified) missing.push("Seller Purchase Payment (Razorpay)");
                if (!rec.govPaymentVerified) missing.push("Government Registration Fees (Telangana Bhu Bharati)");
                return fail(
                  `Independent Payment Reconciliation Required: Missing verified payment confirmation for ${missing.join(
                    " and "
                  )}.`,
                  400
                );
              }
            }
            const result = await sim.simRegistrarFinalize(registrar, transferId);
            const t = existingT ?? (await prisma.transferMeta.findUnique({ where: { id: transferId } }));
            let verificationHash: string | undefined;
            if (t) {
              const timestamp = Date.now();
              const dataToHash = `${transferId}${t.seller}${t.buyer}${t.parcelId}${timestamp}${result.txHash}`;
              verificationHash = crypto.createHash("sha256").update(dataToHash).digest("hex");
              await prisma.transferMeta.update({
                where: { id: transferId },
                data: { status: "Completed", verificationHash },
              });
              await prisma.parcelMeta.update({
                where: { id: t.parcelId },
                data: { ownerWallet: t.buyer },
              });
              const [buyerUser, sellerUser] = await Promise.all([
                prisma.user.findUnique({ where: { wallet: t.buyer.toLowerCase() } }),
                prisma.user.findUnique({ where: { wallet: t.seller.toLowerCase() } }),
              ]);
              await recordRevenueMutationSync({
                parcelId: t.parcelId,
                ownerName: buyerUser?.name || "Registered Buyer",
                previousOwnerName: sellerUser?.name || "Previous Registered Owner",
                ownerWallet: t.buyer,
                txHash: result.txHash,
              });
              await logAudit(registrar, "ESCROW_RELEASE", String(t.parcelId), JSON.stringify({ status: "RELEASED_TO_SELLER" }));
              await dispatchOwnerAlert(
                t.parcelId,
                `Transfer #${transferId} finalized on-chain for Parcel #${t.parcelId}. Smart Escrow settled & Certificate ready.`,
                "INFO"
              );
              await logAudit(
                registrar,
                "TRANSFER_FINALIZE",
                transferId.toString(),
                JSON.stringify({ verificationHash })
              );
            }
            return ok({ ...result, verificationHash });
          }
          case "reject": {
            const { actor, transferId, reason } = body;
            const result = await sim.simRejectTransfer(actor, transferId, reason);
            const tMeta = await prisma.transferMeta.findUnique({ where: { id: transferId } });
            await prisma.transferMeta.update({
              where: { id: transferId },
              data: { status: "Rejected", rejectionReason: reason },
            });
            if (tMeta) {
              await logAudit(actor, "ESCROW_RELEASE", String(tMeta.parcelId), JSON.stringify({ status: "REFUNDED_TO_BUYER" }));
              await dispatchOwnerAlert(
                tMeta.parcelId,
                `Transfer #${transferId} on Parcel #${tMeta.parcelId} rejected (${reason}). Escrow booking funds auto-refunded.`,
                "ALERT"
              );
            }
            await logAudit(actor, "TRANSFER_REJECT", transferId.toString(), JSON.stringify({ reason }));
            return ok(result);
          }
          case "register": {
            const { owner, surveyNumber, district, geo, area, documentHash, parcelId, ulpin, docUrl } = body;
            const result = await sim.simRegisterParcel({
              owner,
              surveyNumber,
              district,
              geo,
              area,
              documentHash,
              parcelId,
            });
            const [lat, lng] = String(geo || "17.75,78.05").split(",").map(Number);
            await prisma.parcelMeta.upsert({
              where: { id: result.parcelId },
              create: {
                id: result.parcelId,
                ulpin,
                surveyNumber,
                district,
                addressText: `${district}`,
                lat: lat || 17.75,
                lng: lng || 78.05,
                area,
                ownerWallet: owner.toLowerCase(),
              },
              update: { ownerWallet: owner.toLowerCase(), ulpin },
            });
            if (docUrl && documentHash) {
              const doc = await prisma.document.create({
                data: {
                  parcelId: result.parcelId,
                  storageUrl: docUrl,
                  sha256: documentHash,
                  uploadedBy: owner.toLowerCase(),
                },
              });
              await prisma.parcelMeta.update({
                where: { id: result.parcelId },
                data: { currentDocId: doc.id },
              });
            }
            await logAudit(owner, "PARCEL_REGISTER", result.parcelId.toString());
            const overlapAlerts = await scanParcel(result.parcelId);
            return ok({ ...result, alerts: overlapAlerts });
          }
          default:
            return fail(`Unknown chain action: ${action}`);
        }
      }

      case "scanFraud": {
        const { transferId, parcelId } = body as { transferId?: number; parcelId?: number };
        const alerts = [];
        if (transferId) alerts.push(...(await scanTransfer(transferId)));
        if (parcelId) alerts.push(...(await scanParcel(parcelId)));
        return ok(alerts);
      }

      case "simulateDoubleSale": {
        const parcelId = Number(body.parcelId || 2);
        const existing = await prisma.fraudAlert.findFirst({
          where: { parcelId, type: "DOUBLE_SALE", resolved: false },
        });
        if (existing) {
          return ok({
            id: existing.id,
            parcelId: existing.parcelId,
            type: existing.type,
            severity: existing.severity,
            detail: existing.detail,
            resolved: existing.resolved,
            createdAt: existing.createdAt instanceof Date ? existing.createdAt.toISOString() : String(existing.createdAt),
          });
        }
        const alert = await prisma.fraudAlert.create({
          data: {
            parcelId,
            type: "DOUBLE_SALE",
            severity: "HIGH",
            detail: `Concurrent transfer blocked on Parcel #${parcelId} — smart contract InTransfer guard triggered`,
          },
        });
        await logAudit("SIMULATOR", "DOUBLE_SALE_BLOCKED", String(parcelId));
        return ok({
          id: alert.id,
          parcelId: alert.parcelId,
          type: alert.type,
          severity: alert.severity,
          detail: alert.detail,
          resolved: alert.resolved,
          createdAt: alert.createdAt instanceof Date ? alert.createdAt.toISOString() : String(alert.createdAt),
        });
      }

      case "simulateEncroachment": {
        const parcelId = Number(body.parcelId || 1);
        const existing = await prisma.fraudAlert.findFirst({
          where: { parcelId, type: "BOUNDARY_OVERLAP", resolved: false },
        });
        if (existing) {
          return ok({
            id: existing.id,
            parcelId: existing.parcelId,
            type: existing.type,
            severity: existing.severity,
            detail: existing.detail,
            resolved: existing.resolved,
            createdAt: existing.createdAt instanceof Date ? existing.createdAt.toISOString() : String(existing.createdAt),
          });
        }
        const alert = await prisma.fraudAlert.create({
          data: {
            parcelId,
            type: "BOUNDARY_OVERLAP",
            severity: "HIGH",
            detail: `Satellite GIS boundary encroachment detected (~42m overlap) on Parcel #${parcelId}`,
          },
        });
        await logAudit("GIS_ENGINE", "BOUNDARY_OVERLAP_DETECTED", String(parcelId));
        return ok({
          id: alert.id,
          parcelId: alert.parcelId,
          type: alert.type,
          severity: alert.severity,
          detail: alert.detail,
          resolved: alert.resolved,
          createdAt: alert.createdAt instanceof Date ? alert.createdAt.toISOString() : String(alert.createdAt),
        });
      }

      case "setLien": {
        const parcelId = Number(body.parcelId);
        if (!parcelId) return fail("parcelId is required");
        const active = Boolean(body.active);
        const bank = String(body.bank || "State Bank of India").trim();
        const amount = String(body.amount || "₹12,00,000").trim();
        if (active) {
          const sec = await getParcelSecurityState();
          if (sec.freezeMap.get(parcelId)?.active) {
            await dispatchOwnerAlert(
              parcelId,
              `BLOCKED: Bank LienLock attempt by ${bank} on Parcel #${parcelId} was blocked by Owner LandFreeze.`,
              "ALERT",
              "SMS"
            );
            return fail(`Parcel #${parcelId} is frozen by Owner LandFreeze Panic Switch.`, 400);
          }
        }
        await logAudit(
          bank,
          active ? "LIEN_LOCK" : "LIEN_RELEASE",
          String(parcelId),
          JSON.stringify({ bank, amount, active })
        );
        await dispatchOwnerAlert(
          parcelId,
          active
            ? `Bank LienLock placed on Parcel #${parcelId} by ${bank} (${amount}).`
            : `Bank NOC issued: Mortgage lien released on Parcel #${parcelId} by ${bank}.`,
          active ? "ALERT" : "INFO"
        );
        return ok({ parcelId, active, bank, amount });
      }

      case "setOwnerFreeze": {
        const parcelId = Number(body.parcelId);
        if (!parcelId) return fail("parcelId is required");
        const active = Boolean(body.active);
        const phone = String(body.phone || "+91 98480 22410").trim();
        await logAudit(
          "OWNER_SHIELD",
          active ? "OWNER_FREEZE" : "OWNER_UNFREEZE",
          String(parcelId),
          JSON.stringify({ active, phone })
        );
        await dispatchOwnerAlert(
          parcelId,
          active
            ? `PANIC FREEZE ON: Parcel #${parcelId} locked by owner. All sales & liens blocked.`
            : `LandFreeze lifted by owner on Parcel #${parcelId}. Transfers enabled.`,
          active ? "ALERT" : "INFO",
          "SMS",
          phone
        );
        return ok({ parcelId, active, phone });
      }

      case "setCourtStay": {
        const parcelId = Number(body.parcelId);
        if (!parcelId) return fail("parcelId is required");
        const active = Boolean(body.active);
        const courtName = String(body.courtName || "Telangana Revenue Tribunal").trim();
        const caseNumber = String(body.caseNumber || "OS-412/2026").trim();
        await logAudit(
          courtName,
          active ? "COURT_STAY_LOCK" : "COURT_STAY_RELEASE",
          String(parcelId),
          JSON.stringify({ active, courtName, caseNumber })
        );
        await dispatchOwnerAlert(
          parcelId,
          active
            ? `COURT STAY ORDER: Parcel #${parcelId} frozen under ${courtName} Case ${caseNumber}.`
            : `Court Stay Order Vacated on Parcel #${parcelId} (${caseNumber}).`,
          active ? "ALERT" : "INFO"
        );
        return ok({ parcelId, active, courtName, caseNumber });
      }

      case "signHeirConsent": {
        const parcelId = Number(body.parcelId);
        const heirName = String(body.heirName || "").trim();
        const method = String(body.method || "SIGNATURE");
        const proofHash = body.proofHash ? String(body.proofHash) : undefined;
        if (!parcelId || !heirName) return fail("parcelId and heirName are required");
        await logAudit(
          heirName,
          "HEIR_SIGN",
          String(parcelId),
          JSON.stringify({ heirName, method, proofHash })
        );
        await dispatchOwnerAlert(
          parcelId,
          `Co-Heir ${method} verification recorded: ${heirName} approved transfer of Parcel #${parcelId}.`,
          "INFO"
        );
        return ok({ parcelId, heirName, method, signed: true });
      }

      case "submitGrievance": {
        const parcelId = Number(body.parcelId || 1);
        const category = String(body.category || "BOUNDARY_DISPUTE");
        const complainantName = String(body.complainantName || "").trim();
        const complainantPhone = String(body.complainantPhone || "+91 98480 22410").trim();
        const description = String(body.description || "").trim();
        if (!complainantName || !description) {
          return fail("complainantName and description are required");
        }
        const existing = await getGrievances();
        const complaintId = `GRV-2026-${101 + existing.length}`;
        await logAudit(
          complainantName,
          "GRIEVANCE_CREATE",
          complaintId,
          JSON.stringify({
            complaintId,
            parcelId,
            category,
            complainantName,
            complainantPhone,
            description,
            evidenceUrl: body.evidenceUrl || undefined,
            evidenceSha256: body.evidenceSha256 || undefined,
            status: "Submitted",
          })
        );
        if (category === "FRAUDULENT_REGISTRATION" || category === "BOUNDARY_DISPUTE") {
          await prisma.fraudAlert.create({
            data: {
              parcelId,
              type: category === "FRAUDULENT_REGISTRATION" ? "FORGED_DOC" : "BOUNDARY_OVERLAP",
              severity: "MED",
              detail: `Citizen Grievance ${complaintId}: ${description.slice(0, 120)}`,
            },
          });
        }
        await dispatchOwnerAlert(
          parcelId,
          `Grievance ${complaintId} filed on Parcel #${parcelId} (${category.replace(/_/g, " ")}).`,
          "ALERT"
        );
        const [created] = await getGrievances({ complaintId });
        return ok(created);
      }

      case "respondGrievance": {
        const complaintId = String(body.complaintId || "").trim();
        const status = String(body.status || "UnderReview");
        const registrarResponse = String(body.registrarResponse || "").trim();
        const respondedBy = String(body.respondedBy || "Registrar Rao").trim();
        if (!complaintId || !registrarResponse) {
          return fail("complaintId and registrarResponse are required");
        }
        const existing = await getGrievances({ complaintId });
        if (existing.length === 0) return fail(`Complaint ${complaintId} not found`, 404);
        await logAudit(
          respondedBy,
          "GRIEVANCE_UPDATE",
          complaintId,
          JSON.stringify({
            complaintId,
            status,
            registrarResponse,
            respondedBy,
          })
        );
        await dispatchOwnerAlert(
          existing[0].parcelId,
          `Grievance ${complaintId} updated to ${status} by ${respondedBy}: ${registrarResponse.slice(0, 90)}`,
          status === "Resolved" ? "INFO" : "ALERT"
        );
        const [updated] = await getGrievances({ complaintId });
        return ok(updated);
      }

      case "submitInheritance": {
        const parcelId = Number(body.parcelId || 1);
        const heirName = String(body.heirName || "").trim();
        const heirRelation = String(body.heirRelation || "Class-I Legal Heir").trim();
        const heirWallet = String(body.heirWallet || "").trim();
        const deceasedOwnerName = String(body.deceasedOwnerName || "Registered Owner (Late)").trim();
        const deathCertNumber = String(body.deathCertNumber || "").trim();
        if (!heirName || !heirWallet || !deathCertNumber) {
          return fail("heirName, heirWallet, and deathCertNumber are required");
        }
        const p = await mergeParcelWithMeta(parcelId);
        if (!p) return fail("Parcel not found", 404);
        const existing = await getInheritanceRequests();
        const requestId = `INH-2026-${101 + existing.length}`;
        await logAudit(
          heirWallet.toLowerCase(),
          "INHERITANCE_CREATE",
          requestId,
          JSON.stringify({
            requestId,
            parcelId,
            deceasedOwnerName,
            deceasedOwnerWallet: p.owner,
            heirName,
            heirRelation,
            heirWallet: heirWallet.toLowerCase(),
            heirAadhaarMasked: String(body.heirAadhaarMasked || "XXXX-XXXX-4910"),
            deathCertNumber,
            deathCertUrl: body.deathCertUrl || undefined,
            deathCertHash: body.deathCertHash || undefined,
            legalHeirCertUrl: body.legalHeirCertUrl || undefined,
            legalHeirCertHash: body.legalHeirCertHash || undefined,
            biometricProof: body.biometricProof || undefined,
            status: "PendingRegistrar",
          })
        );
        await dispatchOwnerAlert(
          parcelId,
          `Inheritance Mutation ${requestId} submitted on Parcel #${parcelId} by Legal Heir ${heirName} (${heirRelation}).`,
          "ALERT"
        );
        const list = await getInheritanceRequests(parcelId);
        return ok(list.find((r) => r.requestId === requestId) ?? list[0]);
      }

      case "approveInheritance": {
        const requestId = String(body.requestId || "").trim();
        const decision = body.decision === "Rejected" ? "Rejected" : "Approved";
        const registrarRemarks = String(
          body.registrarRemarks ||
            (decision === "Approved"
              ? "Death Certificate & Legal Heir KYC verified. Ownership mutated under Succession Act."
              : "Insufficient legal heir documentation.")
        ).trim();
        if (!requestId) return fail("requestId is required");
        const all = await getInheritanceRequests();
        const reqItem = all.find((r) => r.requestId === requestId);
        if (!reqItem) return fail("Inheritance request not found", 404);
        if (reqItem.status !== "PendingRegistrar") {
          return fail(`Request ${requestId} is already ${reqItem.status}`, 400);
        }

        let txHash: string | undefined;
        if (decision === "Approved") {
          const mut = await sim.simInheritanceMutation({
            parcelId: reqItem.parcelId,
            heirWallet: reqItem.heirWallet,
            newDocumentHash: reqItem.legalHeirCertHash || reqItem.deathCertHash,
          });
          txHash = mut.txHash;
          await prisma.parcelMeta.update({
            where: { id: reqItem.parcelId },
            data: { ownerWallet: reqItem.heirWallet.toLowerCase() },
          });
          await prisma.user.upsert({
            where: { wallet: reqItem.heirWallet.toLowerCase() },
            create: {
              wallet: reqItem.heirWallet.toLowerCase(),
              name: `${reqItem.heirName} (Legal Heir)`,
              role: "CITIZEN",
            },
            update: { name: `${reqItem.heirName} (Legal Heir)` },
          });
          await logAudit(
            "REGISTRAR",
            "PARTY_SIGN",
            String(reqItem.parcelId),
            JSON.stringify({
              stage: "BUYER",
              transferId: 0,
              proof: reqItem.biometricProof ?? {
                method: "WITNESS_OTP",
                label: `Inheritance Mutation (${reqItem.heirRelation})`,
                proofHash: reqItem.legalHeirCertHash || reqItem.deathCertHash || "0x" + "7".repeat(64),
                signerName: reqItem.heirName,
                verifiedAt: new Date().toISOString(),
              },
            })
          );
          await recordRevenueMutationSync({
            parcelId: reqItem.parcelId,
            ownerName: `${reqItem.heirName} (${reqItem.heirRelation})`,
            previousOwnerName: reqItem.deceasedOwnerName,
            ownerWallet: reqItem.heirWallet,
            txHash: mut.txHash,
          });
        }

        await logAudit(
          "REGISTRAR",
          "INHERITANCE_UPDATE",
          requestId,
          JSON.stringify({
            requestId,
            status: decision,
            registrarRemarks,
            txHash,
          })
        );
        await dispatchOwnerAlert(
          reqItem.parcelId,
          decision === "Approved"
            ? `Warasat Mutation ${requestId} APPROVED on Parcel #${reqItem.parcelId}. Ownership mutated to ${reqItem.heirName}.`
            : `Warasat Mutation ${requestId} REJECTED: ${registrarRemarks}`,
          decision === "Approved" ? "INFO" : "ALERT"
        );
        const updatedList = await getInheritanceRequests(reqItem.parcelId);
        return ok(updatedList.find((r) => r.requestId === requestId));
      }

      case "createAgreement": {
        const parcelId = Number(body.parcelId || 1);
        const totalPrice = Number(body.totalPrice || 0);
        const advanceAmount = Number(body.advanceAmount || 0);
        const installmentCount = Math.max(1, Math.min(12, Number(body.installmentCount || 2)));
        const sellerName = String(body.sellerName || "Seller").trim();
        const buyerName = String(body.buyerName || "Buyer").trim();
        const buyerWallet = String(body.buyerWallet || "").trim();
        const firstDueDate = String(body.firstDueDate || "2026-12-20");
        const cancellationTerms = String(
          body.cancellationTerms ||
            "Mutual/Legal Cancellation Clause: 90% refund of verified amounts paid after 10% liquidated compensation; no automatic property confiscation."
        ).trim();

        if (!totalPrice || totalPrice < advanceAmount || !buyerWallet) {
          return fail("Valid totalPrice, advanceAmount, and buyerWallet are required");
        }
        const parcel = await mergeParcelWithMeta(parcelId);
        if (!parcel) return fail("Parcel not found", 404);
        const sec = await getParcelSecurityState();
        if (sec.freezeMap.get(parcelId)?.active) {
          return fail(`Parcel #${parcelId} is locked by Owner LandFreeze Panic Switch.`, 400);
        }
        if (sec.courtStayMap.get(parcelId)?.active) {
          return fail(`Parcel #${parcelId} is frozen by Court Stay Order.`, 400);
        }
        if (sec.lienMap.get(parcelId)?.active) {
          return fail(`Parcel #${parcelId} has an active Bank LienLock — NOC required first.`, 400);
        }

        const existing = await getSaleAgreements();
        const agreementId = `AGR-2026-${101 + existing.length}`;
        const remaining = totalPrice - advanceAmount;
        const perInst = Math.floor(remaining / installmentCount);
        const baseDate = new Date(firstDueDate);
        const installments: PaymentInstallment[] = [
          {
            index: 1,
            label: "Booking Advance (Bayana)",
            amount: advanceAmount,
            dueDate: baseDate.toISOString().slice(0, 10),
            status: "Pending",
          },
        ];
        for (let i = 1; i <= installmentCount; i++) {
          const d = new Date(baseDate);
          d.setMonth(d.getMonth() + i);
          const amt =
            i === installmentCount ? remaining - perInst * (installmentCount - 1) : perInst;
          installments.push({
            index: i + 1,
            label: i === installmentCount ? `Final Balance Installment #${i}` : `Installment #${i}`,
            amount: amt,
            dueDate: d.toISOString().slice(0, 10),
            status: "Pending",
          });
        }

        await logAudit(
          parcel.owner.toLowerCase(),
          "AGREEMENT_CREATE",
          agreementId,
          JSON.stringify({
            agreementId,
            parcelId,
            sellerWallet: parcel.owner.toLowerCase(),
            buyerWallet: buyerWallet.toLowerCase(),
            sellerName,
            buyerName,
            totalPrice,
            advanceAmount,
            installmentCount,
            installmentAmount: perInst,
            cancellationTerms,
            agreementDocHash: body.agreementDocHash || undefined,
            sellerSigned: Boolean(body.sellerSigned),
            buyerSigned: Boolean(body.buyerSigned),
            installments,
            status: "DraftAgreement",
            lastEventNote: "Sale Agreement drafted — awaiting dual execution & SRO registration.",
          })
        );
        await dispatchOwnerAlert(
          parcelId,
          `Sale Agreement ${agreementId} created for Parcel #${parcelId} (₹${totalPrice.toLocaleString("en-IN")}).`,
          "INFO"
        );
        const list = await getSaleAgreements(parcelId);
        return ok(list.find((a) => a.agreementId === agreementId) ?? list[0]);
      }

      case "agreementAction": {
        const agreementId = String(body.agreementId || "").trim();
        const action = String(body.action || "").trim();
        if (!agreementId || !action) return fail("agreementId and action are required");

        const all = await getSaleAgreements();
        const agr = all.find((a) => a.agreementId === agreementId);
        if (!agr) return fail(`Agreement ${agreementId} not found`, 404);

        const nextInstallments = agr.installments.map((inst) => ({ ...inst }));

        if (action === "register") {
          const regNo = `REG-${agreementId}`;
          await logAudit(
            "REGISTRAR",
            "AGREEMENT_UPDATE",
            agreementId,
            JSON.stringify({
              agreementId,
              sellerSigned: true,
              buyerSigned: true,
              agreementRegNo: regNo,
              agreementDocHash:
                agr.agreementDocHash ||
                `0x${crypto.createHash("sha256").update(agreementId + Date.now()).digest("hex")}`,
              status: "RegisteredActive",
              lastEventNote: `Legally registered with SRO (${regNo}). Smart contract milestone tracking active.`,
            })
          );
          await dispatchOwnerAlert(
            agr.parcelId,
            `Sale Agreement ${agreementId} legally registered (${regNo}). Milestone tracking started.`,
            "INFO"
          );
        } else if (action === "payInstallment") {
          if (agr.status === "DisputePaused" || agr.status === "CancelledWithRefund") {
            return fail(
              `Cannot record payment while agreement is ${agr.status}. Resolve dispute or resume workflow first.`,
              400
            );
          }
          const targetIdx =
            body.installmentIndex !== undefined
              ? nextInstallments.findIndex((i) => i.index === Number(body.installmentIndex))
              : nextInstallments.findIndex((i) => i.status !== "Paid");
          if (targetIdx === -1) return fail("All installments are already paid", 400);

          const txRef = String(
            body.txRef || `UTR-${Math.floor(100000 + Math.random() * 899999)}`
          ).trim();
          nextInstallments[targetIdx] = {
            ...nextInstallments[targetIdx],
            status: "Paid",
            txRef,
            paidAt: new Date().toISOString(),
            confirmedBySeller: true,
          };
          const paidAfter = nextInstallments
            .filter((i) => i.status === "Paid")
            .reduce((s, i) => s + i.amount, 0);
          const allPaid = paidAfter >= agr.totalPrice;
          await logAudit(
            agr.buyerWallet,
            "AGREEMENT_UPDATE",
            agreementId,
            JSON.stringify({
              agreementId,
              installments: nextInstallments,
              status: allPaid ? "ReadyForFinalDeed" : "RegisteredActive",
              pauseReason: "",
              lastEventNote: allPaid
                ? `100% Paid (Ref: ${txRef}). Ready for legal Sale Deed & Ownership Transfer!`
                : `Recorded ${nextInstallments[targetIdx].label} (₹${nextInstallments[
                    targetIdx
                  ].amount.toLocaleString("en-IN")}, Ref: ${txRef}).`,
            })
          );
          await dispatchOwnerAlert(
            agr.parcelId,
            `Payment received on ${agreementId}: ₹${nextInstallments[targetIdx].amount.toLocaleString(
              "en-IN"
            )} (${txRef}). ${allPaid ? "Full payment complete!" : ""}`,
            "INFO"
          );
        } else if (action === "markDelayed") {
          const idx = nextInstallments.findIndex((i) => i.status !== "Paid");
          if (idx !== -1) nextInstallments[idx].status = "Delayed";
          await logAudit(
            "SMART_CONTRACT",
            "AGREEMENT_UPDATE",
            agreementId,
            JSON.stringify({
              agreementId,
              installments: nextInstallments,
              status: "PaymentDelayed",
              lastEventNote:
                "Payment delayed — Reminder sent to Buyer. Grace period active (no automatic confiscation).",
            })
          );
          await dispatchOwnerAlert(
            agr.parcelId,
            `REMINDER (${agreementId}): Installment payment delayed by Buyer ${agr.buyerName}. Please pay per schedule.`,
            "ALERT",
            "SMS"
          );
        } else if (action === "markMissed") {
          const idx = nextInstallments.findIndex((i) => i.status !== "Paid");
          if (idx !== -1) nextInstallments[idx].status = "Missed";
          await logAudit(
            "SMART_CONTRACT",
            "AGREEMENT_UPDATE",
            agreementId,
            JSON.stringify({
              agreementId,
              installments: nextInstallments,
              status: "PaymentMissed",
              lastEventNote:
                "Payment missed — Formal notice sent to BOTH Buyer & Seller. Title NOT auto-reverted; legal cure window applies.",
            })
          );
          await dispatchOwnerAlert(
            agr.parcelId,
            `MISSED PAYMENT NOTICE (${agreementId}): Both Buyer & Seller notified. 15-day legal cure or mutual resolution required.`,
            "ALERT",
            "SMS"
          );
        } else if (action === "raiseDispute") {
          const reason = String(
            body.reason || "Buyer & Seller requested legal review on missed installment / possession terms."
          ).trim();
          await logAudit(
            "LEGAL_PAUSE",
            "AGREEMENT_UPDATE",
            agreementId,
            JSON.stringify({
              agreementId,
              status: "DisputePaused",
              pauseReason: reason,
              lastEventNote: `Workflow temporarily paused due to dispute (${reason}). Blockchain preserves both parties' legal rights.`,
            })
          );
          await dispatchOwnerAlert(
            agr.parcelId,
            `DISPUTE PAUSE (${agreementId}): Workflow frozen temporarily. No auto-transfer or confiscation allowed.`,
            "ALERT"
          );
        } else if (action === "resumeWorkflow") {
          const allPaid = agr.outstandingBalance === 0;
          const resetInst = nextInstallments.map((i) =>
            i.status === "Delayed" || i.status === "Missed" ? { ...i, status: "Pending" as const } : i
          );
          await logAudit(
            "REGISTRAR",
            "AGREEMENT_UPDATE",
            agreementId,
            JSON.stringify({
              agreementId,
              installments: resetInst,
              status: allPaid ? "ReadyForFinalDeed" : "RegisteredActive",
              pauseReason: "",
              lastEventNote: "Dispute resolved / payment cured — workflow resumed cleanly.",
            })
          );
        } else if (action === "cancelWithRefund") {
          const refundAmount = Math.round(agr.paidTotal * 0.9);
          await logAudit(
            "REGISTRAR",
            "AGREEMENT_UPDATE",
            agreementId,
            JSON.stringify({
              agreementId,
              status: "CancelledWithRefund",
              refundAmount,
              lastEventNote: `Agreement cancelled per legal clause. Refund of ₹${refundAmount.toLocaleString(
                "en-IN"
              )} (90% of ₹${agr.paidTotal.toLocaleString(
                "en-IN"
              )} paid) processed; Parcel remains lawfully with Seller ${agr.sellerName}.`,
            })
          );
          await dispatchOwnerAlert(
            agr.parcelId,
            `AGREEMENT CANCELLED (${agreementId}): Legal refund ₹${refundAmount.toLocaleString(
              "en-IN"
            )} authorized to Buyer. Property never confiscated by chain.`,
            "INFO"
          );
        } else if (action === "completeFinalTransfer") {
          if (agr.outstandingBalance > 0) {
            return fail(
              `Cannot transfer ownership yet — ₹${agr.outstandingBalance.toLocaleString(
                "en-IN"
              )} balance still unpaid.`,
              400
            );
          }
          const sec = await getParcelSecurityState();
          if (sec.freezeMap.get(agr.parcelId)?.active) {
            return fail(`Parcel #${agr.parcelId} is frozen by Owner LandFreeze.`, 400);
          }
          if (sec.courtStayMap.get(agr.parcelId)?.active) {
            return fail(`Parcel #${agr.parcelId} is frozen under Court Stay.`, 400);
          }
          if (sec.lienMap.get(agr.parcelId)?.active) {
            return fail(`Parcel #${agr.parcelId} has an active Bank LienLock.`, 400);
          }
          const heirs = buildHeirsForParcel(agr.parcelId, sec.heirSignedMap);
          const pendingHeirs = heirs.filter((h) => !h.signed);
          if (pendingHeirs.length > 0) {
            return fail(
              `Co-Heir Consent pending from ${pendingHeirs
                .map((h) => h.name)
                .join(", ")} before final Sale Deed registration.`,
              400
            );
          }
          const mut = await sim.simInheritanceMutation({
            parcelId: agr.parcelId,
            heirWallet: agr.buyerWallet,
            newDocumentHash: agr.agreementDocHash,
          });
          await prisma.parcelMeta.update({
            where: { id: agr.parcelId },
            data: { ownerWallet: agr.buyerWallet.toLowerCase() },
          });
          await prisma.user.upsert({
            where: { wallet: agr.buyerWallet.toLowerCase() },
            create: {
              wallet: agr.buyerWallet.toLowerCase(),
              name: `${agr.buyerName} (Buyer)`,
              role: "CITIZEN",
            },
            update: { name: `${agr.buyerName} (Buyer)` },
          });
          await logAudit(
            "REGISTRAR",
            "AGREEMENT_UPDATE",
            agreementId,
            JSON.stringify({
              agreementId,
              status: "Completed",
              txHash: mut.txHash,
              lastEventNote: `100% milestone payment + all legal checks complete. Final Sale Deed registered & ownership transferred to ${agr.buyerName}.`,
            })
          );
          await recordRevenueMutationSync({
            parcelId: agr.parcelId,
            ownerName: agr.buyerName,
            previousOwnerName: agr.sellerName,
            ownerWallet: agr.buyerWallet,
            txHash: mut.txHash,
          });
          await dispatchOwnerAlert(
            agr.parcelId,
            `FINAL TRANSFER COMPLETE (${agreementId}): Ownership of Parcel #${agr.parcelId} updated to ${agr.buyerName}.`,
            "INFO"
          );
        } else {
          return fail(`Unknown agreement action: ${action}`);
        }

        const updated = (await getSaleAgreements(agr.parcelId)).find(
          (a) => a.agreementId === agreementId
        );
        return ok(updated);
      }

      case "syncRevenueMutation": {
        const parcelId = Number(body.parcelId || 1);
        const ownerName = String(body.ownerName || "Suresh (Verified Purchaser)").trim();
        const previousOwnerName = String(body.previousOwnerName || "Ramesh (Seller)").trim();
        const khataNumber = body.khataNumber ? String(body.khataNumber) : undefined;
        const revenueAuthority = body.revenueAuthority
          ? String(body.revenueAuthority)
          : "Mandal Revenue Officer / Tahsildar";
        const newOwnerWallet = String(
          body.ownerWallet || "0x3c44cdddb6a900fa2b585dd299e03d12fa4293bc"
        ).toLowerCase();

        const p = await mergeParcelWithMeta(parcelId);
        if (!p) return fail("Parcel not found", 404);

        const mut = await sim.simInheritanceMutation({
          parcelId,
          heirWallet: newOwnerWallet,
        });
        if (body.areaSqFt && Number(body.areaSqFt) > 0) {
          const areaVal = Number(body.areaSqFt);
          await prisma.simParcel.update({ where: { id: parcelId }, data: { area: areaVal } });
          await prisma.parcelMeta.update({ where: { id: parcelId }, data: { area: areaVal } });
        }
        await prisma.parcelMeta.update({
          where: { id: parcelId },
          data: { ownerWallet: newOwnerWallet },
        });
        await prisma.user.upsert({
          where: { wallet: newOwnerWallet },
          create: { wallet: newOwnerWallet, name: ownerName, role: "CITIZEN" },
          update: { name: ownerName },
        });
        await recordRevenueMutationSync({
          parcelId,
          ownerName,
          previousOwnerName,
          ownerWallet: newOwnerWallet,
          txHash: mut.txHash,
          khataNumber,
          revenueAuthority,
        });
        await dispatchOwnerAlert(
          parcelId,
          `Revenue Mutation Approved (${revenueAuthority}): Khata updated to ${ownerName}. Digital Passbook synced.`,
          "INFO"
        );
        const passbook = await getPassbookForParcel(parcelId);
        return ok(passbook);
      }

      case "resolveFraud": {
        const { id, resolved = true } = body as { id?: string; resolved?: boolean };
        if (!id) return fail("Alert id is required");
        const updated = await prisma.fraudAlert.update({
          where: { id },
          data: { resolved: Boolean(resolved) },
        });
        await logAudit("REGISTRAR", "FRAUD_ALERT_RESOLVED", id);
        return ok(updated);
      }

      case "setRole": {
        const { wallet, name, role } = body as { wallet?: string; name?: string; role?: string };
        if (!wallet || !wallet.startsWith("0x")) return fail("Valid 0x wallet address required");
        const normalized = wallet.toLowerCase();
        const targetRole = role === "CITIZEN" ? "CITIZEN" : "REGISTRAR";
        const user = await prisma.user.upsert({
          where: { wallet: normalized },
          create: {
            wallet: normalized,
            name: name?.trim() || `Officer ${wallet.slice(0, 6)}…${wallet.slice(-4)}`,
            role: targetRole,
          },
          update: {
            role: targetRole,
            ...(name?.trim() ? { name: name.trim() } : {}),
          },
        });
        await logAudit(
          "ADMIN",
          targetRole === "REGISTRAR" ? "GRANT_REGISTRAR_ROLE" : "REVOKE_REGISTRAR_ROLE",
          normalized
        );
        return ok(user);
      }

      case "resetDemo": {
        await resetDatabase();
        await logAudit("SYSTEM", "DEMO_RESET", "all");
        return ok({ reset: true });
      }

      default:
        return fail(`Unknown op: ${op}`);
    }
  } catch (e) {
    return fail(e instanceof Error ? e.message : "Operation failed", 500);
  }
}
