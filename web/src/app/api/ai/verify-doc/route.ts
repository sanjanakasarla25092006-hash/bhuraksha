import { NextRequest } from "next/server";
import { ok, fail } from "@/lib/api-utils";
import { buildAiReport } from "@/lib/fraud";
import { prisma } from "@/lib/db";
import { getParcel } from "@/lib/chain";
import { ensureSeeded } from "@/lib/seed";

export async function POST(req: NextRequest) {
  try {
    await ensureSeeded();
    const body = await req.json();
    const { documentId, url, sha256: providedSha256, parcelId, forensics } = body as {
      documentId?: string;
      url?: string;
      sha256?: string;
      parcelId?: number;
      forensics?: Parameters<typeof buildAiReport>[2];
    };

    let sha256Value: string | undefined = providedSha256;
    let docParcelId = parcelId;

    if (documentId) {
      const doc = await prisma.document.findUnique({ where: { id: documentId } });
      if (!doc && !sha256Value) return fail("Document not found", 404);
      if (doc) {
        sha256Value = doc.sha256;
        docParcelId = doc.parcelId;
      }
    } else if (url && !sha256Value) {
      const doc = await prisma.document.findFirst({ where: { storageUrl: url } });
      sha256Value = doc?.sha256;
      docParcelId = doc?.parcelId ?? parcelId;
    } else if (!sha256Value) {
      return fail("documentId, url, or sha256 required");
    }

    if (!sha256Value) return fail("Could not resolve document hash");

    let onChainHash: string | null = null;
    if (docParcelId) {
      const parcel = await getParcel(docParcelId);
      onChainHash = parcel?.documentHash ?? null;
    }

    const report = await buildAiReport(sha256Value, onChainHash, forensics ?? null);

    if (documentId) {
      await prisma.document.update({
        where: { id: documentId },
        data: { aiReport: JSON.stringify(report) },
      });
    }

    return ok(report);
  } catch (e) {
    return fail(e instanceof Error ? e.message : "AI verification failed", 500);
  }
}
