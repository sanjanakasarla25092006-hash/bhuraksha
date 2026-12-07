import { prisma } from "./db";
import * as sim from "./simulator";
import { DEMO_WALLETS } from "./demo-constants";
import type {
  CourtStayInfo,
  EscrowInfo,
  HeirConsent,
  LienInfo,
  OwnerAlert,
  OwnerFreezeInfo,
  PartyProof,
  VerificationMethod,
} from "./types";

const SEED_PARCELS = [
  {
    id: 1,
    ulpin: "29KA0482017452",
    surveyNumber: "142/2A",
    district: "Medak",
    addressText: "Village Shankarpally, Medak, Telangana",
    lat: 17.75,
    lng: 78.05,
    area: 8094,
    ownerWallet: DEMO_WALLETS.seller,
    documentHash: "0x" + "a".repeat(64),
  },
  {
    id: 2,
    ulpin: "27MH1234056789",
    surveyNumber: "89/B",
    district: "Pune",
    addressText: "Baner Road, Pune, Maharashtra",
    lat: 18.52,
    lng: 73.85,
    area: 111,
    ownerWallet: DEMO_WALLETS.buyer,
    documentHash: "0x" + "b".repeat(64),
  },
  {
    id: 3,
    ulpin: "29KA0482017453",
    surveyNumber: "145/1",
    district: "Medak",
    addressText: "Village Shankarpally, Medak, Telangana",
    lat: 17.76,
    lng: 78.06,
    area: 6070,
    ownerWallet: DEMO_WALLETS.owner3,
    documentHash: "0x" + "c".repeat(64),
  },
];

export async function seedDatabase(): Promise<void> {
  for (const p of SEED_PARCELS) {
    await prisma.parcelMeta.upsert({
      where: { id: p.id },
      create: {
        id: p.id,
        ulpin: p.ulpin,
        surveyNumber: p.surveyNumber,
        district: p.district,
        addressText: p.addressText,
        lat: p.lat,
        lng: p.lng,
        area: p.area,
        ownerWallet: p.ownerWallet.toLowerCase(),
      },
      update: {
        ulpin: p.ulpin,
        surveyNumber: p.surveyNumber,
        district: p.district,
        addressText: p.addressText,
        lat: p.lat,
        lng: p.lng,
        area: p.area,
        ownerWallet: p.ownerWallet.toLowerCase(),
      },
    });

    await sim.simRegisterParcel({
      parcelId: p.id,
      owner: p.ownerWallet,
      surveyNumber: p.surveyNumber,
      district: p.district,
      geo: `${p.lat},${p.lng}`,
      area: p.area,
      documentHash: p.documentHash,
    });
  }

  await prisma.transferMeta.upsert({
    where: { id: 1 },
    create: {
      id: 1,
      parcelId: 2,
      seller: DEMO_WALLETS.buyer.toLowerCase(),
      buyer: DEMO_WALLETS.seller.toLowerCase(),
      status: "PendingRegistrar",
      newDocumentHash: "0x" + "d".repeat(64),
    },
    update: { status: "PendingRegistrar" },
  });

  const existingTransfer = await prisma.simTransfer.findFirst({ where: { parcelId: 2 } });
  if (!existingTransfer) {
    const { transferId } = await sim.simInitiateTransfer(
      DEMO_WALLETS.buyer,
      2,
      DEMO_WALLETS.seller,
      "0x" + "d".repeat(64)
    );
    await sim.simBuyerApprove(DEMO_WALLETS.seller, transferId);
    await prisma.transferMeta.upsert({
      where: { id: transferId },
      create: {
        id: transferId,
        parcelId: 2,
        seller: DEMO_WALLETS.buyer.toLowerCase(),
        buyer: DEMO_WALLETS.seller.toLowerCase(),
        status: "PendingRegistrar",
        newDocumentHash: "0x" + "d".repeat(64),
      },
      update: { status: "PendingRegistrar" },
    });
  }

  await prisma.user.upsert({
    where: { wallet: DEMO_WALLETS.registrar.toLowerCase() },
    create: { wallet: DEMO_WALLETS.registrar.toLowerCase(), name: "Registrar Rao", role: "REGISTRAR" },
    update: { role: "REGISTRAR" },
  });
  await prisma.user.upsert({
    where: { wallet: DEMO_WALLETS.seller.toLowerCase() },
    create: { wallet: DEMO_WALLETS.seller.toLowerCase(), name: "Ramesh Goud (Seller)", role: "CITIZEN" },
    update: {},
  });
  await prisma.user.upsert({
    where: { wallet: DEMO_WALLETS.buyer.toLowerCase() },
    create: { wallet: DEMO_WALLETS.buyer.toLowerCase(), name: "Priya Sharma (Buyer)", role: "CITIZEN" },
    update: {},
  });

  const existingLien = await prisma.auditLog.findFirst({
    where: { target: "3", action: "LIEN_LOCK" },
  });
  if (!existingLien) {
    await prisma.auditLog.create({
      data: {
        actor: "State Bank of India",
        action: "LIEN_LOCK",
        target: "3",
        meta: JSON.stringify({ bank: "State Bank of India", amount: "₹12,00,000", active: true }),
      },
    });
  }

  const existingAlert = await prisma.auditLog.findFirst({
    where: { target: "1", action: "ALERT_DISPATCH" },
  });
  if (!existingAlert) {
    await prisma.auditLog.create({
      data: {
        actor: "WATCHDOG_SMS",
        action: "ALERT_DISPATCH",
        target: "1",
        meta: JSON.stringify({
          channel: "WhatsApp",
          phone: "+91 98480 22410",
          severity: "INFO",
          message:
            "BhuRaksha Watchdog Active: ULPIN 29KA-0482-0174-52 (Parcel #1) is protected with On-Chain Lock & Family Co-Heir Shield.",
        }),
      },
    });
  }
}

