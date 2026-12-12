import { NextRequest } from "next/server";
import { ok, fail } from "@/lib/api-utils";
import { ensureSeeded } from "@/lib/seed";
import {
  findPaymentByGatewayOrder,
  updatePaymentRecord,
  verifyHmacSha256TimingSafe,
} from "@/lib/payment-store";
import { logAudit } from "@/lib/audit";

export async function POST(req: NextRequest) {
  try {
    await ensureSeeded();
    const body = await req.json();
    const orderId = String(body.razorpay_order_id || "").trim();
    const paymentId = String(body.razorpay_payment_id || "").trim();
    const signature = String(body.razorpay_signature || "").trim();

    if (!orderId || !paymentId || !signature) {
      return fail("razorpay_order_id, razorpay_payment_id, and razorpay_signature are required");
    }

    const keyId = process.env.RAZORPAY_KEY_ID?.trim();
    const keySecret = process.env.RAZORPAY_KEY_SECRET?.trim();
    if (!keyId || !keySecret) {
      return fail("Razorpay server secrets missing", 503);
    }

    const record = await findPaymentByGatewayOrder(orderId);
    if (!record) return fail(`No payment record matches order ${orderId}`, 404);

    // 1. Server-side HMAC-SHA256 signature verification
    const sigValid = verifyHmacSha256TimingSafe(`${orderId}|${paymentId}`, signature, keySecret);
    if (!sigValid) {
      await updatePaymentRecord(
        record.paymentId,
        {
          gatewayPaymentId: paymentId,
          paymentStatus: "Failed",
          failureReason: "Invalid Razorpay checkout HMAC signature",
        },
        "RAZORPAY_VERIFY"
      );
      return fail("Payment signature verification failed", 400);
    }

    // 2. Fetch authentic payment status from Razorpay REST API (never trust frontend alone)
    const basicAuth = Buffer.from(`${keyId}:${keySecret}`).toString("base64");
    const rzpRes = await fetch(`https://api.razorpay.com/v1/payments/${encodeURIComponent(paymentId)}`, {
      headers: { Authorization: `Basic ${basicAuth}` },
    });
    if (!rzpRes.ok) {
      return fail(`Razorpay Payment lookup failed (HTTP ${rzpRes.status})`, 502);
    }
    const rzpPayment = (await rzpRes.json()) as {
      id: string;
      status: string;
      method?: string;
      order_id?: string;
      amount?: number;
      error_description?: string;
    };

    if (rzpPayment.order_id && rzpPayment.order_id !== orderId) {
      return fail("Order ID mismatch reported by Razorpay API", 400);
    }

    if (rzpPayment.status === "failed") {
      const updatedFail = await updatePaymentRecord(
        record.paymentId,
        {
          gatewayPaymentId: paymentId,
          paymentMethod: rzpPayment.method,
          paymentStatus: "Failed",
          failureReason: rzpPayment.error_description || "Payment failed at gateway",
        },
        "RAZORPAY_VERIFY"
      );
      return ok(updatedFail);
    }

    // Per security rule: checkout callback verification moves record to Processing until verified Webhook confirms capture!
    const nextStatus = record.paymentStatus === "Successful" ? "Successful" : "Processing";
    const updated = await updatePaymentRecord(
      record.paymentId,
      {
        gatewayPaymentId: paymentId,
        paymentMethod: rzpPayment.method || "checkout",
        paymentStatus: nextStatus,
        failureReason: "",
      },
      "RAZORPAY_VERIFY"
    );
    await logAudit(
      record.buyerId,
      "SELLER_PAYMENT_SIG_VERIFIED",
      record.paymentId,
      JSON.stringify({ orderId, paymentId, gatewayStatus: rzpPayment.status })
    );

    return ok({
      record: updated,
      gatewayReportedStatus: rzpPayment.status,
      note:
        nextStatus === "Processing"
          ? "Signature verified with Razorpay API. Awaiting verified Razorpay Webhook (payment.captured) before marking Successful."
          : "Webhook already confirmed payment Successful.",
    });
  } catch (e) {
    return fail(e instanceof Error ? e.message : "Payment signature check failed", 500);
  }
}
