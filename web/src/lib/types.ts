export type Role = "CITIZEN" | "REGISTRAR" | "ADMIN";

export type ParcelStatus = "Active" | "InTransfer";
export type TransferStatus = "None" | "PendingBuyer" | "PendingRegistrar" | "Completed" | "Rejected";

export interface LienInfo {
  active: boolean;
  bank: string;
  amount: string;
}

export interface OwnerFreezeInfo {
  active: boolean;
  phone: string;
  updatedAt?: string;
}

export interface CourtStayInfo {
  active: boolean;
  courtName: string;
  caseNumber: string;
  updatedAt?: string;
}

export type VerificationMethod = "SIGNATURE" | "FINGERPRINT" | "IRIS" | "WITNESS_OTP";

export interface PartyProof {
  method: VerificationMethod;
  label: string;
  signatureDataUrl?: string;
  proofHash: string;
  signerName?: string;
  verifiedAt: string;
}

export interface HeirConsent {
  name: string;
  relation: string;
  signed: boolean;
  signedAt?: string;
  method?: VerificationMethod;
  proofHash?: string;
}

export interface EscrowInfo {
  active: boolean;
  declaredPrice: number;
  circleRateTotal: number;
  stampDuty: number;
  registrationFee: number;
  buyerWallet: string;
  underValued: boolean;
  lockedAt?: string;
}

export interface OwnerAlert {
  id: string;
  parcelId: number;
  channel: "SMS" | "WhatsApp";
  phone: string;
  message: string;
  severity: "INFO" | "ALERT";
  createdAt: string;
}

export interface Parcel {
  id: number;
  surveyNumber: string;
  district: string;
  geo: string;
  area: number;
  documentHash: string;
  registeredAt: number;
  status: ParcelStatus;
  owner: string;
  ulpin?: string;
  lien?: LienInfo;
  ownerFreeze?: OwnerFreezeInfo;
  courtStay?: CourtStayInfo;
  heirs?: HeirConsent[];
  escrow?: EscrowInfo;
}

export interface ParcelMeta {
  id: number;
  surveyNumber: string;
  district: string;
  addressText: string;
  lat: number;
  lng: number;
  area: number;
  currentDocId: string | null;
  ulpin?: string;
  ownerWallet?: string;
}

export interface TransferRequest {
  id: number;
  parcelId: number;
  seller: string;
  buyer: string;
  newDocumentHash: string;
  status: TransferStatus;
  createdAt: number;
  sellerProof?: PartyProof;
  buyerProof?: PartyProof;
}

export interface AiReport {
  hashMatch: boolean | null;
  sha256: string;
  riskScore: number;
  verdict: "LIKELY_GENUINE" | "SUSPICIOUS" | "LIKELY_FORGED";
  indicators: {
    fontConsistency: string;
    sealIntegrity: string;
    digitalArtifacts: string;
    numeralTampering: string;
  };
  reasons: string[];
  model: string;
  forensicsSummary?: {
    producer?: string;
    eofCount?: number;
    detectedSurvey?: string;
    detectedAreaSqFt?: number;
    hasStampCertificateNo?: boolean;
    hasRegistrarSealText?: boolean;
    recommendation: string;
  };
}

export type FraudType =
  | "DOUBLE_SALE"
  | "OWNERSHIP_MISMATCH"
  | "RAPID_FLIP"
  | "FORGED_DOC"
  | "BOUNDARY_OVERLAP";
export type Severity = "LOW" | "MED" | "HIGH";

export interface FraudAlert {
  id: string;
  parcelId: number;
  type: FraudType;
  severity: Severity;
  detail: string;
  resolved: boolean;
  createdAt: string;
}

export interface UploadResult {
  url: string;
  sha256: string;
}

export interface TimelineEvent {
  type: "REGISTERED" | "TRANSFERRED" | "INITIATED" | "APPROVED" | "REJECTED";
  from?: string;
  to: string;
  at: number;
  txHash: string;
  role?: string;
  reason?: string;
}

export type GrievanceCategory =
  | "FRAUDULENT_REGISTRATION"
  | "OWNERSHIP_ERROR"
  | "BOUNDARY_DISPUTE";
export type GrievanceStatus = "Submitted" | "UnderReview" | "Resolved" | "Rejected";

export interface GrievanceTicket {
  complaintId: string;
  parcelId: number;
  category: GrievanceCategory;
  complainantName: string;
  complainantPhone: string;
  description: string;
  evidenceUrl?: string;
  evidenceSha256?: string;
  status: GrievanceStatus;
  registrarResponse?: string;
  respondedBy?: string;
  createdAt: string;
  updatedAt: string;
}

export type InheritanceStatus = "PendingRegistrar" | "Approved" | "Rejected";

export interface InheritanceRequest {
  requestId: string;
  parcelId: number;
  deceasedOwnerName: string;
  deceasedOwnerWallet: string;
  heirName: string;
  heirRelation: string;
  heirWallet: string;
  heirAadhaarMasked: string;
  deathCertNumber: string;
  deathCertUrl?: string;
  deathCertHash?: string;
  legalHeirCertUrl?: string;
  legalHeirCertHash?: string;
  biometricProof?: PartyProof;
  status: InheritanceStatus;
  registrarRemarks?: string;
  txHash?: string;
  createdAt: string;
  updatedAt: string;
}