export async function findParcelIdByUlpin(ulpin: string): Promise<number | null> {
  const normalized = ulpin.replace(/-/g, "").toUpperCase();
  const meta = await prisma.parcelMeta.findFirst({
    where: { ulpin: normalized },
  });
  return meta?.id ?? null;
}

export async function mergeParcelWithMeta(parcelId: number) {
  const meta = await prisma.parcelMeta.findUnique({ where: { id: parcelId } });
  const chain = await sim.simGetParcel(parcelId);
  if (!chain && !meta) return null;
  return {
    id: parcelId,
    surveyNumber: chain?.surveyNumber ?? meta?.surveyNumber ?? "",
    district: chain?.district ?? meta?.district ?? "",
    geo: chain?.geo ?? `${meta?.lat},${meta?.lng}`,
    area: chain?.area ?? meta?.area ?? 0,
    documentHash: chain?.documentHash ?? "0x0",
    registeredAt: chain?.registeredAt ?? 0,
    status: chain?.status ?? "Active",
    owner: chain?.owner ?? meta?.ownerWallet ?? "",
    ulpin: meta?.ulpin,
  };
}

export { DEMO_WALLETS } from "./demo-constants";

let seeded = false;

export async function ensureSeeded(): Promise<void> {
  if (seeded) return;
  const count = await prisma.parcelMeta.count();
  if (count === 0) await seedDatabase();
  seeded = true;
}

