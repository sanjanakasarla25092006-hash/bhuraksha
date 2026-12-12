import { NextRequest } from "next/server";
import { ok, fail } from "@/lib/api-utils";
import { ensureSeeded, mergeParcelWithMeta } from "@/lib/seed";
import {
  createPaymentRecord,
  fetchVerifiedTelanganaFees,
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
    if (!propertyId || !buyerId) return fail("propertyId and buyerId are required");

    const gw = getPaymentGatewayStatus();
    if (!gw.govGatewayConfigured) {
      return fail(
        `Government Gateway Integration Pending (${gw.missingGovEnv.join(
          ", "
        )} missing). Government fees are never routed through private merchant wallets. Visit ${
          gw.govPortalUrl
        } directly until official integration is authorized.`,
        503
      );
    }

    const parcel = await mergeParcelWithMeta(propertyId);
    if (!parcel) return fail("Property not found", 404);

    const duplicate = await hasDuplicatePayment(propertyId, "GOV_REGISTRATION", transferId);
    if (duplicate) {
      return fail(
        `Duplicate government fee payment blocked: ${duplicate.paymentId} is already ${duplicate.paymentStatus}.`,
        409
      );
    }

    const agreedTerms = await getAgreedSaleTerms(propertyId, transferId);
    const fees = await fetchVerifiedTelanganaFees({
      propertyId,
      agreedAmountInr: agreedTerms?.agreedAmountInr || Number(body.agreedAmountInr || 0),
      district: parcel.district,
    });
    if (!fees.ratesVerified || !fees.totalPayable || fees.totalPayable <= 0) {
      return fail(
        "Official Telangana Bhu Bharati valuation & fee rates are not verified. Cannot initiate treasury challan.",
        412
      );
    }

    const paymentId = newPaymentId("GPAY");
    const govUrl = process.env.TELANGANA_GOV_GATEWAY_URL!.trim();
    const merchantCode = process.env.TELANGANA_GOV_MERCHANT_CODE!.trim();
    const apiKey = process.env.TELANGANA_GOV_API_KEY!.trim();

    const govRes = await fetch(govUrl, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        merchantCode,
        paymentId,
        propertyId,
        surveyNumber: parcel.surveyNumber,
        district: parcel.district,
        buyerId,
        stampDuty: fees.stampDuty,
        transferDuty: fees.transferDuty,
        registrationFee: fees.registrationFee,
        userCharges: fees.userCharges,
        totalPayable: fees.totalPayable,
        currency: "INR",
      }),
    });

    const govJson = (await govRes.json()) as {
      orderId?: string;
      redirectUrl?: string;
      message?: string;
    };
    if (!govRes.ok || !govJson.orderId) {
      return fail(
        `Authorized Government Gateway rejected initiation: ${
          govJson.message || `HTTP ${govRes.status}`
        }`,
        502
      );
    }

    const record = await createPaymentRecord({
      paymentId,
      propertyId,
      transferId,
      buyerId,
      paymentCategory: "GOV_REGISTRATION",
      amount: fees.totalPayable,
      currency: "INR",
      gatewayProvider: "TELANGANA_BHU_BHARATI",
      gatewayOrderId: govJson.orderId,
      paymentStatus: "Pending",
    });

    return ok({
      record,
      redirectUrl: govJson.redirectUrl || gw.govPortalUrl,
      feeBreakdown: fees,
    });
  } catch (e) {
    return fail(e instanceof Error ? e.message : "Failed to initiate government payment", 500);
  }
}
