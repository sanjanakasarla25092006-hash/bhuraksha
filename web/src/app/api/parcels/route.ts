import { NextRequest } from "next/server";
import { ok, fail } from "@/lib/api-utils";
import { prisma } from "@/lib/db";
import { ensureSeeded } from "@/lib/seed";
import type { Parcel, ParcelStatus } from "@/lib/types";

export async function GET(req: NextRequest) {
  try {
    await ensureSeeded();
    const { searchParams } = new URL(req.url);
    const q = searchParams.get("q")?.toLowerCase();
    const owner = searchParams.get("owner")?.toLowerCase();
    const district = searchParams.get("district")?.toLowerCase();

    const [metas, simParcels] = await Promise.all([
      prisma.parcelMeta.findMany(),
      prisma.simParcel.findMany(),
    ]);

    const metaMap = new Map(metas.map((m) => [m.id, m]));
    const simMap = new Map(simParcels.map((sp) => [sp.id, sp]));
    const allParcelIds = Array.from(
      new Set([...metas.map((m) => m.id), ...simParcels.map((sp) => sp.id)])
    );

    const parcels: Parcel[] = [];

    for (const id of allParcelIds) {
      const meta = metaMap.get(id);
      const chain = simMap.get(id);
      if (!chain && !meta) continue;
      const merged: Parcel = {
        id,
        surveyNumber: chain?.surveyNumber ?? meta?.surveyNumber ?? "",
        district: chain?.district ?? meta?.district ?? "",
        geo: chain?.geo ?? `${meta?.lat},${meta?.lng}`,
        area: chain?.area ?? meta?.area ?? 0,
        documentHash: chain?.documentHash ?? "0x0",
        registeredAt: chain?.registeredAt ?? 0,
        status: (chain?.status ?? "Active") as ParcelStatus,
        owner: chain?.ownerWallet ?? meta?.ownerWallet ?? "",
        ulpin: meta?.ulpin ?? undefined,
      };
      if (owner && merged.owner.toLowerCase() !== owner) continue;
      if (district && !merged.district.toLowerCase().includes(district)) continue;
      if (q) {
        const hay = `${merged.surveyNumber} ${merged.district} ${merged.ulpin ?? ""}`.toLowerCase();
        if (!hay.includes(q)) continue;
      }
      parcels.push(merged);
    }

    return ok(parcels);
  } catch (e) {
    return fail(e instanceof Error ? e.message : "Failed to list parcels", 500);
  }
}

export async function POST(req: NextRequest) {
  try {
    await ensureSeeded();
    const body = await req.json();
    const { parcelId, surveyNumber, district, addressText, lat, lng, area, ownerWallet, docUrl, sha256: docHash } = body;

    const meta = await prisma.parcelMeta.upsert({
      where: { id: parcelId },
      create: {
        id: parcelId,
        surveyNumber,
        district,
        addressText,
        lat,
        lng,
        area,
        ownerWallet: ownerWallet.toLowerCase(),
      },
      update: { surveyNumber, district, addressText, lat, lng, area, ownerWallet: ownerWallet.toLowerCase() },
    });

    if (docUrl && docHash) {
      const doc = await prisma.document.create({
        data: {
          parcelId,
          storageUrl: docUrl,
          sha256: docHash,
          uploadedBy: ownerWallet,
        },
      });
      await prisma.parcelMeta.update({ where: { id: parcelId }, data: { currentDocId: doc.id } });
    }

    return ok(meta);
  } catch (e) {
    return fail(e instanceof Error ? e.message : "Failed to create parcel meta", 500);
  }
}
