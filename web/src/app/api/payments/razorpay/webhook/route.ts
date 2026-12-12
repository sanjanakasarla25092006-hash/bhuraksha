import { NextRequest } from "next/server";
import { ok, fail } from "@/lib/api-utils";
import { ensureSeeded } from "@/lib/seed";
import {
  findPaymentByGatewayOrder,
  isWebhookProcessed,
  markWebhookProcessed,
  updatePaymentRecord,
  verifyHmacSha256TimingSafe,
} from "@/lib/payment-store";

export async function POST(req: NextRequest) {
  try {
    await ensureSeeded();
    const webhookSecret = process.env.RAZORPAY_WEBHOOK_SECRET?.trim();
    if (!webhookSecret) {
      return fail("RAZORPAY_WEBHOOK_SECRET is not configured on the server", 503);
    }

    const signature = req.headers.get("x-razorpay-signature") || "";
    const rawBody = await req.text();
    if (!verifyHmacSha256TimingSafe(rawBody, signature, webhookSecret)) {
      return fail("Invalid Razorpay webhook signature", 401);
    }

    const payload = JSON.parse(rawBody) as {
      event: string;
      payload?: {
        payment?: {
          entity?: {
            id?: string;
            order_id?: string;
            method?: string;
            error_description?: string;
          };
        };
        order?: { entity?: { id?: string } };
        transfer?: { entity?: { id?: string; source?: string; status?: string } };
      };
    };

    const eventType = payload.event || "unknown";
    const paymentEnt = payload.payload?.payment?.entity;
    const orderId = paymentEnt?.order_id || payload.payload?.order?.entity?.id || "";
    const gatewayPaymentId = paymentEnt?.id || payload.payload?.transfer?.entity?.source || "";

    const eventKey =
      req.headers.get("x-razorpay-event-id") ||
      `${eventType}:${orderId || gatewayPaymentId}:${payload.payload?.transfer?.entity?.id || ""}`;

    if (await isWebhookProcessed(eventKey)) {
      return ok({ duplicateIgnored: true, eventKey });
    }

    if (!orderId) {
      await markWebhookProcessed(eventKey, "RAZORPAY_WEBHOOK");
      return ok({ ignored: true, reason: "No order_id in event payload" });
    }

    const record = await findPaymentByGatewayOrder(orderId);
    if (!record) {
      return fail(`Order ${orderId} not found`, 404);
    }

    const nowIso = new Date().toISOString();
    if (eventType === "payment.captured" || eventType === "order.paid") {
      await updatePaymentRecord(
        record.paymentId,
        {
          gatewayPaymentId: gatewayPaymentId || record.gatewayPaymentId,
          paymentMethod: paymentEnt?.method || record.paymentMethod,
          paymentStatus: "Successful",
          verifiedAt: nowIso,
          settlementStatus:
            record.settlementStatus === "RouteTransferInitiated"
              ? "RouteTransferInitiated"
              : "CollectedByGateway_SettlementPending",
        },
        "RAZORPAY_WEBHOOK"
      );
    } else if (eventType === "payment.failed") {
      await updatePaymentRecord(
        record.paymentId,
        {
          gatewayPaymentId: gatewayPaymentId || record.gatewayPaymentId,
          paymentMethod: paymentEnt?.method || record.paymentMethod,
          paymentStatus: "Failed",
          failureReason: paymentEnt?.error_description || "Payment failed in webhook event",
        },
        "RAZORPAY_WEBHOOK"
      );
    } else if (eventType === "refund.processed" || eventType === "payment.refunded") {
      await updatePaymentRecord(
        record.paymentId,
        {
          paymentStatus: "Refunded",
          verifiedAt: nowIso,
        },
        "RAZORPAY_WEBHOOK"
      );
    } else if (eventType === "transfer.settled") {
      await updatePaymentRecord(
        record.paymentId,
        {
          settlementStatus: "SettledToSeller",
          settlementTransferId: payload.payload?.transfer?.entity?.id,
        },
        "RAZORPAY_WEBHOOK"
      );
    }

    await markWebhookProcessed(eventKey, "RAZORPAY_WEBHOOK");
    return ok({ processed: true, eventType, paymentId: record.paymentId });
  } catch (e) {
    return fail(e instanceof Error ? e.message : "Webhook processing error", 500);
  }
}
