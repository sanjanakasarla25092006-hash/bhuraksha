import { NextRequest } from "next/server";
import { ensureSeeded } from "@/lib/seed";
import { fail } from "@/lib/api-utils";
import { generateCertificateHtml } from "@/lib/certificate";

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    await ensureSeeded();
    const { id } = await params;
    const parcelId = parseInt(id, 10);
    const origin = process.env.NEXT_PUBLIC_APP_URL || req.nextUrl.origin;
    const html = await generateCertificateHtml(parcelId, origin);
    if (!html) return fail("Parcel not found", 404);
    return new Response(html, {
      headers: { "Content-Type": "text/html; charset=utf-8" },
    });
  } catch (e) {
    return fail(e instanceof Error ? e.message : "Certificate generation failed", 500);
  }
}