export async function resetDatabase(): Promise<void> {
  await prisma.fraudAlert.deleteMany();
  await prisma.document.deleteMany();
  await prisma.transferMeta.deleteMany();
  await prisma.simTransfer.deleteMany();
  await prisma.chainEvent.deleteMany();
  await prisma.simParcel.deleteMany();
  await prisma.parcelMeta.deleteMany();
  for (const action of [
    "LIEN_LOCK",
    "LIEN_RELEASE",
    "OWNER_FREEZE",
    "OWNER_UNFREEZE",
    "COURT_STAY_LOCK",
    "COURT_STAY_RELEASE",
    "HEIR_SIGN",
    "ESCROW_LOCK",
    "ESCROW_RELEASE",
    "ALERT_DISPATCH",
    "PARTY_SIGN",
  ]) {
    await prisma.auditLog.deleteMany({ where: { action } });
  }
  seeded = false;
  await seedDatabase();
  seeded = true;
}

function safeParseMeta(meta?: string | null): Record<string, unknown> {
  if (!meta) return {};
  try {
    return JSON.parse(meta) as Record<string, unknown>;
  } catch {
    return {};
  }
}

export async function getParcelSecurityState() {
  const logs = await prisma.auditLog.findMany({
    orderBy: { createdAt: "asc" },
  });

  const lienMap = new Map<number, LienInfo>();
  const freezeMap = new Map<number, OwnerFreezeInfo>();
  const courtStayMap = new Map<number, CourtStayInfo>();
  const escrowMap = new Map<number, EscrowInfo>();
  const heirSignedMap = new Map<
    number,
    Map<string, { signedAt: string; method?: VerificationMethod; proofHash?: string }>
  >();
  const parcelProofMap = new Map<number, { seller?: PartyProof; buyer?: PartyProof }>();
  const transferProofMap = new Map<number, { seller?: PartyProof; buyer?: PartyProof }>();

  for (const log of logs) {
    const pid = Number(log.target);
    if (!Number.isFinite(pid)) continue;
    const parsed = safeParseMeta(log.meta);
    const ts =
      log.createdAt instanceof Date ? log.createdAt.toISOString() : String(log.createdAt);

    if (log.action === "LIEN_LOCK" || log.action === "LIEN_RELEASE") {
      lienMap.set(pid, {
        active: log.action === "LIEN_LOCK",
        bank: String(parsed.bank || "Partner Bank"),
        amount: String(parsed.amount || "₹0"),
      });
    } else if (log.action === "OWNER_FREEZE" || log.action === "OWNER_UNFREEZE") {
      freezeMap.set(pid, {
        active: log.action === "OWNER_FREEZE",
        phone: String(parsed.phone || "+91 98480 22410"),
        updatedAt: ts,
      });
    } else if (log.action === "COURT_STAY_LOCK" || log.action === "COURT_STAY_RELEASE") {
      courtStayMap.set(pid, {
        active: log.action === "COURT_STAY_LOCK",
        courtName: String(parsed.courtName || "Telangana Revenue Tribunal"),
        caseNumber: String(parsed.caseNumber || "OS-412/2026"),
        updatedAt: ts,
      });
    } else if (log.action === "ESCROW_LOCK") {
      escrowMap.set(pid, {
        active: true,
        declaredPrice: Number(parsed.declaredPrice || 0),
        circleRateTotal: Number(parsed.circleRateTotal || 0),
        stampDuty: Number(parsed.stampDuty || 0),
        registrationFee: Number(parsed.registrationFee || 0),
        buyerWallet: String(parsed.buyerWallet || ""),
        underValued: Boolean(parsed.underValued),
        lockedAt: ts,
      });
    } else if (log.action === "ESCROW_RELEASE") {
      const prev = escrowMap.get(pid);
      if (prev) escrowMap.set(pid, { ...prev, active: false });
    } else if (log.action === "HEIR_SIGN") {
      const heirName = String(parsed.heirName || "").trim();
      if (heirName) {
        if (!heirSignedMap.has(pid)) heirSignedMap.set(pid, new Map());
        heirSignedMap.get(pid)!.set(heirName.toLowerCase(), {
          signedAt: ts,
          method: (parsed.method as VerificationMethod) || "SIGNATURE",
          proofHash: parsed.proofHash ? String(parsed.proofHash) : undefined,
        });
      }
    } else if (log.action === "PARTY_SIGN") {
      const stage = parsed.stage === "BUYER" ? "buyer" : "seller";
      const transferId = Number(parsed.transferId || 0);
      const proof = parsed.proof as PartyProof | undefined;
      if (proof) {
        const curP = parcelProofMap.get(pid) ?? {};
        parcelProofMap.set(pid, { ...curP, [stage]: proof });
        if (transferId) {
          const curT = transferProofMap.get(transferId) ?? {};
          transferProofMap.set(transferId, { ...curT, [stage]: proof });
        }
      }
    }
  }

  return {
    lienMap,
    freezeMap,
    courtStayMap,
    escrowMap,
    heirSignedMap,
    parcelProofMap,
    transferProofMap,
  };
}

