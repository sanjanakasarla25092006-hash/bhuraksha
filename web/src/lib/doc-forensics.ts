export interface DocForensicSignals {
  fileName: string;
  fileSize: number;
  mimeType: string;
  isPdf: boolean;
  isImage: boolean;
  pdfProducer?: string;
  pdfCreator?: string;
  eofCount: number;
  fontCount: number;
  hasDigitalSignatureDict: boolean;
  hasStampCertificateNo: boolean;
  hasRegistrarSealText: boolean;
  detectedSurvey?: string;
  detectedUlpin?: string;
  detectedAreaSqFt?: number;
  tamperKeywords: string[];
  extractedPreview: string;
}

const TAMPER_KEYWORD_REGEXES: Array<{ key: string; re: RegExp }> = [
  { key: "photoshop", re: /\bphotoshop\b/i },
  { key: "canva", re: /\bcanva\b/i },
  { key: "ilovepdf", re: /\bilovepdf\b/i },
  { key: "smallpdf", re: /\bsmallpdf\b/i },
  { key: "sejda", re: /\bsejda\b/i },
  { key: "pdf24", re: /\bpdf24\b/i },
  { key: "gimp", re: /\bgimp\b/i },
  { key: "inkscape", re: /\binkscape\b/i },
  { key: "foxit", re: /\bfoxit\b/i },
  { key: "nitro", re: /\bnitro\b/i },
  { key: "whiteout", re: /\bwhiteout\b/i },
  { key: "tamper", re: /\btamper(?:ed|ing)?\b/i },
  { key: "forged", re: /\bforged\b/i },
  { key: "fake", re: /\bfake\b/i },
  { key: "draft", re: /\bdraft\b/i },
  { key: "void", re: /\bvoid\b/i },
  { key: "sample-forged", re: /sample-forged/i },
];

function extractPdfStrings(raw: string): string {
  const chunks: string[] = [];
  // Match parenthesized PDF text literals like (Survey No. 142/2A) Tj
  const literalRegex = /\(([^()\\]{2,180}(?:\\.[^()\\]{0,80})*)\)/g;
  let m: RegExpExecArray | null;
  while ((m = literalRegex.exec(raw)) !== null) {
    const cleaned = m[1]
      .replace(/\\([()\\])/g, "$1")
      .replace(/[^\x20-\x7E]/g, " ")
      .trim();
    if (cleaned.length >= 2) chunks.push(cleaned);
    if (chunks.join(" ").length > 8000) break;
  }
  if (chunks.length > 0) return chunks.join(" ");
  // Fallback: readable ASCII runs
  const ascii = raw.match(/[\x20-\x7E]{4,}/g) ?? [];
  return ascii.slice(0, 200).join(" ").slice(0, 8000);
}

function matchPdfInfoField(raw: string, field: "Producer" | "Creator"): string | undefined {
  const re = new RegExp(`/${field}\\s*\\(([^)]{1,140})\\)`, "i");
  const m = raw.match(re);
  return m?.[1]?.trim();
}

export function extractDocForensics(
  bytes: Uint8Array,
  fileName: string,
  mimeType = ""
): DocForensicSignals {
  const lowerName = fileName.toLowerCase();
  const isPdf =
    mimeType.includes("pdf") ||
    lowerName.endsWith(".pdf") ||
    (bytes.length >= 4 &&
      bytes[0] === 0x25 &&
      bytes[1] === 0x50 &&
      bytes[2] === 0x44 &&
      bytes[3] === 0x46);
  const isImage = !isPdf && (mimeType.startsWith("image/") || /\.(png|jpe?g|webp)$/i.test(lowerName));

  // Decode up to 256KB as latin1 to inspect structure/metadata cleanly
  const slice = bytes.subarray(0, Math.min(bytes.length, 262144));
  let raw = "";
  for (let i = 0; i < slice.length; i++) {
    raw += String.fromCharCode(slice[i]);
  }

  const pdfProducer = isPdf ? matchPdfInfoField(raw, "Producer") : undefined;
  const pdfCreator = isPdf ? matchPdfInfoField(raw, "Creator") : undefined;
  const eofMatches = isPdf ? raw.match(/%%EOF/g) : null;
  const eofCount = eofMatches ? eofMatches.length : isPdf ? 1 : 0;

  const fontMatches = isPdf ? raw.match(/\/BaseFont\b|\/Subtype\s*\/Type1|\/Subtype\s*\/TrueType/g) : null;
  const fontCount = fontMatches ? fontMatches.length : 0;

  const extractedText = isPdf ? extractPdfStrings(raw) : (raw.match(/[\x20-\x7E]{4,}/g) ?? []).join(" ");
  const sanitizedText = extractedText.replace(/tamper-evident/gi, "");
  const fullHaystack = `${lowerName} ${pdfProducer ?? ""} ${pdfCreator ?? ""} ${sanitizedText}`;

  const tamperKeywords = TAMPER_KEYWORD_REGEXES.filter(({ re }) => re.test(fullHaystack)).map(
    ({ key }) => key
  );

  const hasDigitalSignatureDict =
    /\/Type\s*\/Sig|\/SubFilter\s*\/adbe|IGRS|BhuRaksha Digital Seal|Digitally Signed/i.test(
      `${raw} ${extractedText}`
    );

  const hasStampCertificateNo =
    /IN-[A-Z]{2}\d{8,}|GRN\s*[:#-]?\s*[A-Z0-9-]{6,}|e-Stamp|NON-JUDICIAL/i.test(extractedText);

  const hasRegistrarSealText =
    /SUB-?REGISTRAR|JOINT SUB-?REGISTRAR|IGRS|STAMP DUTY PAID|OFFICE OF THE REGISTRAR/i.test(
      extractedText
    );

  const surveyMatch = extractedText.match(/Survey\s*(?:No\.?|Number)?\s*[:#-]?\s*([0-9]+\/[0-9A-Za-z]+|[0-9]+[A-Z])/i);
  const ulpinMatch = extractedText.match(/\b([0-9]{2}[A-Z]{2}[- ]?[0-9]{4}[- ]?[0-9]{4}[- ]?[0-9]{2}|[0-9]{2}[A-Z]{2}[0-9A-Z]{10})\b/);
  const areaMatch = extractedText.match(/([0-9][0-9,]{1,8})\s*(?:sq\.?\s*ft|square\s*feet)/i);

  const detectedAreaSqFt = areaMatch
    ? Number(areaMatch[1].replace(/,/g, ""))
    : undefined;

  return {
    fileName,
    fileSize: bytes.length,
    mimeType,
    isPdf,
    isImage,
    pdfProducer,
    pdfCreator,
    eofCount,
    fontCount,
    hasDigitalSignatureDict,
    hasStampCertificateNo,
    hasRegistrarSealText,
    detectedSurvey: surveyMatch?.[1],
    detectedUlpin: ulpinMatch?.[1]?.replace(/[-\s]/g, ""),
    detectedAreaSqFt: Number.isFinite(detectedAreaSqFt) ? detectedAreaSqFt : undefined,
    tamperKeywords,
    extractedPreview: extractedText.slice(0, 420),
  };
}
