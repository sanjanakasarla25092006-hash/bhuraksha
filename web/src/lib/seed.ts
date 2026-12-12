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
  GrievanceTicket,
  GrievanceCategory,
  GrievanceStatus,
  InheritanceRequest,
  InheritanceStatus,
  SaleAgreement,
  AgreementStatus,
  PaymentInstallment,
  PassbookRecord,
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

  await seedGrievanceAndInheritanceDefaults();
}

async function seedGrievanceAndInheritanceDefaults(): Promise<void> {
  const existingGrv = await prisma.auditLog.findFirst({
    where: { target: "GRV-2026-101", action: "GRIEVANCE_CREATE" },
  });
  if (!existingGrv) {
    await prisma.auditLog.create({
      data: {
        actor: "Ramesh Goud",
        action: "GRIEVANCE_CREATE",
        target: "GRV-2026-101",
        meta: JSON.stringify({
          complaintId: "GRV-2026-101",
          parcelId: 1,
          category: "BOUNDARY_DISPUTE",
          complainantName: "Ramesh Goud",
          complainantPhone: "+91 98480 22410",
          description:
            "East canal boundary bund shifted ~6 ft towards Survey No. 142/2A during adjacent leveling.",
          status: "UnderReview",
          registrarResponse: "Mandal Surveyor inspection scheduled with DGPS boundary check.",
          respondedBy: "Registrar Rao",
        }),
      },
    });
  }

  const existingInh = await prisma.auditLog.findFirst({
    where: { target: "INH-2026-101", action: "INHERITANCE_CREATE" },
  });
  if (!existingInh) {
    await prisma.auditLog.create({
      data: {
        actor: DEMO_WALLETS.buyer.toLowerCase(),
        action: "INHERITANCE_CREATE",
        target: "INH-2026-101",
        meta: JSON.stringify({
          requestId: "INH-2026-101",
          parcelId: 3,
          deceasedOwnerName: "Lakshmi Devi (Late)",
          deceasedOwnerWallet: DEMO_WALLETS.owner3.toLowerCase(),
          heirName: "Kiran Rao",
          heirRelation: "Son (Class-I Legal Heir)",
          heirWallet: DEMO_WALLETS.buyer.toLowerCase(),
          heirAadhaarMasked: "XXXX-XXXX-8492",
          deathCertNumber: "DC-TS-2026-004912",
          status: "PendingRegistrar",
        }),
      },
    });
  }

  const existingAgr = await prisma.auditLog.findFirst({
    where: { target: "AGR-2026-101", action: "AGREEMENT_CREATE" },
  });
  if (!existingAgr) {
    const sampleInstallments: PaymentInstallment[] = [
      {
        index: 1,
        label: "Booking Advance (Bayana)",
        amount: 1000000,
        dueDate: "2026-12-01",
        status: "Paid",
        txRef: "UTR-HDFC-771204",
        paidAt: "2026-12-01T10:30:00Z",
        confirmedBySeller: true,
      },
      {
        index: 2,
        label: "Installment #1",
        amount: 2000000,
        dueDate: "2026-12-10",
        status: "Paid",
        txRef: "UTR-SBI-884120",
        paidAt: "2026-12-10T14:15:00Z",
        confirmedBySeller: true,
      },
      {
        index: 3,
        label: "Final Balance Installment #2",
        amount: 2000000,
        dueDate: "2026-12-30",
        status: "Pending",
      },
    ];
    await prisma.auditLog.create({
      data: {
        actor: DEMO_WALLETS.seller.toLowerCase(),
        action: "AGREEMENT_CREATE",
        target: "AGR-2026-101",
        meta: JSON.stringify({
          agreementId: "AGR-2026-101",
          parcelId: 1,
          sellerWallet: DEMO_WALLETS.seller.toLowerCase(),
          buyerWallet: DEMO_WALLETS.buyer.toLowerCase(),
          sellerName: "Ramesh Goud",
          buyerName: "Priya Sharma",
          totalPrice: 5000000,
          advanceAmount: 1000000,
          installmentCount: 2,
          installmentAmount: 2000000,
          cancellationTerms:
            "Mutual/Legal Cancellation Clause: 90% refund of verified amounts paid after 10% liquidated compensation; no automatic asset confiscation.",
          agreementRegNo: "REG-AGR-2026-101",
          agreementDocHash: "0x" + "e".repeat(64),
          sellerSigned: true,
          buyerSigned: true,
          installments: sampleInstallments,
          status: "RegisteredActive",
          lastEventNote: "Registered Sale Agreement active (60% paid; 1 final installment due).",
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
  if (count === 0) {
    await seedDatabase();
  } else {
    await seedGrievanceAndInheritanceDefaults();
  }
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
    "GRIEVANCE_CREATE",
    "GRIEVANCE_UPDATE",
    "INHERITANCE_CREATE",
    "INHERITANCE_UPDATE",
    "AGREEMENT_CREATE",
    "AGREEMENT_UPDATE",
    "MUTATION_SYNC",
    "PAYMENT_CREATE",
    "PAYMENT_UPDATE",
    "PAYMENT_WEBHOOK_SEEN",
    "AGREED_SALE_CONFIRM",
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

export async function getGrievances(filters?: {
  complaintId?: string;
  parcelId?: number;
}): Promise<GrievanceTicket[]> {
  const logs = await prisma.auditLog.findMany({
    where: { action: { in: ["GRIEVANCE_CREATE", "GRIEVANCE_UPDATE"] } },
    orderBy: { createdAt: "asc" },
  });
  const map = new Map<string, GrievanceTicket>();
  for (const log of logs) {
    const parsed = safeParseMeta(log.meta);
    const cid = String(parsed.complaintId || log.target || "").trim();
    if (!cid) continue;
    const ts =
      log.createdAt instanceof Date ? log.createdAt.toISOString() : String(log.createdAt);
    if (log.action === "GRIEVANCE_CREATE") {
      map.set(cid, {
        complaintId: cid,
        parcelId: Number(parsed.parcelId || 1),
        category: (parsed.category as GrievanceCategory) || "BOUNDARY_DISPUTE",
        complainantName: String(parsed.complainantName || log.actor || "Citizen"),
        complainantPhone: String(parsed.complainantPhone || "+91 98480 22410"),
        description: String(parsed.description || ""),
        evidenceUrl: parsed.evidenceUrl ? String(parsed.evidenceUrl) : undefined,
        evidenceSha256: parsed.evidenceSha256 ? String(parsed.evidenceSha256) : undefined,
        status: (parsed.status as GrievanceStatus) || "Submitted",
        registrarResponse: parsed.registrarResponse ? String(parsed.registrarResponse) : undefined,
        respondedBy: parsed.respondedBy ? String(parsed.respondedBy) : undefined,
        createdAt: ts,
        updatedAt: ts,
      });
    } else if (log.action === "GRIEVANCE_UPDATE" && map.has(cid)) {
      const prev = map.get(cid)!;
      map.set(cid, {
        ...prev,
        status: (parsed.status as GrievanceStatus) || prev.status,
        registrarResponse: parsed.registrarResponse
          ? String(parsed.registrarResponse)
          : prev.registrarResponse,
        respondedBy: parsed.respondedBy ? String(parsed.respondedBy) : prev.respondedBy,
        updatedAt: ts,
      });
    }
  }
  let list = Array.from(map.values()).reverse();
  if (filters?.complaintId) {
    const q = filters.complaintId.trim().toLowerCase();
    list = list.filter((g) => g.complaintId.toLowerCase() === q);
  }
  if (filters?.parcelId) {
    list = list.filter((g) => g.parcelId === filters.parcelId);
  }
  return list;
}

export async function getInheritanceRequests(parcelId?: number): Promise<InheritanceRequest[]> {
  const logs = await prisma.auditLog.findMany({
    where: { action: { in: ["INHERITANCE_CREATE", "INHERITANCE_UPDATE"] } },
    orderBy: { createdAt: "asc" },
  });
  const map = new Map<string, InheritanceRequest>();
  for (const log of logs) {
    const parsed = safeParseMeta(log.meta);
    const rid = String(parsed.requestId || log.target || "").trim();
    if (!rid) continue;
    const ts =
      log.createdAt instanceof Date ? log.createdAt.toISOString() : String(log.createdAt);
    if (log.action === "INHERITANCE_CREATE") {
      map.set(rid, {
        requestId: rid,
        parcelId: Number(parsed.parcelId || 1),
        deceasedOwnerName: String(parsed.deceasedOwnerName || "Registered Owner (Late)"),
        deceasedOwnerWallet: String(parsed.deceasedOwnerWallet || ""),
        heirName: String(parsed.heirName || "Legal Heir"),
        heirRelation: String(parsed.heirRelation || "Class-I Legal Heir"),
        heirWallet: String(parsed.heirWallet || ""),
        heirAadhaarMasked: String(parsed.heirAadhaarMasked || "XXXX-XXXX-0000"),
        deathCertNumber: String(parsed.deathCertNumber || "DC-2026-0001"),
        deathCertUrl: parsed.deathCertUrl ? String(parsed.deathCertUrl) : undefined,
        deathCertHash: parsed.deathCertHash ? String(parsed.deathCertHash) : undefined,
        legalHeirCertUrl: parsed.legalHeirCertUrl ? String(parsed.legalHeirCertUrl) : undefined,
        legalHeirCertHash: parsed.legalHeirCertHash ? String(parsed.legalHeirCertHash) : undefined,
        biometricProof: parsed.biometricProof as PartyProof | undefined,
        status: (parsed.status as InheritanceStatus) || "PendingRegistrar",
        registrarRemarks: parsed.registrarRemarks ? String(parsed.registrarRemarks) : undefined,
        txHash: parsed.txHash ? String(parsed.txHash) : undefined,
        createdAt: ts,
        updatedAt: ts,
      });
    } else if (log.action === "INHERITANCE_UPDATE" && map.has(rid)) {
      const prev = map.get(rid)!;
      map.set(rid, {
        ...prev,
        status: (parsed.status as InheritanceStatus) || prev.status,
        registrarRemarks: parsed.registrarRemarks
          ? String(parsed.registrarRemarks)
          : prev.registrarRemarks,
        txHash: parsed.txHash ? String(parsed.txHash) : prev.txHash,
        updatedAt: ts,
      });
    }
  }
  let list = Array.from(map.values()).reverse();
  if (parcelId) list = list.filter((r) => r.parcelId === parcelId);
  return list;
}

function recalcBalances(installments: PaymentInstallment[], totalPrice: number) {
  const paidTotal = installments
    .filter((i) => i.status === "Paid")
    .reduce((sum, i) => sum + Number(i.amount || 0), 0);
  const outstandingBalance = Math.max(0, totalPrice - paidTotal);
  return { paidTotal, outstandingBalance };
}

export async function getSaleAgreements(parcelId?: number): Promise<SaleAgreement[]> {
  const logs = await prisma.auditLog.findMany({
    where: { action: { in: ["AGREEMENT_CREATE", "AGREEMENT_UPDATE"] } },
    orderBy: { createdAt: "asc" },
  });
  const map = new Map<string, SaleAgreement>();
  for (const log of logs) {
    const parsed = safeParseMeta(log.meta);
    const aid = String(parsed.agreementId || log.target || "").trim();
    if (!aid) continue;
    const ts =
      log.createdAt instanceof Date ? log.createdAt.toISOString() : String(log.createdAt);
    if (log.action === "AGREEMENT_CREATE") {
      const installments = Array.isArray(parsed.installments)
        ? (parsed.installments as PaymentInstallment[])
        : [];
      const totalPrice = Number(parsed.totalPrice || 0);
      const { paidTotal, outstandingBalance } = recalcBalances(installments, totalPrice);
      map.set(aid, {
        agreementId: aid,
        parcelId: Number(parsed.parcelId || 1),
        sellerWallet: String(parsed.sellerWallet || ""),
        buyerWallet: String(parsed.buyerWallet || ""),
        sellerName: String(parsed.sellerName || "Seller"),
        buyerName: String(parsed.buyerName || "Buyer"),
        totalPrice,
        advanceAmount: Number(parsed.advanceAmount || 0),
        installmentCount: Number(parsed.installmentCount || 1),
        installmentAmount: Number(parsed.installmentAmount || 0),
        cancellationTerms: String(parsed.cancellationTerms || ""),
        agreementRegNo: parsed.agreementRegNo ? String(parsed.agreementRegNo) : undefined,
        agreementDocHash: parsed.agreementDocHash ? String(parsed.agreementDocHash) : undefined,
        sellerSigned: Boolean(parsed.sellerSigned),
        buyerSigned: Boolean(parsed.buyerSigned),
        installments,
        paidTotal,
        outstandingBalance,
        status: (parsed.status as AgreementStatus) || "DraftAgreement",
        pauseReason: parsed.pauseReason ? String(parsed.pauseReason) : undefined,
        refundAmount: parsed.refundAmount !== undefined ? Number(parsed.refundAmount) : undefined,
        lastEventNote: parsed.lastEventNote ? String(parsed.lastEventNote) : undefined,
        txHash: parsed.txHash ? String(parsed.txHash) : undefined,
        createdAt: ts,
        updatedAt: ts,
      });
    } else if (log.action === "AGREEMENT_UPDATE" && map.has(aid)) {
      const prev = map.get(aid)!;
      const installments = Array.isArray(parsed.installments)
        ? (parsed.installments as PaymentInstallment[])
        : prev.installments;
      const { paidTotal, outstandingBalance } = recalcBalances(installments, prev.totalPrice);
      map.set(aid, {
        ...prev,
        agreementRegNo: parsed.agreementRegNo ? String(parsed.agreementRegNo) : prev.agreementRegNo,
        agreementDocHash: parsed.agreementDocHash
          ? String(parsed.agreementDocHash)
          : prev.agreementDocHash,
        sellerSigned:
          parsed.sellerSigned !== undefined ? Boolean(parsed.sellerSigned) : prev.sellerSigned,
        buyerSigned:
          parsed.buyerSigned !== undefined ? Boolean(parsed.buyerSigned) : prev.buyerSigned,
        installments,
        paidTotal,
        outstandingBalance,
        status: (parsed.status as AgreementStatus) || prev.status,
        pauseReason:
          parsed.pauseReason !== undefined ? String(parsed.pauseReason || "") : prev.pauseReason,
        refundAmount:
          parsed.refundAmount !== undefined ? Number(parsed.refundAmount) : prev.refundAmount,
        lastEventNote: parsed.lastEventNote ? String(parsed.lastEventNote) : prev.lastEventNote,
        txHash: parsed.txHash ? String(parsed.txHash) : prev.txHash,
        updatedAt: ts,
      });
    }
  }
  let list = Array.from(map.values()).reverse();
  if (parcelId) list = list.filter((a) => a.parcelId === parcelId);
  return list;
}

export async function recordRevenueMutationSync(args: {
  parcelId: number;
  ownerName: string;
  previousOwnerName?: string;
  ownerWallet: string;
  txHash: string;
  khataNumber?: string;
  passbookNumber?: string;
  mutationOrderNo?: string;
  revenueAuthority?: string;
}) {
  const pid = args.parcelId;
  const khataNumber = args.khataNumber || `KHATA-${pid === 2 ? "PUN" : "MDK"}-${1040 + pid}`;
  const passbookNumber = args.passbookNumber || `PPB-TS-2026-00${pid}81`;
  const mutationOrderNo =
    args.mutationOrderNo || `MUT-REV-2026-${Math.floor(1000 + Math.random() * 8999)}`;
  await prisma.auditLog.create({
    data: {
      actor: args.revenueAuthority || "Tahsildar & Revenue Authority",
      action: "MUTATION_SYNC",
      target: String(pid),
      meta: JSON.stringify({
        khataNumber,
        passbookNumber,
        mutationOrderNo,
        revenueAuthority: args.revenueAuthority || "Tahsildar / State Revenue Department",
        ownerName: args.ownerName,
        previousOwnerName: args.previousOwnerName || "",
        ownerWallet: args.ownerWallet.toLowerCase(),
        txHash: args.txHash,
      }),
    },
  });
}

export async function getPassbookForParcel(parcelId: number): Promise<PassbookRecord | null> {
  const parcel = await mergeParcelWithMeta(parcelId);
  if (!parcel) return null;

  const [meta, users, mutLogs, chainEvents] = await Promise.all([
    prisma.parcelMeta.findUnique({ where: { id: parcelId } }),
    prisma.user.findMany(),
    prisma.auditLog.findMany({
      where: { action: "MUTATION_SYNC", target: String(parcelId) },
      orderBy: { createdAt: "desc" },
    }),
    prisma.chainEvent.findMany({
      where: { parcelId },
      orderBy: { id: "desc" },
    }),
  ]);

  const userMap = new Map(users.map((u) => [u.wallet.toLowerCase(), u.name]));
  const latestMut = mutLogs[0] ? safeParseMeta(mutLogs[0].meta) : null;
  const latestTx = chainEvents[0]?.txHash || `sim-register-${parcelId}`;

  const ownerName =
    (latestMut?.ownerName ? String(latestMut.ownerName) : "") ||
    userMap.get(parcel.owner.toLowerCase()) ||
    "Verified Title Holder";
  const previousOwnerName = latestMut?.previousOwnerName
    ? String(latestMut.previousOwnerName)
    : undefined;

  const areaSqFt = Number(parcel.area || 0);
  const isAgri = areaSqFt >= 2500 || parcel.district.toLowerCase().includes("medak");

  return {
    parcelId,
    passbookNumber: String(latestMut?.passbookNumber || `PPB-TS-2026-00${parcelId}81`),
    khataNumber: String(
      latestMut?.khataNumber || `KHATA-${parcelId === 2 ? "PUN" : "MDK"}-${1040 + parcelId}`
    ),
    mutationOrderNo: String(latestMut?.mutationOrderNo || `MUT-REV-2026-00${parcelId}1`),
    mutationStatus: "Approved & Synced",
    revenueAuthority: String(
      latestMut?.revenueAuthority || "Tahsildar / State Revenue Department"
    ),
    ownerName,
    ownerWallet: parcel.owner,
    previousOwnerName,
    surveyNumber: parcel.surveyNumber,
    district: parcel.district,
    village: meta?.addressText || `${parcel.district} Revenue Mandal`,
    ulpin: parcel.ulpin ?? undefined,
    areaSqFt,
    areaSqYards: Math.round(areaSqFt / 9),
    areaSqM: Math.round(areaSqFt * 0.092903),
    areaAcres: (areaSqFt / 43560).toFixed(3),
    landClassification: isAgri
      ? "Agricultural Patta (Dry / Irrigated)"
      : "Non-Agricultural Residential Plot",
    txHash: String(latestMut?.txHash || latestTx),
    documentHash: parcel.documentHash,
    syncedAt:
      mutLogs[0]?.createdAt instanceof Date
        ? mutLogs[0].createdAt.toISOString()
        : new Date().toISOString(),
    legalDisclaimer:
      "Note: This digital ownership record and passbook is supplementary unless officially recognized and issued under applicable government rules.",
  };
}