export function buildHeirsForParcel(
  parcelId: number,
  heirSignedMap: Map<
    number,
    Map<string, { signedAt: string; method?: VerificationMethod; proofHash?: string }>
  >
): HeirConsent[] {
  const signedForParcel = heirSignedMap.get(parcelId) ?? new Map();
  const templates: Record<number, Array<{ name: string; relation: string; defaultSigned: boolean }>> =
    {
      1: [
        { name: "Ramesh Goud", relation: "Primary Owner", defaultSigned: true },
        { name: "Kavitha Devi", relation: "Spouse (Co-Sharer)", defaultSigned: true },
        { name: "Suresh Goud", relation: "Brother (Co-Heir)", defaultSigned: false },
      ],
      2: [{ name: "Suresh Patil", relation: "Sole Owner", defaultSigned: true }],
      3: [
        { name: "Lakshmi Devi", relation: "Primary Owner", defaultSigned: true },
        { name: "Kiran Rao", relation: "Son (Co-Heir)", defaultSigned: false },
      ],
    };

  const base = templates[parcelId] ?? [
    { name: "Registered Owner", relation: "Sole Owner", defaultSigned: true },
  ];

  return base.map((h) => {
    const manual = signedForParcel.get(h.name.toLowerCase());
    return {
      name: h.name,
      relation: h.relation,
      signed: h.defaultSigned || Boolean(manual),
      signedAt: manual?.signedAt,
      method: manual?.method ?? (h.defaultSigned ? "SIGNATURE" : undefined),
      proofHash: manual?.proofHash,
    };
  });
}

export async function getParcelLienMap(): Promise<Map<number, LienInfo>> {
  const { lienMap } = await getParcelSecurityState();
  return lienMap;
}

export async function getOwnerAlerts(parcelId?: number): Promise<OwnerAlert[]> {
  const logs = await prisma.auditLog.findMany({
    where: {
      action: "ALERT_DISPATCH",
      ...(parcelId ? { target: String(parcelId) } : {}),
    },
    orderBy: { createdAt: "desc" },
  });

  return logs.slice(0, 25).map((log) => {
    const parsed = safeParseMeta(log.meta);
    return {
      id: log.id,
      parcelId: Number(log.target) || 1,
      channel: parsed.channel === "SMS" ? "SMS" : "WhatsApp",
      phone: String(parsed.phone || "+91 98480 22410"),
      message: String(parsed.message || "Security alert triggered."),
      severity: parsed.severity === "ALERT" ? "ALERT" : "INFO",
      createdAt:
        log.createdAt instanceof Date ? log.createdAt.toISOString() : String(log.createdAt),
    };
  });
}

export async function dispatchOwnerAlert(
  parcelId: number,
  message: string,
  severity: "INFO" | "ALERT" = "INFO",
  channel: "SMS" | "WhatsApp" = "WhatsApp",
  phone = "+91 98480 22410"
) {
  await prisma.auditLog.create({
    data: {
      actor: "WATCHDOG_SMS",
      action: "ALERT_DISPATCH",
      target: String(parcelId),
      meta: JSON.stringify({ channel, phone, severity, message }),
    },
  });
}
