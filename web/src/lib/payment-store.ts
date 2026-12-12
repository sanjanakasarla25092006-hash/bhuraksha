import crypto from "crypto";
import { prisma } from "./db";
import type {
  AgreedSaleTerms,
  GovFeeBreakdown,
  PaymentCategory,
  PaymentGatewayStatus,
  PaymentRecord,
  PaymentStatus,
  SettlementStatus,
} from "./types";

export const OFFICIAL_TELANGANA_PORTAL = "https://bhubharati.telangana.gov.in/";

function parseJson(meta?: string | null): Record<string, unknown> {
  if (!meta) return {};
  try {
    return JSON.parse(meta) as Record<string, unknown>;
  } catch {
    return {};
  }
}

export function getPaymentGatewayStatus(): PaymentGatewayStatus {
  const keyId = process.env.RAZORPAY_KEY_ID?.trim() || "";
  const keySecret = process.env.RAZORPAY_KEY_SECRET?.trim() || "";
  const webhookSecret = process.env.RAZORPAY_WEBHOOK_SECRET?.trim() || "";
  const linkedAccountId = process.env.RAZORPAY_SELLER_LINKED_ACCOUNT_ID?.trim() || "";

  const razorpayConfigured = Boolean(keyId && keySecret);
  const razorpayMode: PaymentGatewayStatus["razorpayMode"] = !razorpayConfigured
    ? "CREDENTIALS_MISSING"
    : keyId.startsWith("rzp_live_")
    ? "LIVE_MODE"
    : "TEST_MODE";

  const missingRazorpayEnv: string[] = [];
  if (!keyId) missingRazorpayEnv.push("RAZORPAY_KEY_ID");
  if (!keySecret) missingRazorpayEnv.push("RAZORPAY_KEY_SECRET");
  if (!webhookSecret) missingRazorpayEnv.push("RAZORPAY_WEBHOOK_SECRET");

  const govGatewayUrl = process.env.TELANGANA_GOV_GATEWAY_URL?.trim() || "";
  const govMerchantCode = process.env.TELANGANA_GOV_MERCHANT_CODE?.trim() || "";
  const govApiKey = process.env.TELANGANA_GOV_API_KEY?.trim() || "";
  const govWebhookSecret = process.env.TELANGANA_GOV_WEBHOOK_SECRET?.trim() || "";
  const govRatesApi = process.env.TELANGANA_GOV_RATES_API_URL?.trim() || "";

  const govGatewayConfigured = Boolean(govGatewayUrl && govMerchantCode && govApiKey && govWebhookSecret);
  const missingGovEnv: string[] = [];
  if (!govGatewayUrl) missingGovEnv.push("TELANGANA_GOV_GATEWAY_URL");
  if (!govMerchantCode) missingGovEnv.push("TELANGANA_GOV_MERCHANT_CODE");
  if (!govApiKey) missingGovEnv.push("TELANGANA_GOV_API_KEY");
  if (!govWebhookSecret) missingGovEnv.push("TELANGANA_GOV_WEBHOOK_SECRET");
  if (!govRatesApi) missingGovEnv.push("TELANGANA_GOV_RATES_API_URL");

  return {
    razorpayConfigured,
    razorpayMode,
    razorpayKeyIdPublic: razorpayConfigured ? keyId : null,
    razorpayWebhookConfigured: Boolean(webhookSecret),
    razorpayRouteConfigured: Boolean(linkedAccountId),
    sellerOnboardingStatus: linkedAccountId
      ? `Razorpay Route Linked Account Active (${linkedAccountId.slice(0, 10)}…)`
      : "Seller KYC / Razorpay Route Linked Account Not Configured (Settlement Pending Approval)",
    govGatewayConfigured,
    govRatesApiConfigured: Boolean(govRatesApi),
    govPortalUrl: OFFICIAL_TELANGANA_PORTAL,
    govStatusLabel: govGatewayConfigured ? "AUTHORIZED" : "Government Gateway Integration Pending",
    missingRazorpayEnv,
    missingGovEnv,
  };
}

