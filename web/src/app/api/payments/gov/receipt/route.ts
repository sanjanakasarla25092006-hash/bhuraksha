import { NextRequest } from "next/server";
import { ok, fail } from "@/lib/api-utils";
import { ensureSeeded } from "@/lib/seed";
import { findPaymentById, OFFICIAL_TELANGANA_PORTAL } from "@/lib/payment-store";

export async function GET(req: NextRequest) {
  try {
    await ensureSeeded();
    const { searchParams } = new URL(req.url);
    const paymentId = searchParams.get("paymentId")?.trim() || "";
    if (!paymentId) return fail("paymentId is required");

    const record = await findPaymentById(paymentId);
    if (!record || record.paymentCategory !== "GOV_REGISTRATION") {
      return fail("Government payment record not found", 404);
    }

    if (
      record.paymentStatus !== "Successful" ||
      !record.governmentChallanNumber ||
      !record.receiptUrl
    ) {
      return fail(
        `No genuine official government receipt available yet (status: ${record.paymentStatus}). Official portal: ${OFFICIAL_TELANGANA_PORTAL}`,
        409
      );
    }

    return ok({
      paymentId: record.paymentId,
      challanNumber: record.governmentChallanNumber,
      gatewayPaymentId: record.gatewayPaymentId,
      amount: record.amount,
      currency: record.currency,
      verifiedAt: record.verifiedAt,
      officialReceiptUrl: record.receiptUrl,
    });
  } catch (e) {
    return fail(e instanceof Error ? e.message : "Receipt lookup failed", 500);
  }
}
