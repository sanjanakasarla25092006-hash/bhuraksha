"use client";

import { createContext, useContext, useEffect, useState, type ReactNode } from "react";

export type LangCode = "en" | "hi" | "te";

const EN = {
  // Topbar & Navbar
  govOfIndia: "Government of India",
  skipToMain: "Skip to main content",
  tagline: "One Nation, One Land Ledger",
  digitalIndiaInit: "Digital India Initiative",
  ministry: "Ministry of Rural Development",
  navHome: "Home",
  navVerify: "Verify",
  navPortals: "Portals",
  navVerifyParcel: "Verify Parcel",
  grpCitizen: "Citizen Portal",
  grpRegistrar: "Registrar",
  grpAdmin: "Administration",
  linkMyParcels: "My Parcels",
  linkTransfer: "Transfer",
  linkApprovals: "Approvals",
  linkWarRoom: "Fraud War-Room",
  linkRegisterParcel: "Register Parcel",
  linkTransferQueue: "Transfer Queue",
  linkBankLien: "Bank LienLock",
  linkAdmin: "Admin",
  connectWallet: "Connect Wallet",
  connecting: "Connecting…",
  useDemo: "Use Demo",

  // Status badges
  statusVerified: "Verified",
  statusPending: "Pending",
  statusBlocked: "Blocked",
  statusDisputed: "Disputed",
  statusOnchain: "On-Chain",

  // Footer
  footerCitizenTitle: "Citizen Portal",
  footerRegTitle: "Registrar & Admin",
  footerLinksTitle: "Related Links",
  footerContactTitle: "Contact & Support",
  footerDesc:
    "BhuRaksha provides a tamper-evident blockchain land registry layer. On-chain records are the source of truth for ownership.",
  footerCopy: "© 2026 BhuRaksha. All rights reserved.",
  footerDisclaimer:
    "Disclaimer: Demonstration platform for blockchain land registry. Data shown may be simulated. Official land records are maintained by State Revenue Departments.",
  footerPrivacy: "Privacy Policy",
  footerTerms: "Terms of Use",
  footerAccessibility: "Accessibility",

  // Homepage
  eyebrow: "BhuRaksha",
  heroTitle: "One Nation, One Land Ledger",
  heroSub:
    "BhuRaksha is a blockchain land registry where every transfer is cryptographically signed by all parties, permanently recorded on-chain, and instantly verifiable by any citizen.",
  verifyBtn: "Verify a Parcel",
  dashboardBtn: "Registrar Dashboard",
  publicVerifyTitle: "Public Verification",
  publicVerifySub: "Search by survey number, district, or ULPIN — no login required",
  searchLabel: "Survey Number or District",
  searchPlaceholder: "e.g. 142/2A, Medak, or 29KA0482017452",
  searchBtn: "Search Registry",
  noticeTitle: "Tamper-Evident Land Ledger:",
  noticeBody:
    "Every parcel combines GIS satellite boundaries, on-chain SHA-256 deed anchoring, 3-of-3 party signatures, and live AI forgery detection.",
  stat1Label: "On-Chain Parcels",
  stat1Val: "Live",
  stat2Label: "Verify Time",
  stat2Val: "< 5 sec",
  stat3Label: "Transfer Signatures",
  stat3Val: "3-of-3",
  stat4Label: "Double-Sale Guard",
  stat4Val: "Active",
  howTitle: "How BhuRaksha Protects Every Property",
  howSub: "A clear, three-step safeguard from registration to instant citizen verification",
  step1Tag: "01 · REGISTER & GEO-ANCHOR",
  step1Title: "Satellite Boundary + SHA-256 Hash",
  step1Desc:
    "Registrars mint each parcel as an immutable on-chain record linked to its GPS coordinates and cryptographic document hash.",
  step2Tag: "02 · 3-OF-3 TRANSFER LOCK",
  step2Title: "Seller, Buyer & Registrar Sign-Off",
  step2Desc:
    "Initiating a sale locks the parcel to InTransfer on-chain, blocking duplicate sales until buyer and registrar sign.",
  step3Tag: "03 · AI GATE & QR VERIFY",
  step3Title: "Pre-Ledger Forgery Block & 5s Lookup",
  step3Desc:
    "AI forensics and SHA-256 checks flag tampered deeds before finalization, while anyone can verify ownership via QR.",
  citizenPortal: "Citizen Portal",
  citizenSub: "Services for property owners and buyers",
  tileVerifyDesc: "Instant public ownership verification",
  tileMyParcelsDesc: "View parcels linked to your wallet",
  tileTransferDesc: "Multi-party signed transfer workflow",
  tileApprovalsDesc: "Review and sign incoming transfers",
  accessBtn: "Access",
  registrarAdminTitle: "Registrar & Admin",
  tileWarRoomDesc: "Live alerts, satellite map, and encroachment detection",
  tileQueueDesc: "Review and finalize pending transfers",
  tileRegDesc: "Mint new land titles with satellite pin-drop",
  tileBankDesc: "Freeze mortgaged land & issue bank NOCs",
  tileAdminDesc: "Grant or revoke registrar roles & view audit trail",
  registeredParcels: "Registered Parcels",
  registeredSub: "Live satellite-mapped records from the on-chain registry",
  loadingParcels: "Loading parcels…",
  aboutTitle: "About BhuRaksha",
  aboutBody:
    "BhuRaksha creates a single, trusted, tamper-evident digital source of truth for land ownership in India. Every transfer requires cryptographic signatures from the seller, buyer, and authorized registrar — with AI-powered document forgery detection and a real-time fraud war-room for government officers.",
  aboutStack:
    "Built on Solidity + Hardhat + OpenZeppelin (ERC-721), Next.js, Prisma + Supabase, and AI forensic document analysis.",
  keyCapabilities: "Key Capabilities",
  tryVerifyBtn: "Try Public Verify",

  // ParcelCard
  parcelWord: "Parcel",
  surveyNoWord: "Survey No.",
  verifySatelliteLink: "Verify & Satellite →",

  // Verify Pages
  verifyPageTitle: "TrustSeal Verification",
  verifyPageSub: "Instant ownership verification anchored to permissioned blockchain records",
  enterUlpinTitle: "Enter ULPIN for Verification",
  enterUlpinSub: "Unique Land Parcel Identification Number — 14 alphanumeric characters",
  verifyNowBtn: "Verify Now",
  verifyingBtn: "Verifying on blockchain...",
  quickDemoUlpins: "Quick demo ULPINs:",
  verifiedTitle: "TrustSeal Certificate — Active",
  labelOwner: "Owner",
  labelArea: "Area",
  labelDistrict: "District",
  labelSurvey: "Survey No.",
  labelLandType: "Land Type",
  labelOnChain: "On-Chain Status",
  labelLiens: "Liens",
  labelDisputes: "Disputes",
  fullChainVerify: "Full Blockchain Verify",
  downloadTrustSeal: "Download TrustSeal PDF",
  shareBtn: "Share",
  copiedBtn: "Link Copied!",
  printBtn: "Print",
  listenBtn: "Listen (Voice Summary)",
  docVerifyTitle: "Verify Title Document (AI & SHA-256 Forgery Check)",
  docVerifySub:
    "Upload any sale deed PDF or image to detect tampering, pasted seals, or on-chain hash mismatches.",
  docFileLabel: "Title Deed (PDF / Image)",
  docCompareLabel: "Compare On-Chain Hash (Optional)",
  docStandaloneOpt: "Standalone AI Forensic Scan",
  verifyDocBtn: "Verify Document",
  analyzingDocBtn: "Analyzing document…",
  verifyIdTitle: "Public Verification",
  verifyIdSub: "Login-free ownership verification — data read directly from permissioned blockchain",
  verifiedOnBhuraksha: "Verified on BhuRaksha",
  currentOwner: "Current Owner",
  scanToVerify: "Scan to verify",
  downloadCertificate: "Download Title Certificate",
  initiateTransferBtn: "Initiate Transfer",
  ownershipHistory: "Immutable Ownership History",

  // Portal Parcels / Transfer / Approvals
  myParcelsSub: "Parcels owned by your connected wallet — read from on-chain records",
  switchDemoAccount: "Switch Demo Account:",
  useMetaMask: "Use MetaMask",
  connectYourWallet: "Connect Your Wallet",
  connectYourWalletSub:
    "Connect MetaMask or pick a Demo Account above to view parcels owned by that address.",
  useDemoSeller: "Use Demo Seller Wallet",
  activeWallet: "Active Wallet:",
  noParcelsFound: "No parcels found",
  noParcelsFoundSub:
    "No registered parcels are currently owned by this wallet. Switch accounts above or complete a transfer.",
  searchPublicRegistry: "Search Public Registry",

  transferPageTitle: "Initiate Transfer",
  transferPageSub: "Seller workflow — initiate a multi-party signed property transfer on BhuRaksha",
  step1SelectParcel: "Step 1 — Select Parcel",
  resetDemoParcels: "Reset Demo Parcels",
  resetting: "Resetting…",
  parcelIdLabel: "Parcel ID",
  quickSelect: "Quick select:",
  buyerWalletLabel: "Buyer Wallet Address",
  newTitleDeedLabel: "New Title Deed (PDF/Image)",
  deedHint: "SHA-256 hash & AI forensic inspection run automatically before registrar approval.",
  signInitiateBtn: "Sign & Initiate Transfer",
  signingInitiating: "Signing & initiating on-chain…",
  sellerSignsDisclaimer:
    "Seller signs first. Buyer and registrar must approve before ownership moves on-chain.",
  transferBlockedTitle: "Transfer Blocked (Double-Sale Guard)",
  tryAnotherParcel: "Try Another Parcel",
  resetDemoState: "Reset Demo State",
  viewWarRoomAlert: "View War-Room Alert →",
  sellerSigRecorded: "Seller Cryptographic Signature Recorded",
  nextStepBuyer: "Next Step: Buyer Approval",
  newTransferBtn: "New Transfer",
  transferProgress: "Transfer Progress",

  approvalsPageTitle: "Buyer Approvals",
  approvalsPageSub: "Review and cryptographically sign incoming property transfers",
  actingAsBuyer: "Acting as Buyer:",
  nextStepQueue: "Next Step: Registrar Queue",
  noPendingApprovals: "No pending buyer approvals for",
  reviewAndSign: "Review & Sign",
  signing: "Signing…",
  rejectBtn: "Reject",

  // Dashboard / Register / Transfers / Bank / Admin
  warRoomHeading: "COMMAND CENTER // REGISTRAR",
  warRoomSub: "Global Threat Intelligence & Satellite Asset Monitoring",
  simDoubleSale: "Simulate Double-Sale",
  simEncroachment: "Simulate Encroachment",
  scanAllParcels: "Scan All Parcels",
  resetDemo: "Reset Demo",
  kpiNetwork: "NETWORK MODE",
  kpiParcels: "SECURED PARCELS",
  kpiEscrow: "PENDING ESCROW",
  kpiThreats: "ACTIVE THREATS",
  liveThreatFeed: "LIVE THREAT FEED",
  districtSatMap: "District Satellite Parcel Map",
  resolveBtn: "Resolve",

  regPageTitle: "Register New Parcel",
  regPageSub:
    "Registrar-only: pin coordinates on live satellite imagery & mint ERC-721 land title token",
  regFormTitle: "Parcel Registration & GIS Pin-Drop",
  autoFillSample: "Auto-Fill Sample Parcel",
  mapPickHint:
    "Click anywhere on the Satellite Map to set plot coordinates (auto-checks boundary overlap):",
  registerParcelBtn: "Register Parcel",
  registeringBtn: "Registering on blockchain…",

  queuePageTitle: "Registrar Transfer Queue",
  queuePageSub:
    "Review documents, AI integrity reports, and finalize on-chain with cryptographic signature",
  runAiCheck: "Run AI Integrity Check",
  finalizeOnChain: "Finalize on Chain",
  finalizing: "Finalizing…",
  rejectTransfer: "Reject Transfer",

  bankPageTitle: "Bank LienLock & Mortgage Portal",
  bankPageSub:
    "Prevent fraudulent resale of mortgaged land — freeze property transfers until the lending bank issues a cryptographic NOC",
  bankCredsTitle: "Lending Institution Credentials",
  bankNameLabel: "Bank / NBFC Name",
  loanAmountLabel: "Sanctioned Loan Amount",
  placeLienBtn: "Place Bank LienLock",
  releaseLienBtn: "Issue Bank NOC (Release Lien)",

  adminPageTitle: "Government Admin Panel",
  adminPageSub: "Grant or revoke REGISTRAR_ROLE on the permissioned blockchain network",
  autoFillOfficer: "Auto-Fill Sample Officer",
  officerNameLabel: "Officer Name (optional)",
  grantWalletLabel: "Wallet to grant REGISTRAR_ROLE",
  grantRoleBtn: "Grant Registrar Role",
  authAccountsTitle: "Authorized Accounts & Roles",
  auditTrailTitle: "System Audit Trail",
};

