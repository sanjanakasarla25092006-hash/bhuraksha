"use client";

import { createContext, useContext, useEffect, useState, type ReactNode } from "react";

export type LangCode = "en" | "hi" | "te";

interface Translations {
  eyebrow: string;
  heroTitle: string;
  heroSub: string;
  verifyBtn: string;
  dashboardBtn: string;
  publicVerifyTitle: string;
  publicVerifySub: string;
  searchBtn: string;
  howTitle: string;
  howSub: string;
  citizenPortal: string;
  citizenSub: string;
  registeredParcels: string;
  registeredSub: string;
  verifiedTitle: string;
  listenBtn: string;
  stopListenBtn: string;
}

const COPY: Record<LangCode, Translations> = {
  en: {
    eyebrow: "BhuRaksha",
    heroTitle: "One Nation, One Land Ledger",
    heroSub:
      "BhuRaksha is a blockchain land registry where every transfer is cryptographically signed by all parties, permanently recorded on-chain, and instantly verifiable by any citizen.",
    verifyBtn: "Verify a Parcel",
    dashboardBtn: "Registrar Dashboard",
    publicVerifyTitle: "Public Verification",
    publicVerifySub: "Search by survey number, district, or ULPIN — no login required",
    searchBtn: "Search Registry",
    howTitle: "How BhuRaksha Protects Every Property",
    howSub: "A clear, three-step safeguard from registration to instant citizen verification",
    citizenPortal: "Citizen Portal",
    citizenSub: "Services for property owners and buyers",
    registeredParcels: "Registered Parcels",
    registeredSub: "Live satellite-mapped records from the on-chain registry",
    verifiedTitle: "TrustSeal Certificate — Active",
    listenBtn: "Listen (Voice Summary)",
    stopListenBtn: "Stop Audio",
  },
  hi: {
    eyebrow: "भूरक्षा (BhuRaksha)",
    heroTitle: "एक राष्ट्र, एक भूमि खाता",
    heroSub:
      "भूरक्षा एक ब्लॉकचेन भूमि रजिस्ट्री है जहाँ प्रत्येक हस्तांतरण सभी पक्षों द्वारा क्रिप्टोग्राफ़िक रूप से हस्ताक्षरित और किसी भी नागरिक द्वारा तुरंत सत्यापित किया जा सकता है।",
    verifyBtn: "पार्सल सत्यापित करें",
    dashboardBtn: "पंजीयक डैशबोर्ड",
    publicVerifyTitle: "सार्वजनिक सत्यापन",
    publicVerifySub: "सर्वे नंबर, जिले या ULPIN से खोजें — लॉगिन की आवश्यकता नहीं",
    searchBtn: "रजिस्ट्री खोजें",
    howTitle: "भूरक्षा हर संपत्ति की रक्षा कैसे करता है",
    howSub: "पंजीकरण से लेकर त्वरित नागरिक सत्यापन तक तीन-चरणीय सुरक्षा",
    citizenPortal: "नागरिक पोर्टल",
    citizenSub: "संपत्ति मालिकों और खरीदारों के लिए सेवाएं",
    registeredParcels: "पंजीकृत पार्सल",
    registeredSub: "ऑन-चेन रजिस्ट्री से लाइव सैटेलाइट रिकॉर्ड",
    verifiedTitle: "ट्रस्टसील प्रमाणपत्र — सक्रिय",
    listenBtn: "सुनें (ऑडियो सारांश)",
    stopListenBtn: "ऑडियो रोकें",
  },
  te: {
    eyebrow: "భూరక్ష (BhuRaksha)",
    heroTitle: "ఒకే దేశం, ఒకే భూమి ఖాతా",
    heroSub:
      "భూరక్ష అనేది బ్లాక్‌చెయిన్ భూమి రిజిస్ట్రీ — ప్రతి బదిలీ అన్ని పక్షాల డిజిటల్ సంతకాలతో ఆన్‌లైన్‌లో భద్రపరచబడుతుంది మరియు ఎవరైనా 5 సెకన్లలో ధృవీకరించవచ్చు.",
    verifyBtn: "భూమిని ధృవీకరించండి",
    dashboardBtn: "రిజిస్ట్రార్ డ్యాష్‌బోర్డ్",
    publicVerifyTitle: "ప్రజా ధృవీకరణ",
    publicVerifySub: "సర్వే నంబర్, జిల్లా లేదా ULPIN ద్వారా వెతకండి — లాగిన్ అవసరం లేదు",
    searchBtn: "రిజిస్ట్రీలో వెతకండి",
    howTitle: "భూరక్ష ప్రతి ఆస్తిని ఎలా రక్షిస్తుంది",
    howSub: "నమోదు నుండి తక్షణ ప్రజా ధృవీకరణ వరకు 3-దశల భద్రత",
    citizenPortal: "పౌర పోర్టల్",
    citizenSub: "భూయజమానులు మరియు కొనుగోలుదారుల సేవలు",
    registeredParcels: "నమోదైన భూములు",
    registeredSub: "ఆన్‌లైన్ రిజిస్ట్రీ నుండి లైవ్ శాటిలైట్ రికార్డులు",
    verifiedTitle: "ట్రస్ట్‌సీల్ సర్టిఫికెట్ — యాక్టివ్",
    listenBtn: "వినండి (ఆడియో వివరణ)",
    stopListenBtn: "ఆడియో ఆపండి",
  },
};

const LanguageContext = createContext<{
  lang: LangCode;
  setLang: (l: LangCode) => void;
  t: Translations;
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
      }
    } catch {
      // ignore
    }
  }, []);

  const setLang = (next: LangCode) => {
    setLangState(next);
    try {
      window.localStorage.setItem("bhuraksha-lang", next);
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
