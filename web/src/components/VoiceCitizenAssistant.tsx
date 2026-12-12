"use client";

import { useState } from "react";
import Link from "next/link";
import { Mic, MicOff, Send, Volume2, VolumeX, MessageCircle, X, Bot } from "lucide-react";
import { bhumiApi } from "@/lib/api-client";
import { useLanguage, speakVerificationSummary, type LangCode } from "@/lib/i18n";

interface ChatTurn {
  role: "user" | "assistant";
  text: string;
  lang: LangCode;
  parcelId?: number;
}

interface SpeechRecLike {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
  start: () => void;
}

function detectQuestionLang(q: string, uiLang: LangCode): LangCode {
  if (/[\u0C00-\u0C7F]/.test(q) || /\b(naa|na|enti|bhoomi|bhumi|panta|undha|leda|ekkada|yenta)\b/i.test(q)) {
    return "te";
  }
  if (/[\u0900-\u097F]/.test(q) || /\b(mera|meri|zameen|jamin|kya|hai|kaun|karo|batao)\b/i.test(q)) {
    return "hi";
  }
  return uiLang;
}

function extractParcelTarget(q: string): number | string {
  const ulpin = q.match(/\b([0-9]{2}[A-Z]{2}[-\s]?[0-9]{4}[-\s]?[0-9]{4}[-\s]?[0-9]{2}|[0-9]{2}[A-Z]{2}[0-9A-Z]{10})\b/i);
  if (ulpin) return ulpin[1].replace(/[-\s]/g, "").toUpperCase();
  const survey = q.match(/(\d+\/[0-9A-Za-z]+)/);
  if (survey) return survey[1];
  if (/\b(89\/b|pune)\b/i.test(q)) return 2;
  if (/\b(145\/1|lakshmi|loan|lien|sbi)\b/i.test(q)) return 3;
  const num = q.match(/\b(?:parcel|plot|id|#)?\s*([1-9][0-9]?)\b/i);
  if (num) return Number(num[1]);
  return 1;
}

export function VoiceCitizenAssistant() {
  const { lang } = useLanguage();
  const [open, setOpen] = useState(false);
  const [voiceOut, setVoiceOut] = useState(true);
  const [listening, setListening] = useState(false);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [turns, setTurns] = useState<ChatTurn[]>([
    {
      role: "assistant",
      lang: "en",
      text: 'Ask me in Telugu, Hindi, or English — e.g. "Naa land registration status enti?" or "Is Parcel 1 safe to buy?"',
    },
  ]);

  const answerQuestion = async (rawQuestion: string) => {
    const q = rawQuestion.trim();
    if (!q) return;
    const replyLang = detectQuestionLang(q, lang);
    setTurns((prev) => [...prev, { role: "user", text: q, lang: replyLang }]);
    setInput("");
    setLoading(true);

    try {
      let target = extractParcelTarget(q);
      if (typeof target === "string" && target.includes("/")) {
        const list = await bhumiApi.getParcels(target);
        target = list[0]?.id ?? 1;
      }
      const data = await bhumiApi.getParcel(target);
      const p = data.parcel;
      const [grvs, inhs] = await Promise.all([
        bhumiApi.getGrievances({ parcelId: p.id }).catch(() => []),
        bhumiApi.getInheritances(p.id).catch(() => []),
      ]);

      const isAgri = p.area >= 2500 || p.district.toLowerCase().includes("medak");
      const hasBlocks =
        Boolean(p.lien?.active) || Boolean(p.ownerFreeze?.active) || Boolean(p.courtStay?.active);
      const pendingHeirs = (p.heirs || []).filter((h) => !h.signed).length;

      let answer = "";
      if (replyLang === "te") {
        const blockText = p.ownerFreeze?.active
          ? "ఓనర్ ల్యాండ్‌ఫ్రీజ్ లాక్‌లో ఉంది."
          : p.courtStay?.active
          ? `కోర్టు స్టే ఆర్డర్ (${p.courtStay.caseNumber}) ఉంది.`
          : p.lien?.active
          ? `${p.lien.bank} లోన్ లియన్ (${p.lien.amount}) ఉంది.`
          : "బ్యాంకు లోన్ లేదా కోర్టు సమస్యలు లేవు.";
        const regText =
          p.status === "InTransfer"
            ? "ప్రస్తుతం ట్రాన్స్‌ఫర్ ప్రాసెస్‌లో ఉంది."
            : "ఆన్-చెయిన్‌లో యాక్టివ్ & వెరిఫైడ్‌గా ఉంది.";
        const farmText = isAgri ? "ప్రస్తుతం వ్యవసాయ భూమి (పంట సాగులో ఉంది)." : "ఇది నివాస ప్లాట్.";
        answer = `మీ పార్సెల్ #${p.id} (సర్వే నం. ${p.surveyNumber}, ${p.district}) రిజిస్ట్రేషన్ ${regText} విస్తీర్ణం ${p.area.toLocaleString()} చదరపు అడుగులు. ${farmText} ${blockText} కుటుంబ సహ-వారసుల అనుమతి: ${
          (p.heirs?.length ?? 1) - pendingHeirs
        }/${p.heirs?.length ?? 1} పూర్తి.${
          grvs.length > 0 ? ` ${grvs.length} గ్రీవెన్స్ టికెట్ నమోదైంది.` : ""
        }`;
      } else if (replyLang === "hi") {
        const blockText = p.ownerFreeze?.active
          ? "यह जमीन मालिक द्वारा LandFreeze से लॉक है।"
          : p.courtStay?.active
          ? `कोर्ट स्टे ऑर्डर (${p.courtStay.caseNumber}) सक्रिय है।`
          : p.lien?.active
          ? `${p.lien.bank} का बैंक लोन (${p.lien.amount}) बाकी है।`
          : "कोई बैंक लोन या कोर्ट विवाद नहीं है, टाइटल बिल्कुल साफ है।";
        const regText =
          p.status === "InTransfer"
            ? "रजिस्ट्रेशन अभी ट्रांसफर प्रक्रिया में है।"
            : "ब्लॉकचेन पर पूरी तरह वेरिफाइड और सक्रिय है।";
        answer = `पार्सल #${p.id} (सर्वे नंबर ${p.surveyNumber}, ${p.district}) का ${regText} कुल क्षेत्रफल ${p.area.toLocaleString()} sq.ft है और यह ${
          isAgri ? "सक्रिय खेती की जमीन है।" : "आवासीय प्लॉट है।"
        } ${blockText} सह-वारिस सहमति: ${(p.heirs?.length ?? 1) - pendingHeirs}/${
          p.heirs?.length ?? 1
        } सत्यापित।`;
      } else {
        const lockNote = p.ownerFreeze?.active
          ? "Blocked by Owner LandFreeze Panic Switch."
          : p.courtStay?.active
          ? `Hold: Court Stay Order (${p.courtStay.caseNumber}).`
          : p.lien?.active
          ? `Caution: Mortgaged under ${p.lien.bank} LienLock (${p.lien.amount}).`
          : "Clear title — no active Bank Lien, Court Stay, or Owner Freeze.";
        answer = `Parcel #${p.id} (Survey ${p.surveyNumber}, ${p.district}) is currently "${p.status}" on-chain. Size is ${p.area.toLocaleString()} sq.ft (${
          isAgri ? "under active agricultural farming" : "non-agricultural residential plot"
        }). ${lockNote} Family Co-Heirs: ${(p.heirs?.length ?? 1) - pendingHeirs}/${
          p.heirs?.length ?? 1
        } verified. Grievances: ${grvs.length}, Inheritance requests: ${inhs.length}. Verdict: ${
          hasBlocks ? "Hold transfer until locks clear." : "Verified & safe."
        }`;
      }

      setTurns((prev) => [...prev, { role: "assistant", text: answer, lang: replyLang, parcelId: p.id }]);
      if (voiceOut) {
        speakVerificationSummary(answer, replyLang);
      }
    } catch {
      const errMsg = "Could not find that parcel. Try Parcel #1, #2, #3 or Survey 142/2A.";
      setTurns((prev) => [...prev, { role: "assistant", text: errMsg, lang: "en" }]);
    } finally {
      setLoading(false);
    }
  };

  const startListening = () => {
    const win = window as unknown as {
      SpeechRecognition?: new () => SpeechRecLike;
      webkitSpeechRecognition?: new () => SpeechRecLike;
    };
    const Rec = win.SpeechRecognition || win.webkitSpeechRecognition;
    if (!Rec) {
      answerQuestion("Naa land registration status enti?");
      return;
    }
    const rec = new Rec();
    rec.lang = lang === "te" ? "te-IN" : lang === "hi" ? "hi-IN" : "en-IN";
    rec.interimResults = false;
    rec.maxAlternatives = 1;
    setListening(true);
    rec.onresult = (e) => {
      const spoken = e.results?.[0]?.[0]?.transcript || "";
      if (spoken.trim()) answerQuestion(spoken);
    };
    rec.onerror = () => setListening(false);
    rec.onend = () => setListening(false);
    rec.start();
  };

  return (
    <div className="fixed bottom-5 right-5 z-50">
      {!open ? (
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="flex items-center gap-2 px-4 py-3 rounded-full bg-gov-navy text-white shadow-xl border-2 border-gov-saffron hover:bg-gov-blue transition-all font-semibold text-xs sm:text-sm"
        >
          <Mic className="w-4 h-4 text-gov-saffron" />
          <span>Voice AI Assistant (TE / HI / EN)</span>
        </button>
      ) : (
        <div className="w-[340px] sm:w-[390px] rounded-xl bg-white border border-slate-300 shadow-2xl overflow-hidden flex flex-col max-h-[540px]">
          <div className="bg-gov-navy text-white px-4 py-3 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Bot className="w-5 h-5 text-gov-saffron" />
              <div>
                <p className="text-xs font-bold">BhuRaksha Voice Citizen Assistant</p>
                <p className="text-[10px] text-white/75">Telugu · Hindi · English</p>
              </div>
            </div>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => {
                  if (voiceOut && typeof window !== "undefined") window.speechSynthesis?.cancel();
                  setVoiceOut(!voiceOut);
                }}
                className="p-1.5 rounded hover:bg-white/15"
                title={voiceOut ? "Mute voice readout" : "Enable voice readout"}
              >
                {voiceOut ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
              </button>
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="p-1.5 rounded hover:bg-white/15"
                aria-label="Close assistant"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div className="p-3 bg-slate-50 border-b border-slate-200 flex flex-wrap gap-1.5">
            {[
              "Naa land registration status enti?",
              "Meri zameen ka loan status kya hai?",
              "Is Parcel 1 safe to buy?",
            ].map((sample) => (
              <button
                key={sample}
                type="button"
                onClick={() => answerQuestion(sample)}
                className="text-[11px] px-2 py-1 rounded bg-white border border-slate-200 text-gov-blue hover:bg-gov-blue-light font-medium text-left"
              >
                <MessageCircle className="w-3 h-3 inline mr-1" />
                {sample}
              </button>
            ))}
          </div>

          <div className="flex-1 overflow-y-auto p-3 space-y-2.5 text-xs bg-white min-h-[200px]">
            {turns.map((turn, idx) => (
              <div
                key={idx}
                className={`p-2.5 rounded-lg max-w-[92%] ${
                  turn.role === "user"
                    ? "ml-auto bg-gov-blue text-white"
                    : "bg-slate-100 text-gov-navy border border-slate-200"
                }`}
              >
                <p className="leading-relaxed">{turn.text}</p>
                {turn.role === "assistant" && turn.parcelId && (
                  <div className="mt-1.5 flex items-center gap-2 text-[11px]">
                    <button
                      type="button"
                      onClick={() => speakVerificationSummary(turn.text, turn.lang)}
                      className="text-gov-blue font-semibold hover:underline inline-flex items-center gap-1"
                    >
                      <Volume2 className="w-3 h-3" /> Replay Voice
                    </button>
                    <Link
                      href={`/verify/${turn.parcelId}`}
                      className="text-gov-blue font-semibold hover:underline"
                    >
                      Open Parcel #{turn.parcelId} →
                    </Link>
                  </div>
                )}
              </div>
            ))}
            {loading && <p className="text-[11px] text-gov-muted italic">Checking live ledger…</p>}
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              answerQuestion(input);
            }}
            className="p-2.5 border-t border-slate-200 bg-slate-50 flex items-center gap-1.5"
          >
            <button
              type="button"
              onClick={startListening}
              className={`p-2 rounded-lg shrink-0 ${
                listening ? "bg-red-500 text-white animate-pulse" : "bg-gov-saffron text-slate-950"
              }`}
              title="Speak in Telugu, Hindi, or English"
            >
              {listening ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
            </button>
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Ask in Telugu, Hindi, or English…"
              className="gov-input text-xs py-1.5 flex-1 bg-white"
            />
            <button
              type="submit"
              disabled={!input.trim() || loading}
              className="p-2 rounded-lg bg-gov-blue text-white disabled:opacity-40 shrink-0"
              aria-label="Send question"
            >
              <Send className="w-4 h-4" />
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