type TranslationMap = typeof EN;

const HI: TranslationMap = {
  govOfIndia: "भारत सरकार",
  skipToMain: "मुख्य सामग्री पर जाएं",
  tagline: "एक राष्ट्र, एक भूमि खाता",
  digitalIndiaInit: "डिजिटल इंडिया पहल",
  ministry: "ग्रामीण विकास मंत्रालय",
  navHome: "होम",
  navVerify: "सत्यापन",
  navPortals: "पोर्टल",
  navVerifyParcel: "भूमि सत्यापित करें",
  grpCitizen: "नागरिक पोर्टल",
  grpRegistrar: "पंजीयक",
  grpAdmin: "प्रशासन",
  linkMyParcels: "मेरे पार्सल",
  linkTransfer: "हस्तांतरण",
  linkApprovals: "अनुमोदन",
  linkWarRoom: "धोखाधड़ी वार-रूम",
  linkRegisterParcel: "पार्सल पंजीकृत करें",
  linkTransferQueue: "हस्तांतरण कतार",
  linkBankLien: "बैंक लियन-लॉक",
  linkAdmin: "प्रशासन",
  connectWallet: "वॉलेट जोड़ें",
  connecting: "जुड़ रहा है…",
  useDemo: "डेमो उपयोग करें",

  statusVerified: "सत्यापित",
  statusPending: "लंबित",
  statusBlocked: "अवरुद्ध",
  statusDisputed: "विवादित",
  statusOnchain: "ऑन-चेन",

  footerCitizenTitle: "नागरिक पोर्टल",
  footerRegTitle: "पंजीयक एवं प्रशासन",
  footerLinksTitle: "संबंधित लिंक",
  footerContactTitle: "संपर्क और सहायता",
  footerDesc:
    "भूरक्षा एक छेड़छाड़-रोधी ब्लॉकचेन भूमि रजिस्ट्री परत प्रदान करता है। स्वामित्व के लिए ऑन-चेन रिकॉर्ड ही सत्य का स्रोत हैं।",
  footerCopy: "© 2026 भूरक्षा (BhuRaksha)। सर्वाधिकार सुरक्षित।",
  footerDisclaimer:
    "अस्वीकरण: ब्लॉकचेन भूमि रजिस्ट्री के लिए प्रदर्शन मंच। आधिकारिक भूमि रिकॉर्ड राज्य राजस्व विभागों द्वारा बनाए रखे जाते हैं।",
  footerPrivacy: "गोपनीयता नीति",
  footerTerms: "उपयोग की शर्तें",
  footerAccessibility: "सुलभता",

  eyebrow: "भूरक्षा (BhuRaksha)",
  heroTitle: "एक राष्ट्र, एक भूमि खाता",
  heroSub:
    "भूरक्षा एक ब्लॉकचेन भूमि रजिस्ट्री है जहाँ प्रत्येक हस्तांतरण सभी पक्षों द्वारा क्रिप्टोग्राफ़िक रूप से हस्ताक्षरित, ऑन-चेन स्थायी रूप से दर्ज और किसी भी नागरिक द्वारा तुरंत सत्यापन योग्य है।",
  verifyBtn: "पार्सल सत्यापित करें",
  dashboardBtn: "पंजीयक डैशबोर्ड",
  publicVerifyTitle: "सार्वजनिक सत्यापन",
  publicVerifySub: "सर्वे नंबर, जिले या ULPIN से खोजें — लॉगिन की आवश्यकता नहीं",
  searchLabel: "सर्वे नंबर या जिला",
  searchPlaceholder: "जैसे 142/2A, Medak, या 29KA0482017452",
  searchBtn: "रजिस्ट्री खोजें",
  noticeTitle: "छेड़छाड़-रोधी भूमि बही:",
  noticeBody:
    "प्रत्येक पार्सल में GIS सैटेलाइट सीमाएं, ऑन-चेन SHA-256 विलेख हैश, 3-में-से-3 हस्ताक्षर और लाइव AI जालसाजी पहचान शामिल है।",
  stat1Label: "ऑन-चेन पार्सल",
  stat1Val: "लाइव",
  stat2Label: "सत्यापन समय",
  stat2Val: "< 5 सेकंड",
  stat3Label: "हस्तांतरण हस्ताक्षर",
  stat3Val: "3-में-से-3",
  stat4Label: "दोहरी बिक्री सुरक्षा",
  stat4Val: "सक्रिय",
  howTitle: "भूरक्षा हर संपत्ति की रक्षा कैसे करता है",
  howSub: "पंजीकरण से लेकर त्वरित नागरिक सत्यापन तक तीन-चरणीय सुरक्षा",
  step1Tag: "01 · पंजीकरण एवं भू-एन्कर",
  step1Title: "सैटेलाइट सीमा + SHA-256 हैश",
  step1Desc:
    "पंजीयक प्रत्येक पार्सल को GPS निर्देशांक और क्रिप्टोग्राफ़िक दस्तावेज़ हैश से जुड़े अपरिवर्तनीय ऑन-चेन रिकॉर्ड के रूप में दर्ज करते हैं।",
  step2Tag: "02 · 3-में-से-3 हस्तांतरण लॉक",
  step2Title: "विक्रेता, खरीदार और पंजीयक हस्ताक्षर",
  step2Desc:
    "बिक्री शुरू करने पर पार्सल ऑन-चेन लॉक हो जाता है, जिससे खरीदार और पंजीयक के हस्ताक्षर तक दोहरी बिक्री रुक जाती है।",
  step3Tag: "03 · AI जांच एवं QR सत्यापन",
  step3Title: "पूर्व-बही जालसाजी रोक और 5s खोज",
  step3Desc:
    "AI फोरेंसिक और SHA-256 जांच अंतिम मंजूरी से पहले नकली विलेख को पकड़ती है और कोई भी QR से स्वामित्व सत्यापित कर सकता है।",
  citizenPortal: "नागरिक पोर्टल",
  citizenSub: "संपत्ति मालिकों और खरीदारों के लिए सेवाएं",
  tileVerifyDesc: "त्वरित सार्वजनिक स्वामित्व सत्यापन",
  tileMyParcelsDesc: "अपने वॉलेट से जुड़े पार्सल देखें",
  tileTransferDesc: "बहु-पक्षीय हस्ताक्षरित हस्तांतरण प्रक्रिया",
  tileApprovalsDesc: "आने वाले हस्तांतरण की समीक्षा और हस्ताक्षर करें",
  accessBtn: "खोलें",
  registrarAdminTitle: "पंजीयक एवं प्रशासन",
  tileWarRoomDesc: "लाइव अलर्ट, सैटेलाइट मानचित्र और अतिक्रमण पहचान",
  tileQueueDesc: "लंबित हस्तांतरण की समीक्षा और अंतिम मंजूरी करें",
  tileRegDesc: "सैटेलाइट पिन-ड्रॉप के साथ नए भूमि शीर्षक दर्ज करें",
  tileBankDesc: "गिरवी भूमि को फ्रीज करें और बैंक NOC जारी करें",
  tileAdminDesc: "पंजीयक भूमिकाएं दें/हटाएं और ऑडिट लॉग देखें",
  registeredParcels: "पंजीकृत पार्सल",
  registeredSub: "ऑन-चेन रजिस्ट्री से लाइव सैटेलाइट रिकॉर्ड",
  loadingParcels: "पार्सल लोड हो रहे हैं…",
  aboutTitle: "भूरक्षा के बारे में",
  aboutBody:
    "भूरक्षा भारत में भूमि स्वामित्व के लिए एक विश्वसनीय, छेड़छाड़-रोधी डिजिटल स्रोत बनाता है। प्रत्येक हस्तांतरण के लिए विक्रेता, खरीदार और अधिकृत पंजीयक के हस्ताक्षर आवश्यक हैं — AI दस्तावेज़ जालसाजी जांच और लाइव वार-रूम के साथ।",
  aboutStack:
    "Solidity + Hardhat + OpenZeppelin (ERC-721), Next.js, Prisma + Supabase और AI फोरेंसिक विश्लेषण पर निर्मित।",
  keyCapabilities: "मुख्य क्षमताएं",
  tryVerifyBtn: "सार्वजनिक सत्यापन आज़माएं",

  parcelWord: "पार्सल",
  surveyNoWord: "सर्वे नं.",
  verifySatelliteLink: "सत्यापन और सैटेलाइट →",

  verifyPageTitle: "ट्रस्टसील सत्यापन",
  verifyPageSub: "अनुमति-प्राप्त ब्लॉकचेन रिकॉर्ड से जुड़ा त्वरित स्वामित्व सत्यापन",
  enterUlpinTitle: "सत्यापन के लिए ULPIN दर्ज करें",
  enterUlpinSub: "यूनिक लैंड पार्सल आइडेंटिफिकेशन नंबर — 14 अक्षरांकीय कोड",
  verifyNowBtn: "अभी सत्यापित करें",
  verifyingBtn: "ब्लॉकचेन पर सत्यापन हो रहा है...",
  quickDemoUlpins: "त्वरित डेमो ULPIN:",
  verifiedTitle: "ट्रस्टसील प्रमाणपत्र — सक्रिय",
  labelOwner: "मालिक",
  labelArea: "क्षेत्रफल",
  labelDistrict: "जिला",
  labelSurvey: "सर्वे नं.",
  labelLandType: "भूमि प्रकार",
  labelOnChain: "ऑन-चेन स्थिति",
  labelLiens: "ऋण भार (Lien)",
  labelDisputes: "विवाद",
  fullChainVerify: "पूर्ण ब्लॉकचेन सत्यापन",
  downloadTrustSeal: "ट्रस्टसील PDF डाउनलोड करें",
  shareBtn: "साझा करें",
  copiedBtn: "लिंक कॉपी हो गया!",
  printBtn: "प्रिंट करें",
  listenBtn: "सुनें (ऑडियो सारांश)",
  docVerifyTitle: "शीर्षक दस्तावेज़ सत्यापित करें (AI एवं SHA-256 जांच)",
  docVerifySub:
    "छेड़छाड़, नकली मुहर या ऑन-चेन हैश बेमेल का पता लगाने के लिए कोई भी सेल डीड PDF या छवि अपलोड करें।",
  docFileLabel: "सेल डीड (PDF / छवि)",
  docCompareLabel: "ऑन-चेन हैश से तुलना करें (वैकल्पिक)",
  docStandaloneOpt: "स्टैंडअलोन AI फोरेंसिक स्कैन",
  verifyDocBtn: "दस्तावेज़ सत्यापित करें",
  analyzingDocBtn: "दस्तावेज़ का विश्लेषण हो रहा है…",
  verifyIdTitle: "सार्वजनिक सत्यापन",
  verifyIdSub: "लॉगिन-मुक्त स्वामित्व सत्यापन — सीधे ब्लॉकचेन से पठित डेटा",
  verifiedOnBhuraksha: "भूरक्षा पर सत्यापित",
  currentOwner: "वर्तमान मालिक",
  scanToVerify: "सत्यापित करने के लिए स्कैन करें",
  downloadCertificate: "शीर्षक प्रमाणपत्र डाउनलोड करें",
  initiateTransferBtn: "हस्तांतरण शुरू करें",
  ownershipHistory: "अपरिवर्तनीय स्वामित्व इतिहास",

  myParcelsSub: "आपके कनेक्टेड वॉलेट के स्वामित्व वाले पार्सल",
  switchDemoAccount: "डेमो खाता बदलें:",
  useMetaMask: "MetaMask उपयोग करें",
  connectYourWallet: "अपना वॉलेट जोड़ें",
  connectYourWalletSub:
    "उस पते के पार्सल देखने के लिए MetaMask जोड़ें या ऊपर से डेमो खाता चुनें।",
  useDemoSeller: "डेमो विक्रेता वॉलेट उपयोग करें",
  activeWallet: "सक्रिय वॉलेट:",
  noParcelsFound: "कोई पार्सल नहीं मिला",
  noParcelsFoundSub: "इस वॉलेट के नाम कोई पंजीकृत पार्सल नहीं है। ऊपर से खाता बदलें।",
  searchPublicRegistry: "सार्वजनिक रजिस्ट्री खोजें",

  transferPageTitle: "हस्तांतरण प्रारंभ करें",
  transferPageSub: "विक्रेता कार्यप्रवाह — भूरक्षा पर बहु-पक्षीय हस्ताक्षरित हस्तांतरण शुरू करें",
  step1SelectParcel: "चरण 1 — पार्सल चुनें",
  resetDemoParcels: "डेमो पार्सल रीसेट करें",
  resetting: "रीसेट हो रहा है…",
  parcelIdLabel: "पार्सल ID",
  quickSelect: "त्वरित चयन:",
  buyerWalletLabel: "खरीदार वॉलेट पता",
  newTitleDeedLabel: "नया शीर्षक विलेख (PDF/छवि)",
  deedHint: "पंजीयक अनुमोदन से पहले SHA-256 हैश और AI फोरेंसिक जांच स्वतः चलती है।",
  signInitiateBtn: "हस्ताक्षर करें और हस्तांतरण शुरू करें",
  signingInitiating: "हस्ताक्षर एवं ऑन-चेन प्रारंभ हो रहा है…",
  sellerSignsDisclaimer:
    "विक्रेता पहले हस्ताक्षर करता है। स्वामित्व बदलने से पहले खरीदार और पंजीयक की मंजूरी आवश्यक है।",
  transferBlockedTitle: "हस्तांतरण अवरुद्ध (दोहरी बिक्री सुरक्षा)",
  tryAnotherParcel: "दूसरा पार्सल आज़माएं",
  resetDemoState: "डेमो स्थिति रीसेट करें",
  viewWarRoomAlert: "वार-रूम अलर्ट देखें →",
  sellerSigRecorded: "विक्रेता क्रिप्टोग्राफ़िक हस्ताक्षर दर्ज",
  nextStepBuyer: "अगला चरण: खरीदार अनुमोदन",
  newTransferBtn: "नया हस्तांतरण",
  transferProgress: "हस्तांतरण प्रगति",

  approvalsPageTitle: "खरीदार अनुमोदन",
  approvalsPageSub: "आने वाले संपत्ति हस्तांतरण की समीक्षा और क्रिप्टोग्राफ़िक हस्ताक्षर करें",
  actingAsBuyer: "खरीदार के रूप में:",
  nextStepQueue: "अगला चरण: पंजीयक कतार",
  noPendingApprovals: "के लिए कोई लंबित खरीदार अनुमोदन नहीं:",
  reviewAndSign: "समीक्षा एवं हस्ताक्षर करें",
  signing: "हस्ताक्षर हो रहे हैं…",
  rejectBtn: "अस्वीकार करें",

  warRoomHeading: "कमांड सेंटर // पंजीयक",
  warRoomSub: "वैश्विक खतरा आसूचना एवं सैटेलाइट संपत्ति निगरानी",
  simDoubleSale: "दोहरी बिक्री सिमुलेट करें",
  simEncroachment: "अतिक्रमण सिमुलेट करें",
  scanAllParcels: "सभी पार्सल स्कैन करें",
  resetDemo: "डेमो रीसेट",
  kpiNetwork: "नेटवर्क मोड",
  kpiParcels: "सुरक्षित पार्सल",
  kpiEscrow: "लंबित एस्क्रो",
  kpiThreats: "सक्रिय खतरे",
  liveThreatFeed: "लाइव खतरा फ़ीड",
  districtSatMap: "जिला सैटेलाइट पार्सल मानचित्र",
  resolveBtn: "सुलझाएं",

  regPageTitle: "नया पार्सल पंजीकृत करें",
  regPageSub:
    "केवल पंजीयक: लाइव सैटेलाइट मानचित्र पर निर्देशांक चुनें और ERC-721 शीर्षक टोकन बनाएं",
  regFormTitle: "पार्सल पंजीकरण एवं GIS पिन-ड्रॉप",
  autoFillSample: "नमूना पार्सल स्वतः भरें",
  mapPickHint:
    "प्लॉट निर्देशांक सेट करने के लिए सैटेलाइट मानचित्र पर कहीं भी क्लिक करें (सीमा ओवरलैप स्वतः जांचा जाता है):",
  registerParcelBtn: "पार्सल पंजीकृत करें",
  registeringBtn: "ब्लॉकचेन पर पंजीकरण हो रहा है…",

  queuePageTitle: "पंजीयक हस्तांतरण कतार",
  queuePageSub:
    "दस्तावेज़, AI रिपोर्ट जांचें और क्रिप्टोग्राफ़िक हस्ताक्षर से ऑन-चेन अंतिम रूप दें",
  runAiCheck: "AI अखंडता जांच चलाएं",
  finalizeOnChain: "ऑन-चेन अंतिम करें",
  finalizing: "अंतिम रूप दिया जा रहा है…",
  rejectTransfer: "हस्तांतरण अस्वीकार करें",

  bankPageTitle: "बैंक लियन-लॉक और बंधक पोर्टल",
  bankPageSub:
    "गिरवी भूमि की धोखाधड़ी बिक्री रोकें — बैंक NOC जारी होने तक हस्तांतरण फ्रीज रखें",
  bankCredsTitle: "ऋणदाता संस्थान विवरण",
  bankNameLabel: "बैंक / NBFC का नाम",
  loanAmountLabel: "स्वीकृत ऋण राशि",
  placeLienBtn: "बैंक लियन-लॉक लगाएं",
  releaseLienBtn: "बैंक NOC जारी करें (लियन हटाएं)",

  adminPageTitle: "सरकारी व्यवस्थापक पैनल",
  adminPageSub: "अनुमति-प्राप्त ब्लॉकचेन नेटवर्क पर REGISTRAR_ROLE दें या हटाएं",
  autoFillOfficer: "नमूना अधिकारी भरें",
  officerNameLabel: "अधिकारी का नाम (वैकल्पिक)",
  grantWalletLabel: "REGISTRAR_ROLE देने के लिए वॉलेट",
  grantRoleBtn: "पंजीयक भूमिका दें",
  authAccountsTitle: "अधिकृत खाते एवं भूमिकाएं",
  auditTrailTitle: "सिस्टम ऑडिट ट्रेल",
};

