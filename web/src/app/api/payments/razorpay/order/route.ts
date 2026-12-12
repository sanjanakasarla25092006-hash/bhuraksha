import { NextRequest } from "next/server";
import { ok, fail } from "@/lib/api-utils";
import { ensureSeeded, mergeParcelWithMeta } from "@/lib/seed";
import {
  createPaymentRecord,
  getAgreedSaleTerms,
  getPaymentGatewayStatus,
  hasDuplicatePayment,
  newPaymentId,
} from "@/lib/payment-store";

export async function POST(req: NextRequest) {
  try {
    await ensureSeeded();
    const body = await req.json();
    const propertyId = Number(body.propertyId);
    const transferId = body.transferId ? Number(body.transferId) : undefined;
    const buyerId = String(body.buyerId || "").trim();
    const sellerId = String(body.sellerId || "").trim();
    const requestedAmountInr = Number(body.amountInr || 0);
    const sellerLinkedAccountId = String(
      body.sellerLinkedAccountId || process.env.RAZORPAY_SELLER_LINKED_ACCOUNT_ID || ""
    ).trim();

    if (!propertyId || !buyerId) {
      return fail("propertyId and buyerId are required");
    }

    const gw = getPaymentGatewayStatus();
    if (!gw.razorpayConfigured) {
      return fail(
        `Razorpay gateway credentials are not configured on the server (${gw.missingRazorpayEnv.join(
          ", "
        )}). Order cannot be created without real credentials.`,
        503
      );
    }

    const parcel = await mergeParcelWithMeta(propertyId);
    if (!parcel) return fail("Property not found", 404);

    const agreedTerms = await getAgreedSaleTerms(propertyId, transferId);
    const amountInr =
      agreedTerms?.agreedAmountInr && agreedTerms.agreedAmountInr > 0
        ? agreedTerms.agreedAmountInr
        : Math.round(requestedAmountInr);

    if (!amountInr || amountInr <= 0) {
      return fail("Confirm agreed sale amount (INR) before initiating payment");
    }

    const duplicate = await hasDuplicatePayment(propertyId, "SELLER_PURCHASE", transferId);
    if (duplicate) {
      return fail(
        `Duplicate seller payment blocked: Payment ${duplicate.paymentId} is already ${duplicate.paymentStatus}.`,
        409
      );
    }

    const paymentId = newPaymentId("SPAY");
    const amountInPaise = Math.round(amountInr * 100);

    const keyId = process.env.RAZORPAY_KEY_ID!.trim();
    const keySecret = process.env.RAZORPAY_KEY_SECRET!.trim();
    const basicAuth = Buffer.from(`${keyId}:${keySecret}`).toString("base64");

    const orderPayload: Record<string, unknown> = {
      amount: amountInPaise,
      currency: "INR",
      receipt: paymentId,
      notes: {
        paymentId,
        propertyId: String(propertyId),
        transferId: transferId ? String(transferId) : "",
        buyerId,
        sellerId: sellerId || parcel.owner,
        category: "SELLER_PURCHASE",
      },
    };

    if (sellerLinkedAccountId && sellerLinkedAccountId.startsWith("acc_")) {
      orderPayload.transfers = [
        {
          account: sellerLinkedAccountId,
          amount: amountInPaise,
          currency: "INR",
          notes: { propertyId: String(propertyId), sellerId: sellerId || parcel.owner },
          on_hold: 0,
        },
      ];
    }

    const rzpRes = await fetch("https://api.razorpay.com/v1/orders", {
      method: "POST",
      headers: {
        Authorization: `Basic ${basicAuth}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(orderPayload),
    });

    const rzpJson = (await rzpRes.json()) as {
      id?: string;
      error?: { description?: string; code?: string };
    };
    if (!rzpRes.ok || !rzpJson.id) {
      return fail(
        `Razorpay Order API failed: ${rzpJson.error?.description || `HTTP ${rzpRes.status}`}`,
        502
      );
    }

    const record = await createPaymentRecord({
      paymentId,
      propertyId,
      transferId,
      buyerId,
      sellerId: sellerId || parcel.owner,
      paymentCategory: "SELLER_PURCHASE",
      amount: amountInr,
      currency: "INR",
      gatewayProvider: "RAZORPAY",
      gatewayOrderId: rzpJson.id,
      paymentStatus: "Pending",
      settlementStatus: sellerLinkedAccountId
        ? "RouteTransferInitiated"
        : "CollectedByGateway_SettlementPending",
    });

    return ok({
      record,
      checkout: {
        keyId,
        orderId: rzpJson.id,
        amountPaise: amountInPaise,
        currency: "INR",
        mode: gw.razorpayMode,
        routeTransferConfigured: Boolean(sellerLinkedAccountId && sellerLinkedAccountId.startsWith("acc_")),
      },
    });
  } catch (e) {
    return fail(e instanceof Error ? e.message : "Failed to create Razorpay order", 500);
  }
}
