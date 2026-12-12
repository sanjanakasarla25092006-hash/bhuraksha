import { NextRequest } from "next/server";
import { ok, fail } from "@/lib/api-utils";
import { ensureSeeded, mergeParcelWithMeta } from "@/lib/seed";
import { saveAgreedSaleTerms } from "@/lib/payment-store";

export async function POST(req: NextRequest) {
  try {
    await ensureSeeded();
    const body = await req.json();
    const propertyId = Number(body.propertyId);
    const transferId = body.transferId ? Number(body.transferId) : undefined;
    const agreedAmountInr = Number(body.agreedAmountInr || 0);
    const sellerWallet = String(body.sellerWallet || "").trim();
    const buyerWallet = String(body.buyerWallet || "").trim();

    if (!propertyId || !Number.isFinite(agreedAmountInr) || agreedAmountInr <= 0) {
      return fail("Valid propertyId and positive agreedAmountInr are required");
    }

    const parcel = await mergeParcelWithMeta(propertyId);
    if (!parcel) return fail("Property parcel not found", 404);

    const saved = await saveAgreedSaleTerms({
      propertyId,
      transferId,
      sellerWallet: sellerWallet || parcel.owner,
      buyerWallet: buyerWallet || parcel.owner,
      agreedAmountInr: Math.round(agreedAmountInr),
      sellerConfirmed: Boolean(body.sellerConfirmed ?? true),
      buyerConfirmed: Boolean(body.buyerConfirmed ?? true),
    });

    return ok(saved);
  } catch (e) {
    return fail(e instanceof Error ? e.message : "Failed to confirm agreed amount", 500);
  }
}
