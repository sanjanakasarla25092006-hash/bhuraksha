import { NextRequest } from "next/server";
import { ok, fail } from "@/lib/api-utils";
import { ensureSeeded, mergeParcelWithMeta } from "@/lib/seed";
import { fetchVerifiedTelanganaFees, getAgreedSaleTerms } from "@/lib/payment-store";

export async function POST(req: NextRequest) {
  try {
    await ensureSeeded();
    const body = await req.json();
    const propertyId = Number(body.propertyId);
    const transferId = body.transferId ? Number(body.transferId) : undefined;
    if (!propertyId) return fail("propertyId is required");

    const parcel = await mergeParcelWithMeta(propertyId);
    if (!parcel) return fail("Property parcel not found", 404);

    const agreedTerms = await getAgreedSaleTerms(propertyId, transferId);
    const agreedAmountInr =
      agreedTerms?.agreedAmountInr || Number(body.agreedAmountInr || 0);

    const breakdown = await fetchVerifiedTelanganaFees({
      propertyId,
      agreedAmountInr,
      district: parcel.district,
    });

    return ok(breakdown);
  } catch (e) {
    return fail(e instanceof Error ? e.message : "Government rate lookup failed", 500);
  }
}
