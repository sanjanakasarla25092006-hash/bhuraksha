import { NextRequest } from "next/server";
import { ok, fail } from "@/lib/api-utils";
import { ensureSeeded } from "@/lib/seed";
import {
  findPaymentByGatewayOrder,
  findPaymentById,
  isWebhookProcessed,
  markWebhookProcessed,
  updatePaymentRecord,
  verifyHmacSha256TimingSafe,
} from "@/lib/payment-store";

export async function POST(req: NextRequest) {
  try {
    await ensureSeeded();
    const govWebhookSecret = process.env.TELANGANA_GOV_WEBHOOK_SECRET?.trim();
    if (!govWebhookSecret) {
      return fail("TELANGANA_GOV_WEBHOOK_SECRET is not configured on the server", 503);
    }

    const signature = req.headers.get("x-gov-signature") || "";
    const rawBody = await req.text();
    if (!verifyHmacSha256TimingSafe(rawBody, signature, govWebhookSecret)) {
      return fail("Invalid Telangana Government gateway signature", 401);
    }

    const payload = JSON.parse(rawBody) as {
      eventId?: string;
      paymentId?: string;
      gatewayOrderId?: string;
      gatewayPaymentId?: string;
      challanNumber?: string;
      amount?: number;
      status?: "SUCCESS" | "FAILED" | "REFUNDED";
      receiptUrl?: string;
      failureReason?: string;
    };

    const eventKey =
      payload.eventId ||
      `gov:${payload.gatewayOrderId || payload.paymentId}:${payload.status || "unknown"}`;

    if (await isWebhookProcessed(eventKey)) {
      return ok({ duplicateIgnored: true, eventKey });
    }

    const record = payload.paymentId
      ? await findPaymentById(payload.paymentId)
      : payload.gatewayOrderId
      ? await findPaymentByGatewayOrder(payload.gatewayOrderId)
      : null;

    if (!record || record.paymentCategory !== "GOV_REGISTRATION") {
      return fail("Matching GOV_REGISTRATION payment record not found", 404);
    }

    const mappedStatus =
      payload.status === "SUCCESS"
        ? "Successful"
        : payload.status === "REFUNDED"
        ? "Refunded"
        : "Failed";

    const updated = await updatePaymentRecord(
      record.paymentId,
      {
        gatewayPaymentId: payload.gatewayPaymentId || record.gatewayPaymentId,
        governmentChallanNumber: payload.challanNumber || record.governmentChallanNumber,
        receiptUrl: payload.receiptUrl || record.receiptUrl,
        paymentStatus: mappedStatus,
        failureReason: payload.failureReason || "",
        verifiedAt: mappedStatus === "Successful" ? new Date().toISOString() : undefined,
      },
      "TELANGANA_GOV_WEBHOOK"
    );

    await markWebhookProcessed(eventKey, "TELANGANA_BHU_BHARATI");
    return ok({ processed: true, record: updated });
  } catch (e) {
    return fail(e instanceof Error ? e.message : "Government gateway callback failed", 500);
  }
}