const TE: TranslationMap = {
  govOfIndia: "భారత ప్రభుత్వం",
  skipToMain: "ప్రధాన విషయానికి వెళ్ళండి",
  tagline: "ఒకే దేశం, ఒకే భూమి ఖాతా",
  digitalIndiaInit: "డిజిటల్ ఇండియా కార్యక్రమం",
  ministry: "గ్రామీణాభివృద్ధి మంత్రిత్వ శాఖ",
  navHome: "హోమ్",
  navVerify: "ధృవీకరణ",
  navPortals: "పోర్టల్స్",
  navVerifyParcel: "భూమిని ధృవీకరించండి",
  grpCitizen: "పౌర పోర్టల్",
  grpRegistrar: "రిజిస్ట్రార్",
  grpAdmin: "పరిపాలన",
  linkMyParcels: "నా భూములు",
  linkTransfer: "బదిలీ",
  linkApprovals: "ఆమోదాలు",
  linkWarRoom: "మోసం వార్-రూమ్",
  linkRegisterParcel: "భూమి నమోదు",
  linkTransferQueue: "బదిలీ క్యూ",
  linkBankLien: "బ్యాంక్ లియన్-లాక్",
  linkAdmin: "అడ్మిన్",
  connectWallet: "వాలెట్ కనెక్ట్ చేయండి",
  connecting: "కనెక్ట్ అవుతోంది…",
  useDemo: "డెమో వాడండి",

  statusVerified: "ధృవీకరించబడింది",
  statusPending: "పెండింగ్",
  statusBlocked: "నిరోధించబడింది",
  statusDisputed: "వివాదాస్పదం",
  statusOnchain: "ఆన్-చెయిన్",

  footerCitizenTitle: "పౌర పోర్టల్",
  footerRegTitle: "రిజిస్ట్రార్ & అడ్మిన్",
  footerLinksTitle: "సంబంధిత లింకులు",
  footerContactTitle: "సంప్రదింపు & సహాయం",
  footerDesc:
    "భూరక్ష ట్యాంపర్-ప్రూఫ్ బ్లాక్‌చెయిన్ భూమి రిజిస్ట్రీని అందిస్తుంది. యాజమాన్యానికి ఆన్-చెయిన్ రికార్డులే అసలు ఆధారం.",
  footerCopy: "© 2026 భూరక్ష (BhuRaksha). అన్ని హక్కులు ప్రత్యేకించబడినవి.",
  footerDisclaimer:
    "గమనిక: బ్లాక్‌చెయిన్ భూమి రిజిస్ట్రీ ప్రదర్శన వేదిక. అధికారిక భూ రికార్డులను రాష్ట్ర రెవెన్యూ శాఖలు నిర్వహిస్తాయి.",
  footerPrivacy: "గోప్యతా విధానం",
  footerTerms: "వినియోగ నిబంధనలు",
  footerAccessibility: "సౌలభ్యం",

  eyebrow: "భూరక్ష (BhuRaksha)",
  heroTitle: "ఒకే దేశం, ఒకే భూమి ఖాతా",
  heroSub:
    "భూరక్ష అనేది బ్లాక్‌చెయిన్ భూమి రిజిస్ట్రీ — ప్రతి బదిలీ అన్ని పక్షాల డిజిటల్ సంతకాలతో శాశ్వతంగా నమోదై, ఎవరైనా వెంటనే ధృవీకరించవచ్చు.",
  verifyBtn: "భూమిని ధృవీకరించండి",
  dashboardBtn: "రిజిస్ట్రార్ డ్యాష్‌బోర్డ్",
  publicVerifyTitle: "ప్రజా ధృవీకరణ",
  publicVerifySub: "సర్వే నంబర్, జిల్లా లేదా ULPIN ద్వారా వెతకండి — లాగిన్ అవసరం లేదు",
  searchLabel: "సర్వే నంబర్ లేదా జిల్లా",
  searchPlaceholder: "ఉదా. 142/2A, Medak, లేదా 29KA0482017452",
  searchBtn: "రిజిస్ట్రీలో వెతకండి",
  noticeTitle: "ట్యాంపర్-ప్రూఫ్ భూమి లెడ్జర్:",
  noticeBody:
    "ప్రతి ప్లాట్‌లో GIS శాటిలైట్ సరిహద్దులు, ఆన్-చెయిన్ SHA-256 డాక్యుమెంట్ హ్యాష్, 3-కి-3 సంతకాలు మరియు లైవ్ AI ఫోర్జరీ గుర్తింపు ఉంటాయి.",
  stat1Label: "ఆన్-చెయిన్ భూములు",
  stat1Val: "లైవ్",
  stat2Label: "ధృవీకరణ సమయం",
  stat2Val: "< 5 సెకన్లు",
  stat3Label: "బదిలీ సంతకాలు",
  stat3Val: "3-కి-3",
  stat4Label: "డబుల్-సేల్ రక్షణ",
  stat4Val: "సక్రియం",
  howTitle: "భూరక్ష ప్రతి ఆస్తిని ఎలా రక్షిస్తుంది",
  howSub: "నమోదు నుండి తక్షణ ప్రజా ధృవీకరణ వరకు 3-దశల రక్షణ",
  step1Tag: "01 · నమోదు & జియో-యాంకర్",
  step1Title: "శాటిలైట్ సరిహద్దు + SHA-256 హ్యాష్",
  step1Desc:
    "రిజిస్ట్రార్లు ప్రతి భూమిని GPS కోఆర్డినేట్లు మరియు డాక్యుమెంట్ హ్యాష్‌తో ఆన్-చెయిన్ రికార్డుగా నమోదు చేస్తారు.",
  step2Tag: "02 · 3-కి-3 బదిలీ లాక్",
  step2Title: "అమ్మకందారు, కొనుగోలుదారు & రిజిస్ట్రార్ సంతకాలు",
  step2Desc:
    "బదిలీ ప్రారంభించగానే భూమి ఆన్-చెయిన్‌లో లాక్ అవుతుంది, కాబట్టి ఒకే భూమిని రెండుసార్లు అమ్మడం అసాధ్యం.",
  step3Tag: "03 · AI గేట్ & QR ధృవీకరణ",
  step3Title: "నకిలీ పత్రాల నిరోధం & 5 సెకన్ల తనిఖీ",
  step3Desc:
    "తుది ఆమోదానికి ముందే AI & SHA-256 తనిఖీలు నకిలీ పత్రాలను పట్టుకుంటాయి; ఎవరైనా QR ద్వారా తనిఖీ చేయవచ్చు.",
  citizenPortal: "పౌర పోర్టల్",
  citizenSub: "భూయజమానులు మరియు కొనుగోలుదారుల సేవలు",
  tileVerifyDesc: "తక్షణ ప్రజా యాజమాన్య ధృవీకరణ",
  tileMyParcelsDesc: "మీ వాలెట్‌కు ఉన్న భూములను చూడండి",
  tileTransferDesc: "బహుళ-పక్ష డిజిటల్ సంతకాల బదిలీ",
  tileApprovalsDesc: "వచ్చిన బదిలీ అభ్యర్థనలపై సంతకం చేయండి",
  accessBtn: "తెరవండి",
  registrarAdminTitle: "రిజిస్ట్రార్ & అడ్మిన్",
  tileWarRoomDesc: "లైవ్ అలర్ట్‌లు, శాటిలైట్ మ్యాప్ & ఆక్రమణ గుర్తింపు",
  tileQueueDesc: "పెండింగ్ బదిలీలను పరిశీలించి ఖరారు చేయండి",
  tileRegDesc: "శాటిలైట్ పిన్-డ్రాప్‌తో కొత్త భూములను నమోదు చేయండి",
  tileBankDesc: "తాకట్టు భూములను ఫ్రీజ్ చేసి బ్యాంక్ NOC ఇవ్వండి",
  tileAdminDesc: "రిజిస్ట్రార్ పాత్రలు ఇవ్వండి/తొలగించండి & ఆడిట్ చూడండి",
  registeredParcels: "నమోదైన భూములు",
  registeredSub: "ఆన్-చెయిన్ రిజిస్ట్రీ నుండి లైవ్ శాటిలైట్ రికార్డులు",
  loadingParcels: "భూములు లోడ్ అవుతున్నాయి…",
  aboutTitle: "భూరక్ష గురించి",
  aboutBody:
    "భూరక్ష భారతదేశంలో భూ యాజమాన్యానికి నమ్మకమైన, ట్యాంపర్-ప్రూఫ్ డిజిటల్ ఆధారాన్ని అందిస్తుంది. ప్రతి బదిలీకి అమ్మకందారు, కొనుగోలుదారు మరియు రిజిస్ట్రార్ సంతకాలు తప్పనిసరి.",
  aboutStack:
    "Solidity + Hardhat + OpenZeppelin (ERC-721), Next.js, Prisma + Supabase మరియు AI ఫోర్జరీ విశ్లేషణతో రూపొందించబడింది.",
  keyCapabilities: "ప్రధాన సామర్థ్యాలు",
  tryVerifyBtn: "ప్రజా ధృవీకరణ ప్రయత్నించండి",

  parcelWord: "పార్సెల్",
  surveyNoWord: "సర్వే నం.",
  verifySatelliteLink: "ధృవీకరణ & శాటిలైట్ →",

  verifyPageTitle: "ట్రస్ట్‌సీల్ ధృవీకరణ",
  verifyPageSub: "బ్లాక్‌చెయిన్ రికార్డులతో తక్షణ యాజమాన్య ధృవీకరణ",
  enterUlpinTitle: "ధృవీకరణ కోసం ULPIN నమోదు చేయండి",
  enterUlpinSub: "ప్రత్యేక భూమి గుర్తింపు సంఖ్య — 14 అక్షరాలు/అంకెలు",
  verifyNowBtn: "ఇప్పుడే ధృవీకరించండి",
  verifyingBtn: "బ్లాక్‌చెయిన్‌లో తనిఖీ చేస్తోంది...",
  quickDemoUlpins: "త్వరిత డెమో ULPINలు:",
  verifiedTitle: "ట్రస్ట్‌సీల్ సర్టిఫికెట్ — యాక్టివ్",
  labelOwner: "యజమాని",
  labelArea: "విస్తీర్ణం",
  labelDistrict: "జిల్లా",
  labelSurvey: "సర్వే నం.",
  labelLandType: "భూమి రకం",
  labelOnChain: "ఆన్-చెయిన్ స్థితి",
  labelLiens: "బ్యాంక్ తనఖా",
  labelDisputes: "వివాదాలు",
  fullChainVerify: "పూర్తి బ్లాక్‌చెయిన్ ధృవీకరణ",
  downloadTrustSeal: "ట్రస్ట్‌సీల్ PDF డౌన్‌లోడ్",
  shareBtn: "షేర్",
  copiedBtn: "లింక్ కాపీ అయింది!",
  printBtn: "ప్రింట్",
  listenBtn: "వినండి (ఆడియో వివరణ)",
  docVerifyTitle: "టైటిల్ డాక్యుమెంట్ ధృవీకరణ (AI & SHA-256 తనిఖీ)",
  docVerifySub:
    "నకిలీ సీలు, మార్చిన సంఖ్యలు లేదా హ్యాష్ తేడాలను గుర్తించడానికి ఏదైనా సేల్ డీడ్ PDF/చిత్రాన్ని అప్‌లోడ్ చేయండి.",
  docFileLabel: "సేల్ డీడ్ (PDF / చిత్రం)",
  docCompareLabel: "ఆన్-చెయిన్ హ్యాష్‌తో పోల్చండి (ఐచ్ఛికం)",
  docStandaloneOpt: "స్టాండ్‌అలోన్ AI ఫోరెన్సిక్ స్కాన్",
  verifyDocBtn: "డాక్యుమెంట్ ధృవీకరించండి",
  analyzingDocBtn: "డాక్యుమెంట్ పరిశీలిస్తోంది…",
  verifyIdTitle: "ప్రజా ధృవీకరణ",
  verifyIdSub: "లాగిన్ అవసరం లేని యాజమాన్య ధృవీకరణ — నేరుగా బ్లాక్‌చెయిన్ నుండి",
  verifiedOnBhuraksha: "భూరక్షలో ధృవీకరించబడింది",
  currentOwner: "ప్రస్తుత యజమాని",
  scanToVerify: "ధృవీకరించడానికి స్కాన్ చేయండి",
  downloadCertificate: "టైటిల్ సర్టిఫికెట్ డౌన్‌లోడ్",
  initiateTransferBtn: "బదిలీ ప్రారంభించండి",
  ownershipHistory: "మార్చలేని యాజమాన్య చరిత్ర",

  myParcelsSub: "మీ వాలెట్‌కు ఉన్న భూములు — ఆన్-చెయిన్ రికార్డుల నుండి",
  switchDemoAccount: "డెమో ఖాతా మార్చండి:",
  useMetaMask: "MetaMask వాడండి",
  connectYourWallet: "మీ వాలెట్ కనెక్ట్ చేయండి",
  connectYourWalletSub:
    "ఆ చిరునామాలో ఉన్న భూములను చూడటానికి MetaMask కనెక్ట్ చేయండి లేదా పైన డెమో ఖాతా ఎంచుకోండి.",
  useDemoSeller: "డెమో అమ్మకందారు వాలెట్ వాడండి",
  activeWallet: "యాక్టివ్ వాలెట్:",
  noParcelsFound: "భూములు కనుగొనబడలేదు",
  noParcelsFoundSub: "ఈ వాలెట్‌పై నమోదైన భూములు లేవు. పైన ఖాతాను మార్చండి.",
  searchPublicRegistry: "పబ్లిక్ రిజిస్ట్రీలో వెతకండి",

  transferPageTitle: "బదిలీ ప్రారంభించండి",
  transferPageSub: "అమ్మకందారు దశ — బహుళ-పక్ష డిజిటల్ సంతకాల బదిలీని ప్రారంభించండి",
  step1SelectParcel: "దశ 1 — భూమిని ఎంచుకోండి",
  resetDemoParcels: "డెమో భూములు రీసెట్",
  resetting: "రీసెట్ అవుతోంది…",
  parcelIdLabel: "పార్సెల్ ID",
  quickSelect: "త్వరిత ఎంపిక:",
  buyerWalletLabel: "కొనుగోలుదారు వాలెట్ చిరునామా",
  newTitleDeedLabel: "కొత్త టైటిల్ డీడ్ (PDF/చిత్రం)",
  deedHint: "రిజిస్ట్రార్ ఆమోదానికి ముందే SHA-256 హ్యాష్ & AI తనిఖీ స్వయంచాలకంగా జరుగుతాయి.",
  signInitiateBtn: "సంతకం చేసి బదిలీ ప్రారంభించండి",
  signingInitiating: "సంతకం & ఆన్-చెయిన్ నమోదు జరుగుతోంది…",
  sellerSignsDisclaimer:
    "ముందు అమ్మకందారు సంతకం చేస్తారు. యాజమాన్యం మారడానికి కొనుగోలుదారు మరియు రిజిస్ట్రార్ ఆమోదం తప్పనిసరి.",
  transferBlockedTitle: "బదిలీ నిరోధించబడింది (డబుల్-సేల్ రక్షణ)",
  tryAnotherParcel: "మరో భూమిని ప్రయత్నించండి",
  resetDemoState: "డెమో స్థితి రీసెట్",
  viewWarRoomAlert: "వార్-రూమ్ అలర్ట్ చూడండి →",
  sellerSigRecorded: "అమ్మకందారు డిజిటల్ సంతకం నమోదైంది",
  nextStepBuyer: "తదుపరి దశ: కొనుగోలుదారు ఆమోదం",
  newTransferBtn: "కొత్త బదిలీ",
  transferProgress: "బదిలీ పురోగతి",

  approvalsPageTitle: "కొనుగోలుదారు ఆమోదాలు",
  approvalsPageSub: "వచ్చిన ఆస్తి బదిలీలను పరిశీలించి డిజిటల్ సంతకం చేయండి",
  actingAsBuyer: "కొనుగోలుదారుగా:",
  nextStepQueue: "తదుపరి దశ: రిజిస్ట్రార్ క్యూ",
  noPendingApprovals: "పెండింగ్ ఆమోదాలు లేవు:",
  reviewAndSign: "పరిశీలించి సంతకం చేయండి",
  signing: "సంతకం చేస్తోంది…",
  rejectBtn: "తిరస్కరించండి",

  warRoomHeading: "కమాండ్ సెంటర్ // రిజిస్ట్రార్",
  warRoomSub: "రియల్-టైమ్ మోసం నిఘా & శాటిలైట్ ఆస్తి పర్యవేక్షణ",
  simDoubleSale: "డబుల్-సేల్ సిమ్యులేట్",
  simEncroachment: "ఆక్రమణ సిమ్యులేట్",
  scanAllParcels: "అన్ని భూములు స్కాన్ చేయండి",
  resetDemo: "డెమో రీసెట్",
  kpiNetwork: "నెట్‌వర్క్ మోడ్",
  kpiParcels: "భద్రమైన భూములు",
  kpiEscrow: "పెండింగ్ బదిలీలు",
  kpiThreats: "యాక్టివ్ హెచ్చరికలు",
  liveThreatFeed: "లైవ్ హెచ్చరికల ఫీడ్",
  districtSatMap: "జిల్లా శాటిలైట్ భూమి మ్యాప్",
  resolveBtn: "పరిష్కరించు",

  regPageTitle: "కొత్త భూమి నమోదు",
  regPageSub:
    "రిజిస్ట్రార్ మాత్రమే: శాటిలైట్ మ్యాప్‌పై పిన్ ఉంచి ERC-721 టైటిల్ టోకెన్ జారీ చేయండి",
  regFormTitle: "భూమి నమోదు & GIS పిన్-డ్రాప్",
  autoFillSample: "నమూనా భూమిని నింపండి",
  mapPickHint:
    "కోఆర్డినేట్లు ఎంచుకోవడానికి శాటిలైట్ మ్యాప్‌పై ఎక్కడైనా క్లిక్ చేయండి (సరిహద్దు ఓవర్‌ల్యాప్ ఆటోమేటిక్‌గా తనిఖీ అవుతుంది):",
  registerParcelBtn: "భూమిని నమోదు చేయండి",
  registeringBtn: "బ్లాక్‌చెయిన్‌లో నమోదు అవుతోంది…",

  queuePageTitle: "రిజిస్ట్రార్ బదిలీ క్యూ",
  queuePageSub:
    "పత్రాలు, AI నివేదికలు పరిశీలించి డిజిటల్ సంతకంతో ఆన్-చెయిన్ ఖరారు చేయండి",
  runAiCheck: "AI తనిఖీ నడపండి",
  finalizeOnChain: "ఆన్-చెయిన్‌లో ఖరారు చేయండి",
  finalizing: "ఖరారు అవుతోంది…",
  rejectTransfer: "బదిలీ తిరస్కరించండి",

  bankPageTitle: "బ్యాంక్ లియన్-లాక్ & తనఖా పోర్టల్",
  bankPageSub:
    "తనఖా పెట్టిన భూమి అక్రమ అమ్మకాన్ని ఆపండి — బ్యాంక్ NOC ఇచ్చే వరకు బదిలీలను ఫ్రీజ్ చేయండి",
  bankCredsTitle: "రుణ సంస్థ వివరాలు",
  bankNameLabel: "బ్యాంక్ / NBFC పేరు",
  loanAmountLabel: "మంజూరు చేసిన రుణ మొత్తం",
  placeLienBtn: "బ్యాంక్ లియన్-లాక్ వేయండి",
  releaseLienBtn: "బ్యాంక్ NOC జారీ చేయండి (లాక్ తీయండి)",

  adminPageTitle: "ప్రభుత్వ అడ్మిన్ ప్యానెల్",
  adminPageSub: "బ్లాక్‌చెయిన్ నెట్‌వర్క్‌లో REGISTRAR_ROLE ఇవ్వండి లేదా తొలగించండి",
  autoFillOfficer: "నమూనా అధికారి నింపండి",
  officerNameLabel: "అధికారి పేరు (ఐచ్ఛికం)",
  grantWalletLabel: "REGISTRAR_ROLE ఇవ్వాల్సిన వాలెట్",
  grantRoleBtn: "రిజిస్ట్రార్ పాత్ర ఇవ్వండి",
  authAccountsTitle: "అధికారిక ఖాతాలు & పాత్రలు",
  auditTrailTitle: "సిస్టమ్ ఆడిట్ లాగ్",
};