export async function listPaymentRecords(filters?: {
  propertyId?: number;
  transferId?: number;
  category?: PaymentCategory;
}): Promise<PaymentRecord[]> {
  const logs = await prisma.auditLog.findMany({
    where: { action: { in: ["PAYMENT_CREATE", "PAYMENT_UPDATE"] } },
    orderBy: { createdAt: "asc" },
  });

  const map = new Map<string, PaymentRecord>();
  for (const log of logs) {
    const parsed = parseJson(log.meta);
    const pid = String(parsed.paymentId || log.target || "").trim();
    if (!pid) continue;
    const ts =
      log.createdAt instanceof Date ? log.createdAt.toISOString() : String(log.createdAt);

    if (log.action === "PAYMENT_CREATE") {
      map.set(pid, {
        paymentId: pid,
        propertyId: Number(parsed.propertyId || 0),
        transferId: parsed.transferId !== undefined ? Number(parsed.transferId) : undefined,
        buyerId: String(parsed.buyerId || ""),
        sellerId: parsed.sellerId ? String(parsed.sellerId) : undefined,
        paymentCategory: parsed.paymentCategory as PaymentCategory,
        amount: Number(parsed.amount || 0),
        currency: "INR",
        gatewayProvider:
          parsed.gatewayProvider === "TELANGANA_BHU_BHARATI"
            ? "TELANGANA_BHU_BHARATI"
            : "RAZORPAY",
        gatewayOrderId: parsed.gatewayOrderId ? String(parsed.gatewayOrderId) : undefined,
        gatewayPaymentId: parsed.gatewayPaymentId ? String(parsed.gatewayPaymentId) : undefined,
        governmentChallanNumber: parsed.governmentChallanNumber
          ? String(parsed.governmentChallanNumber)
          : undefined,
        paymentMethod: parsed.paymentMethod ? String(parsed.paymentMethod) : undefined,
        paymentStatus: (parsed.paymentStatus as PaymentStatus) || "Pending",
        settlementStatus: parsed.settlementStatus as SettlementStatus | undefined,
        settlementTransferId: parsed.settlementTransferId
          ? String(parsed.settlementTransferId)
          : undefined,
        receiptUrl: parsed.receiptUrl ? String(parsed.receiptUrl) : undefined,
        failureReason: parsed.failureReason ? String(parsed.failureReason) : undefined,
        createdAt: ts,
        verifiedAt: parsed.verifiedAt ? String(parsed.verifiedAt) : undefined,
        updatedAt: ts,
      });
    } else if (log.action === "PAYMENT_UPDATE" && map.has(pid)) {
      const prev = map.get(pid)!;
      map.set(pid, {
        ...prev,
        gatewayOrderId: parsed.gatewayOrderId
          ? String(parsed.gatewayOrderId)
          : prev.gatewayOrderId,
        gatewayPaymentId: parsed.gatewayPaymentId
          ? String(parsed.gatewayPaymentId)
          : prev.gatewayPaymentId,
        governmentChallanNumber: parsed.governmentChallanNumber
          ? String(parsed.governmentChallanNumber)
          : prev.governmentChallanNumber,
        paymentMethod: parsed.paymentMethod ? String(parsed.paymentMethod) : prev.paymentMethod,
        paymentStatus: (parsed.paymentStatus as PaymentStatus) || prev.paymentStatus,
        settlementStatus:
          (parsed.settlementStatus as SettlementStatus) || prev.settlementStatus,
        settlementTransferId: parsed.settlementTransferId
          ? String(parsed.settlementTransferId)
          : prev.settlementTransferId,
        receiptUrl: parsed.receiptUrl ? String(parsed.receiptUrl) : prev.receiptUrl,
        failureReason:
          parsed.failureReason !== undefined
            ? String(parsed.failureReason || "")
            : prev.failureReason,
        verifiedAt: parsed.verifiedAt ? String(parsed.verifiedAt) : prev.verifiedAt,
        updatedAt: ts,
      });
    }
  }

  let list = Array.from(map.values()).reverse();
  if (filters?.propertyId) list = list.filter((p) => p.propertyId === filters.propertyId);
  if (filters?.transferId) list = list.filter((p) => p.transferId === filters.transferId);
  if (filters?.category) list = list.filter((p) => p.paymentCategory === filters.category);
  return list;
}

