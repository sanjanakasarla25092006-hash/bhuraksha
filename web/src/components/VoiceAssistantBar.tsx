"use client";

import { useState } from "react";
import { Mic, MicOff, Volume2 } from "lucide-react";
import { useLanguage, speakVerificationSummary } from "@/lib/i18n";

interface SpeechRecLike {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
  start: () => void;
}

export function VoiceAssistantBar({
  onVoiceQuery,
  spokenSummary,
}: {
  onVoiceQuery: (text: string) => void;
  spokenSummary?: string;
}) {
  const { lang } = useLanguage();
  const [listening, setListening] = useState(false);
  const [heard, setHeard] = useState("");

  const langPrompt =
    lang === "te"
      ? "తెలుగు వాయిస్ అసిస్టెంట్: సర్వే నంబర్ లేదా ULPIN చెప్పండి"
      : lang === "hi"
      ? "हिंदी वॉइस असिस्टेंट: सर्वे नंबर या ULPIN बोलें"
      : "Voice Assistant (EN / HI / TE): Speak survey no. or district";

  const startVoiceSearch = () => {
    const win = window as unknown as {
      SpeechRecognition?: new () => SpeechRecLike;
      webkitSpeechRecognition?: new () => SpeechRecLike;
    };
    const Rec = win.SpeechRecognition || win.webkitSpeechRecognition;
    if (!Rec) {
      setHeard("Voice mic unavailable on this browser — try quick voice samples →");
      return;
    }
    const rec = new Rec();
    rec.lang = lang === "hi" ? "hi-IN" : lang === "te" ? "te-IN" : "en-IN";
    rec.interimResults = false;
    rec.maxAlternatives = 1;
    setListening(true);
    setHeard("");
    rec.onresult = (e) => {
      const text = e.results?.[0]?.[0]?.transcript || "";
      setHeard(text);
      if (text.trim()) onVoiceQuery(text.trim());
    };
    rec.onerror = () => {
      setListening(false);
      setHeard("Could not hear audio — click mic again or use a sample.");
    };
    rec.onend = () => setListening(false);
    rec.start();
  };

  return (
    <div className="mb-5 p-3.5 rounded-lg bg-slate-900 text-white flex flex-wrap items-center justify-between gap-3">
      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={startVoiceSearch}
          className={`px-3 py-2 rounded-lg font-semibold text-xs inline-flex items-center gap-2 transition-colors ${
            listening
              ? "bg-red-500 animate-pulse text-white"
              : "bg-gov-saffron text-slate-950 hover:bg-amber-400"
          }`}
        >
          {listening ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
          {listening ? "Listening…" : "Speak / Voice Search"}
        </button>
        <div className="text-xs">
          <p className="font-semibold text-white">{langPrompt}</p>
          {heard && <p className="text-amber-300 font-mono mt-0.5">Heard: &ldquo;{heard}&rdquo;</p>}
        </div>
      </div>

      <div className="flex items-center gap-2 flex-wrap">
        {spokenSummary && (
          <button
            type="button"
            onClick={() => speakVerificationSummary(spokenSummary, lang)}
            className="px-3 py-1.5 rounded bg-white/15 hover:bg-white/25 text-xs font-semibold inline-flex items-center gap-1.5"
          >
            <Volume2 className="w-3.5 h-3.5 text-cyan-300" />
            Read Report Aloud ({lang.toUpperCase()})
          </button>
        )}
        <button
          type="button"
          onClick={() => onVoiceQuery("142/2A")}
          className="px-2 py-1 rounded bg-white/10 hover:bg-white/20 text-[11px] font-mono"
        >
          Try &ldquo;142/2A&rdquo;
        </button>
      </div>
    </div>
  );
}
