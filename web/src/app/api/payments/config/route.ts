import { NextRequest } from "next/server";
import { ok, fail } from "@/lib/api-utils";
import { ensureSeeded } from "@/lib/seed";
import {
  getPaymentGatewayStatus,
  listPaymentRecords,
  reconcilePayments,
} from "@/lib/payment-store";

export async function GET(req: NextRequest) {
  try {
    await ensureSeeded();
    const { searchParams } = new URL(req.url);
    const parcelIdRaw = searchParams.get("parcelId");
    const transferIdRaw = searchParams.get("transferId");

    const propertyId = parcelIdRaw ? Number(parcelIdRaw) : undefined;
    const transferId = transferIdRaw ? Number(transferIdRaw) : undefined;

    const gatewayStatus = getPaymentGatewayStatus();

    if (propertyId && Number.isFinite(propertyId)) {
      const reconciliation = await reconcilePayments(propertyId, transferId);
      return ok({ gatewayStatus, reconciliation });
    }

    const records = await listPaymentRecords();
    return ok({ gatewayStatus, records });
  } catch (e) {
    return fail(e instanceof Error ? e.message : "Failed to load payment status", 500);
  }
}