const COPY: Record<LangCode, TranslationMap> = {
  en: EN,
  hi: HI,
  te: TE,
};

const LanguageContext = createContext<{
  lang: LangCode;
  setLang: (l: LangCode) => void;
  t: TranslationMap;
}>({
  lang: "en",
  setLang: () => {},
  t: COPY.en,
});

export function LanguageProvider({ children }: { children: ReactNode }) {
  const [lang, setLangState] = useState<LangCode>("en");

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem("bhuraksha-lang") as LangCode | null;
      if (saved === "en" || saved === "hi" || saved === "te") {
        setLangState(saved);
        document.documentElement.lang = saved;
      }
    } catch {
      // ignore
    }
  }, []);

  const setLang = (next: LangCode) => {
    setLangState(next);
    try {
      window.localStorage.setItem("bhuraksha-lang", next);
      document.documentElement.lang = next;
    } catch {
      // ignore
    }
  };

  return (
    <LanguageContext.Provider value={{ lang, setLang, t: COPY[lang] }}>
      {children}
    </LanguageContext.Provider>
  );
}

export function useLanguage() {
  return useContext(LanguageContext);
}

export function speakVerificationSummary(text: string, lang: LangCode) {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) return false;
  window.speechSynthesis.cancel();
  const utter = new SpeechSynthesisUtterance(text);
  utter.lang = lang === "hi" ? "hi-IN" : lang === "te" ? "te-IN" : "en-IN";
  utter.rate = 0.95;
  window.speechSynthesis.speak(utter);
  return true;
}