export async function createPaymentRecord(
  record: Omit<PaymentRecord, "createdAt" | "updatedAt">
): Promise<PaymentRecord> {
  await prisma.auditLog.create({
    data: {
      actor: record.buyerId.toLowerCase(),
      action: "PAYMENT_CREATE",
      target: record.paymentId,
      meta: JSON.stringify(record),
    },
  });
  const all = await listPaymentRecords({ propertyId: record.propertyId });
  return all.find((r) => r.paymentId === record.paymentId)!;
}

export async function updatePaymentRecord(
  paymentId: string,
  patch: Partial<PaymentRecord>,
  actor = "PAYMENT_GATEWAY"
): Promise<PaymentRecord | null> {
  await prisma.auditLog.create({
    data: {
      actor,
      action: "PAYMENT_UPDATE",
      target: paymentId,
      meta: JSON.stringify({ paymentId, ...patch }),
    },
  });
  const all = await listPaymentRecords();
  return all.find((r) => r.paymentId === paymentId) ?? null;
}

export async function findPaymentByGatewayOrder(orderId: string): Promise<PaymentRecord | null> {
  const all = await listPaymentRecords();
  return all.find((p) => p.gatewayOrderId === orderId) ?? null;
}

export async function findPaymentById(paymentId: string): Promise<PaymentRecord | null> {
  const all = await listPaymentRecords();
  return all.find((p) => p.paymentId === paymentId) ?? null;
}

export async function hasDuplicatePayment(
  propertyId: number,
  category: PaymentCategory,
  transferId?: number
): Promise<PaymentRecord | null> {
  const list = await listPaymentRecords({ propertyId, category, transferId });
  return (
    list.find(
      (p) =>
        p.paymentStatus === "Pending" ||
        p.paymentStatus === "Processing" ||
        p.paymentStatus === "Successful"
    ) ?? null
  );
}

export async function isWebhookProcessed(eventKey: string): Promise<boolean> {
  const row = await prisma.auditLog.findFirst({
    where: { action: "PAYMENT_WEBHOOK_SEEN", target: eventKey },
  });
  return Boolean(row);
}

export async function markWebhookProcessed(eventKey: string, provider: string) {
  await prisma.auditLog.create({
    data: {
      actor: provider,
      action: "PAYMENT_WEBHOOK_SEEN",
      target: eventKey,
    },
  });
}

export async function getAgreedSaleTerms(
  propertyId: number,
  transferId?: number
): Promise<AgreedSaleTerms | null> {
  const logs = await prisma.auditLog.findMany({
    where: { action: "AGREED_SALE_CONFIRM", target: String(propertyId) },
    orderBy: { createdAt: "desc" },
  });
  for (const log of logs) {
    const parsed = parseJson(log.meta);
    if (transferId && parsed.transferId && Number(parsed.transferId) !== transferId) continue;
    return {
      propertyId,
      transferId: parsed.transferId ? Number(parsed.transferId) : undefined,
      sellerWallet: String(parsed.sellerWallet || ""),
      buyerWallet: String(parsed.buyerWallet || ""),
      agreedAmountInr: Number(parsed.agreedAmountInr || 0),
      sellerConfirmed: Boolean(parsed.sellerConfirmed),
      buyerConfirmed: Boolean(parsed.buyerConfirmed),
      updatedAt:
        log.createdAt instanceof Date ? log.createdAt.toISOString() : String(log.createdAt),
    };
  }
  return null;
}

export async function saveAgreedSaleTerms(terms: Omit<AgreedSaleTerms, "updatedAt">) {
  await prisma.auditLog.create({
    data: {
      actor: terms.buyerWallet.toLowerCase(),
      action: "AGREED_SALE_CONFIRM",
      target: String(terms.propertyId),
      meta: JSON.stringify(terms),
    },
  });
  return getAgreedSaleTerms(terms.propertyId, terms.transferId);
}

