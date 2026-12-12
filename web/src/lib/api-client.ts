import type {
  Parcel,
  TransferRequest,
  FraudAlert,
  AiReport,
  UploadResult,
  TimelineEvent,
  ParcelMeta,
  OwnerAlert,
  VerificationMethod,
  GrievanceTicket,
  GrievanceCategory,
  GrievanceStatus,
  InheritanceRequest,
  PartyProof,
  SaleAgreement,
  PassbookRecord,
  PaymentGatewayStatus,
  PaymentRecord,
  AgreedSaleTerms,
  GovFeeBreakdown,
} from "./types";
import type { DocForensicSignals } from "./doc-forensics";

async function api<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(path, init);
  const json = await res.json();
  if (!json.ok) throw new Error(json.error || "API error");
  return json.data as T;
}

function postOp<T>(op: string, body: Record<string, unknown> = {}): Promise<T> {
  return api<T>("/api/bhumi", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ op, ...body }),
  });
}

export interface AdminUser {
  id: string;
  wallet: string;
  name: string;
  role: string;
}

export interface AuditEntry {
  id: string;
  actor: string;
  action: string;
  target: string;
  meta?: string | null;
  createdAt: string;
}

export const bhumiApi = {
  getParcels: (q?: string) => {
    const params = new URLSearchParams({ op: "parcels" });
    if (q) params.set("q", q);
    return api<Parcel[]>(`/api/bhumi?${params}`);
  },

  getParcelsByOwner: (owner: string) => {
    const params = new URLSearchParams({ op: "parcels", owner });
    return api<Parcel[]>(`/api/bhumi?${params}`);
  },

  getParcel: (id: number | string) => {
    const params = new URLSearchParams({ op: "parcel", id: String(id) });
    return api<{
      parcel: Parcel;
      meta: ParcelMeta | null;
      document: { url: string; sha256: string; aiReport: AiReport | null } | null;
      history: TimelineEvent[];
    }>(`/api/bhumi?${params}`);
  },

  getTransfers: (wallet?: string, role?: string) => {
    const params = new URLSearchParams({ op: "transfers" });
    if (wallet) params.set("wallet", wallet);
    if (role) params.set("role", role);
    return api<TransferRequest[]>(`/api/bhumi?${params}`);
  },

  getFraudAlerts: (resolved = false) =>
    api<FraudAlert[]>(`/api/bhumi?op=fraud&resolved=${resolved ? "true" : "false"}`),

  resolveFraudAlert: (id: string) => postOp("resolveFraud", { id, resolved: true }),

  simulateDoubleSale: (parcelId = 2) => postOp<FraudAlert>("simulateDoubleSale", { parcelId }),

  simulateEncroachment: (parcelId = 1) => postOp<FraudAlert>("simulateEncroachment", { parcelId }),

  setParcelLien: (body: { parcelId: number; active: boolean; bank?: string; amount?: string }) =>
    postOp<{ parcelId: number; active: boolean; bank: string; amount: string }>("setLien", body),

  setOwnerFreeze: (body: { parcelId: number; active: boolean; phone?: string }) =>
    postOp<{ parcelId: number; active: boolean; phone: string }>("setOwnerFreeze", body),

  setCourtStay: (body: {
    parcelId: number;
    active: boolean;
    courtName?: string;
    caseNumber?: string;
  }) =>
    postOp<{ parcelId: number; active: boolean; courtName: string; caseNumber: string }>(
      "setCourtStay",
      body
    ),

  signHeirConsent: (body: {
    parcelId: number;
    heirName: string;
    method?: VerificationMethod;
    proofHash?: string;
  }) =>
    postOp<{ parcelId: number; heirName: string; method?: VerificationMethod; signed: boolean }>(
      "signHeirConsent",
      body
    ),

  getOwnerAlerts: (parcelId?: number) => {
    const params = new URLSearchParams({ op: "alerts" });
    if (parcelId) params.set("parcelId", String(parcelId));
    return api<OwnerAlert[]>(`/api/bhumi?${params}`);
  },

  getGrievances: (filters?: { complaintId?: string; parcelId?: number }) => {
    const params = new URLSearchParams({ op: "grievances" });
    if (filters?.complaintId) params.set("complaintId", filters.complaintId);
    if (filters?.parcelId) params.set("parcelId", String(filters.parcelId));
    return api<GrievanceTicket[]>(`/api/bhumi?${params}`);
  },

  submitGrievance: (body: {
    parcelId: number;
    category: GrievanceCategory;
    complainantName: string;
    complainantPhone: string;
    description: string;
    evidenceUrl?: string;
    evidenceSha256?: string;
  }) => postOp<GrievanceTicket>("submitGrievance", body),

  respondGrievance: (body: {
    complaintId: string;
    status: GrievanceStatus;
    registrarResponse: string;
    respondedBy?: string;
  }) => postOp<GrievanceTicket>("respondGrievance", body),

  getInheritances: (parcelId?: number) => {
    const params = new URLSearchParams({ op: "inheritances" });
    if (parcelId) params.set("parcelId", String(parcelId));
    return api<InheritanceRequest[]>(`/api/bhumi?${params}`);
  },

  submitInheritance: (body: {
    parcelId: number;
    deceasedOwnerName: string;
    heirName: string;
    heirRelation: string;
    heirWallet: string;
    heirAadhaarMasked?: string;
    deathCertNumber: string;
    deathCertUrl?: string;
    deathCertHash?: string;
    legalHeirCertUrl?: string;
    legalHeirCertHash?: string;
    biometricProof?: PartyProof | null;
  }) => postOp<InheritanceRequest>("submitInheritance", body),

  approveInheritance: (body: {
    requestId: string;
    decision: "Approved" | "Rejected";
    registrarRemarks?: string;
  }) => postOp<InheritanceRequest>("approveInheritance", body),

  getAgreements: (parcelId?: number) => {
    const params = new URLSearchParams({ op: "agreements" });
    if (parcelId) params.set("parcelId", String(parcelId));
    return api<SaleAgreement[]>(`/api/bhumi?${params}`);
  },

  createAgreement: (body: {
    parcelId: number;
    sellerName: string;
    buyerName: string;
    buyerWallet: string;
    totalPrice: number;
    advanceAmount: number;
    installmentCount: number;
    firstDueDate: string;
    cancellationTerms: string;
    sellerSigned?: boolean;
    buyerSigned?: boolean;
    agreementDocHash?: string;
  }) => postOp<SaleAgreement>("createAgreement", body),

  agreementAction: (body: {
    agreementId: string;
    action:
      | "register"
      | "payInstallment"
      | "markDelayed"
      | "markMissed"
      | "raiseDispute"
      | "resumeWorkflow"
      | "cancelWithRefund"
      | "completeFinalTransfer";
    installmentIndex?: number;
    txRef?: string;
    reason?: string;
  }) => postOp<SaleAgreement>("agreementAction", body),

  getPassbook: (parcelId: number | string) =>
    api<PassbookRecord>(`/api/bhumi?op=passbook&id=${encodeURIComponent(String(parcelId))}`),

  syncRevenueMutation: (body: {
    parcelId: number;
    ownerName: string;
    previousOwnerName?: string;
    ownerWallet?: string;
    khataNumber?: string;
    areaSqFt?: number;
    revenueAuthority?: string;
  }) => postOp<PassbookRecord>("syncRevenueMutation", body),

  getPaymentOverview: (parcelId?: number, transferId?: number) => {
    const params = new URLSearchParams();
    if (parcelId) params.set("parcelId", String(parcelId));
    if (transferId) params.set("transferId", String(transferId));
    return api<{
      gatewayStatus: PaymentGatewayStatus;
      records?: PaymentRecord[];
      reconciliation?: {
        propertyId: number;
        transferId?: number;
        agreedTerms: AgreedSaleTerms | null;
        sellerPayments: PaymentRecord[];
        govPayments: PaymentRecord[];
        sellerPaymentVerified: boolean;
        govPaymentVerified: boolean;
        bothVerified: boolean;
        latestSellerPayment: PaymentRecord | null;
        latestGovPayment: PaymentRecord | null;
      };
    }>(`/api/payments/config?${params}`);
  },

  confirmAgreedSaleAmount: (body: {
    propertyId: number;
    transferId?: number;
    agreedAmountInr: number;
    sellerWallet?: string;
    buyerWallet?: string;
  }) => api<AgreedSaleTerms>("/api/payments/agreed-amount", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  }),

  createRazorpayOrder: (body: {
    propertyId: number;
    transferId?: number;
    buyerId: string;
    sellerId?: string;
    amountInr: number;
    sellerLinkedAccountId?: string;
  }) =>
    api<{
      record: PaymentRecord;
      checkout: {
        keyId: string;
        orderId: string;
        amountPaise: number;
        currency: "INR";
        mode: string;
        routeTransferConfigured: boolean;
      };
    }>("/api/payments/razorpay/order", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    }),

  verifyRazorpaySignature: (body: {
    razorpay_order_id: string;
    razorpay_payment_id: string;
    razorpay_signature: string;
  }) =>
    api<{ record: PaymentRecord; gatewayReportedStatus: string; note: string }>(
      "/api/payments/razorpay/verify",
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      }
    ),

  calculateGovFees: (body: { propertyId: number; transferId?: number; agreedAmountInr?: number }) =>
    api<GovFeeBreakdown>("/api/payments/gov/calculate", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    }),

  initiateGovPayment: (body: {
    propertyId: number;
    transferId?: number;
    buyerId: string;
    agreedAmountInr?: number;
  }) =>
    api<{ record: PaymentRecord; redirectUrl: string; feeBreakdown: GovFeeBreakdown }>(
      "/api/payments/gov/initiate",
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      }
    ),

  uploadDocument: async (file: File, parcelId?: number) => {
    const form = new FormData();
    form.append("file", file);
    if (parcelId) form.append("parcelId", String(parcelId));
    return api<UploadResult>("/api/bhumi", { method: "POST", body: form });
  },

  verifyDocument: (body: {
    documentId?: string;
    url?: string;
    sha256?: string;
    parcelId?: number;
    forensics?: DocForensicSignals;
  }) => postOp<AiReport>("verifyDoc", body),

  chainAction: (body: Record<string, unknown>) =>
    postOp<{
      transferId?: number;
      parcelId?: number;
      txHash: string;
      verificationHash?: string;
      alerts?: FraudAlert[];
    }>("chain", body),

  scanFraud: (body: { transferId?: number; parcelId?: number }) =>
    postOp<FraudAlert[]>("scanFraud", body),

  getChainMode: () => api<{ mode: string }>("/api/bhumi?op=chainMode"),

  resetDemo: () => postOp<{ reset: boolean }>("resetDemo"),

  getAdminState: () =>
    api<{ users: AdminUser[]; logs: AuditEntry[] }>("/api/bhumi?op=adminState"),

  setRegistrarRole: (body: { wallet: string; name?: string; role: "REGISTRAR" | "CITIZEN" }) =>
    postOp<AdminUser>("setRole", body),
};
