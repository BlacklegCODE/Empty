import { SupportedLanguage } from "@/types/gapguru";

const SPEECH_LOCALE_MAP: Record<SupportedLanguage, string> = {
  en: "en-IN",
  hi: "hi-IN",
  mr: "mr-IN",
};

const FALLBACK_LOCALES: Record<SupportedLanguage, string[]> = {
  en: ["en-IN", "en-US", "en-GB", "en"],
  hi: ["hi-IN", "hi"],
  mr: ["mr-IN", "mr", "hi-IN", "hi"],
};

/**
 * Return the BCP-47 speech locale for a GapGuru supported language.
 */
export function getSpeechLocale(lang: SupportedLanguage): string {
  return SPEECH_LOCALE_MAP[lang] ?? "en-IN";
}

/**
 * Strip markdown formatting so browser TTS reads tutor replies naturally.
 */
export function stripMarkdownForSpeech(text: string): string {
  return text
    .replace(/```[\s\S]*?```/g, " code example. ")
    .replace(/`([^`]+)`/g, "$1")
    .replace(/\*\*([^*]+)\*\*/g, "$1")
    .replace(/\*([^*]+)\*/g, "$1")
    .replace(/^#{1,6}\s+/gm, "")
    .replace(/^\s*[-*•]\s+/gm, "")
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * Pick the best available browser SpeechSynthesisVoice for the target language.
 * Falls back from mr-IN to hi-IN when OS lacks a dedicated Marathi voice.
 */
export function pickBestVoice(
  voices: SpeechSynthesisVoice[],
  lang: SupportedLanguage
): SpeechSynthesisVoice | null {
  if (!voices.length) return null;
  const candidates = FALLBACK_LOCALES[lang] ?? ["en-IN", "en-US", "en"];

  for (const candidate of candidates) {
    const lower = candidate.toLowerCase();
    const exact = voices.find((v) => v.lang.toLowerCase() === lower);
    if (exact) return exact;

    const prefix = voices.find((v) =>
      v.lang.toLowerCase().startsWith(`${lower}-`) || v.lang.toLowerCase() === lower
    );
    if (prefix) return prefix;
  }

  return null;
}