export async function reconcilePayments(propertyId: number, transferId?: number) {
  const [records, agreedTerms] = await Promise.all([
    listPaymentRecords({ propertyId, transferId }),
    getAgreedSaleTerms(propertyId, transferId),
  ]);
  const sellerPayments = records.filter((r) => r.paymentCategory === "SELLER_PURCHASE");
  const govPayments = records.filter((r) => r.paymentCategory === "GOV_REGISTRATION");

  const verifiedSellerPayment = sellerPayments.find((p) => p.paymentStatus === "Successful") ?? null;
  const verifiedGovPayment = govPayments.find((p) => p.paymentStatus === "Successful") ?? null;

  return {
    propertyId,
    transferId,
    agreedTerms,
    sellerPayments,
    govPayments,
    sellerPaymentVerified: Boolean(verifiedSellerPayment),
    govPaymentVerified: Boolean(verifiedGovPayment),
    bothVerified: Boolean(verifiedSellerPayment && verifiedGovPayment),
    latestSellerPayment: sellerPayments[0] ?? null,
    latestGovPayment: govPayments[0] ?? null,
  };
}

export async function fetchVerifiedTelanganaFees(params: {
  propertyId: number;
  agreedAmountInr: number;
  district?: string;
}): Promise<GovFeeBreakdown> {
  const ratesApiUrl = process.env.TELANGANA_GOV_RATES_API_URL?.trim();
  const govApiKey = process.env.TELANGANA_GOV_API_KEY?.trim();

  if (!ratesApiUrl || !govApiKey) {
    return {
      ratesVerified: false,
      status: "GOVERNMENT_GATEWAY_INTEGRATION_PENDING",
      portalUrl: OFFICIAL_TELANGANA_PORTAL,
      stampDuty: null,
      transferDuty: null,
      registrationFee: null,
      userCharges: null,
      totalPayable: null,
      sourceLabel: "Government Gateway Integration Pending",
      missingRequirements: [
        "TELANGANA_GOV_RATES_API_URL",
        "TELANGANA_GOV_GATEWAY_URL",
        "TELANGANA_GOV_MERCHANT_CODE",
        "TELANGANA_GOV_API_KEY",
        "TELANGANA_GOV_WEBHOOK_SECRET",
      ],
    };
  }

  const res = await fetch(ratesApiUrl, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${govApiKey}`,
    },
    body: JSON.stringify(params),
  });
  if (!res.ok) {
    throw new Error(`Official Telangana Bhu Bharati Rates API returned HTTP ${res.status}`);
  }
  const data = (await res.json()) as {
    stampDuty: number;
    transferDuty: number;
    registrationFee: number;
    userCharges: number;
    totalPayable: number;
    sourceLabel?: string;
  };
  return {
    ratesVerified: true,
    status: "VERIFIED_OFFICIAL_RATES",
    portalUrl: OFFICIAL_TELANGANA_PORTAL,
    stampDuty: data.stampDuty,
    transferDuty: data.transferDuty,
    registrationFee: data.registrationFee,
    userCharges: data.userCharges,
    totalPayable: data.totalPayable,
    sourceLabel: data.sourceLabel || "Official Telangana Bhu Bharati / IGRS API",
    missingRequirements: [],
  };
}

export function verifyHmacSha256TimingSafe(
  payload: string,
  signatureHex: string,
  secret: string
): boolean {
  if (!signatureHex || !secret) return false;
  const expected = crypto.createHmac("sha256", secret).update(payload).digest("hex");
  const sigBuf = Buffer.from(signatureHex.trim(), "utf8");
  const expBuf = Buffer.from(expected, "utf8");
  if (sigBuf.length !== expBuf.length) return false;
  return crypto.timingSafeEqual(sigBuf, expBuf);
}

export function newPaymentId(prefix: "SPAY" | "GPAY"): string {
  return `${prefix}-${Date.now()}-${crypto.randomBytes(3).toString("hex").toUpperCase()}`;
}