export type InstallmentStatus = "Pending" | "Paid" | "Delayed" | "Missed";

export type AgreementStatus =
  | "DraftAgreement"
  | "RegisteredActive"
  | "PaymentDelayed"
  | "PaymentMissed"
  | "DisputePaused"
  | "CancelledWithRefund"
  | "ReadyForFinalDeed"
  | "Completed";

export interface PaymentInstallment {
  index: number;
  label: string;
  amount: number;
  dueDate: string;
  status: InstallmentStatus;
  txRef?: string;
  paidAt?: string;
  confirmedBySeller?: boolean;
}

export interface SaleAgreement {
  agreementId: string;
  parcelId: number;
  sellerWallet: string;
  buyerWallet: string;
  sellerName: string;
  buyerName: string;
  totalPrice: number;
  advanceAmount: number;
  installmentCount: number;
  installmentAmount: number;
  cancellationTerms: string;
  agreementRegNo?: string;
  agreementDocHash?: string;
  sellerSigned: boolean;
  buyerSigned: boolean;
  installments: PaymentInstallment[];
  paidTotal: number;
  outstandingBalance: number;
  status: AgreementStatus;
  pauseReason?: string;
  refundAmount?: number;
  lastEventNote?: string;
  txHash?: string;
  createdAt: string;
  updatedAt: string;
}

export interface PassbookRecord {
  parcelId: number;
  passbookNumber: string;
  khataNumber: string;
  mutationOrderNo: string;
  mutationStatus: "Approved & Synced" | "Pending Mutation";
  revenueAuthority: string;
  ownerName: string;
  ownerWallet: string;
  previousOwnerName?: string;
  surveyNumber: string;
  district: string;
  village: string;
  ulpin?: string;
  areaSqFt: number;
  areaSqYards: number;
  areaSqM: number;
  areaAcres: string;
  landClassification: string;
  txHash: string;
  documentHash: string;
  syncedAt: string;
  legalDisclaimer: string;
}

export type PaymentCategory = "SELLER_PURCHASE" | "GOV_REGISTRATION";

export type PaymentStatus = "Pending" | "Processing" | "Successful" | "Failed" | "Refunded";

export type SettlementStatus =
  | "NotInitiated"
  | "CollectedByGateway_SettlementPending"
  | "RouteTransferInitiated"
  | "SettledToSeller";

export interface PaymentRecord {
  paymentId: string;
  propertyId: number;
  transferId?: number;
  buyerId: string;
  sellerId?: string;
  paymentCategory: PaymentCategory;
  amount: number;
  currency: "INR";
  gatewayProvider: "RAZORPAY" | "TELANGANA_BHU_BHARATI";
  gatewayOrderId?: string;
  gatewayPaymentId?: string;
  governmentChallanNumber?: string;
  paymentMethod?: string;
  paymentStatus: PaymentStatus;
  settlementStatus?: SettlementStatus;
  settlementTransferId?: string;
  receiptUrl?: string;
  failureReason?: string;
  createdAt: string;
  verifiedAt?: string;
  updatedAt: string;
}

export interface AgreedSaleTerms {
  propertyId: number;
  transferId?: number;
  sellerWallet: string;
  buyerWallet: string;
  agreedAmountInr: number;
  sellerConfirmed: boolean;
  buyerConfirmed: boolean;
  updatedAt: string;
}

export interface GovFeeBreakdown {
  ratesVerified: boolean;
  status: "VERIFIED_OFFICIAL_RATES" | "GOVERNMENT_GATEWAY_INTEGRATION_PENDING";
  portalUrl: string;
  stampDuty: number | null;
  transferDuty: number | null;
  registrationFee: number | null;
  userCharges: number | null;
  totalPayable: number | null;
  sourceLabel: string;
  missingRequirements: string[];
}

export interface PaymentGatewayStatus {
  razorpayConfigured: boolean;
  razorpayMode: "TEST_MODE" | "LIVE_MODE" | "CREDENTIALS_MISSING";
  razorpayKeyIdPublic: string | null;
  razorpayWebhookConfigured: boolean;
  razorpayRouteConfigured: boolean;
  sellerOnboardingStatus: string;
  govGatewayConfigured: boolean;
  govRatesApiConfigured: boolean;
  govPortalUrl: string;
  govStatusLabel: "AUTHORIZED" | "Government Gateway Integration Pending";
  missingRazorpayEnv: string[];
  missingGovEnv: string[];
}

export interface ApiSuccess<T> {
  ok: true;
  data: T;
}

export interface ApiError {
  ok: false;
  error: string;
}

export type ApiResponse<T> = ApiSuccess<T> | ApiError;

export const PARCEL_STATUS_MAP = ["Active", "InTransfer"] as const;
export const TRANSFER_STATUS_MAP = ["None", "PendingBuyer", "PendingRegistrar", "Completed", "Rejected"] as const;

export function parcelStatusFromChain(value: number | bigint): ParcelStatus {
  return PARCEL_STATUS_MAP[Number(value)] ?? "Active";
}

export function transferStatusFromChain(value: number | bigint): TransferStatus {
  return TRANSFER_STATUS_MAP[Number(value)] ?? "None";
}
