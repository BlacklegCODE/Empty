"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { getSpeechLocale, pickBestVoice, stripMarkdownForSpeech } from "@/lib/speech";
import { SupportedLanguage } from "@/types/gapguru";

interface BrowserSpeechRecognition extends EventTarget {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  maxAlternatives: number;
  start: () => void;
  stop: () => void;
  abort: () => void;
  onresult: ((event: BrowserSpeechRecognitionEvent) => void) | null;
  onerror: ((event: { error?: string }) => void) | null;
  onend: (() => void) | null;
}

interface BrowserSpeechRecognitionEvent {
  results: ArrayLike<{
    0?: { transcript?: string };
    isFinal?: boolean;
  }>;
}

type SpeechRecognitionConstructor = new () => BrowserSpeechRecognition;

function getSpeechRecognitionCtor(): SpeechRecognitionConstructor | null {
  if (typeof window === "undefined") return null;
  const win = window as unknown as {
    SpeechRecognition?: SpeechRecognitionConstructor;
    webkitSpeechRecognition?: SpeechRecognitionConstructor;
  };
  return win.SpeechRecognition ?? win.webkitSpeechRecognition ?? null;
}

/**
 * Browser-native TTS (Read Aloud) and STT (Mic input) hook for the multilingual AI Tutor.
 */
export function useSpeechTutor(language: SupportedLanguage) {
  const [ttsSupported, setTtsSupported] = useState(false);
  const [sttSupported, setSttSupported] = useState(false);
  const [speakingMessageId, setSpeakingMessageId] = useState<string | null>(null);
  const [isListening, setIsListening] = useState(false);
  const [voiceError, setVoiceError] = useState<string | null>(null);

  const voicesRef = useRef<SpeechSynthesisVoice[]>([]);
  const recognitionRef = useRef<BrowserSpeechRecognition | null>(null);

  useEffect(() => {
    if (typeof window === "undefined") return;

    const hasTts =
      "speechSynthesis" in window && typeof SpeechSynthesisUtterance !== "undefined";
    setTtsSupported(hasTts);
    setSttSupported(getSpeechRecognitionCtor() !== null);

    if (!hasTts) return;

    const loadVoices = () => {
      voicesRef.current = window.speechSynthesis.getVoices();
    };
    loadVoices();
    window.speechSynthesis.addEventListener?.("voiceschanged", loadVoices);

    return () => {
      window.speechSynthesis.removeEventListener?.("voiceschanged", loadVoices);
      window.speechSynthesis.cancel();
      recognitionRef.current?.abort();
    };
  }, []);

  const stopSpeaking = useCallback(() => {
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }
    setSpeakingMessageId(null);
  }, []);

  const toggleSpeak = useCallback(
    (messageId: string, text: string, msgLang: SupportedLanguage) => {
      if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
      setVoiceError(null);

      if (speakingMessageId === messageId) {
        stopSpeaking();
        return;
      }

      const cleanText = stripMarkdownForSpeech(text);
      if (!cleanText) return;

      window.speechSynthesis.cancel();

      const utterance = new SpeechSynthesisUtterance(cleanText);
      const voices = voicesRef.current.length
        ? voicesRef.current
        : window.speechSynthesis.getVoices();
      const matchedVoice = pickBestVoice(voices, msgLang);

      utterance.lang = matchedVoice?.lang ?? getSpeechLocale(msgLang);
      if (matchedVoice) {
        utterance.voice = matchedVoice;
      }
      utterance.rate = 0.98;

      utterance.onend = () => {
        setSpeakingMessageId((current) => (current === messageId ? null : current));
      };
      utterance.onerror = (event) => {
        setSpeakingMessageId((current) => (current === messageId ? null : current));
        if (event.error !== "interrupted" && event.error !== "canceled") {
          setVoiceError("Could not play audio in this browser.");
        }
      };

      setSpeakingMessageId(messageId);
      window.speechSynthesis.speak(utterance);
    },
    [speakingMessageId, stopSpeaking]
  );

  const stopListening = useCallback(() => {
    recognitionRef.current?.stop();
    setIsListening(false);
  }, []);

  const toggleListening = useCallback(
    (onTranscript: (transcript: string) => void) => {
      const Ctor = getSpeechRecognitionCtor();
      if (!Ctor) return;
      setVoiceError(null);

      if (isListening) {
        stopListening();
        return;
      }

      stopSpeaking();

      const recognition = new Ctor();
      recognition.lang = getSpeechLocale(language);
      recognition.interimResults = false;
      recognition.continuous = false;
      recognition.maxAlternatives = 1;

      recognition.onresult = (event) => {
        const transcript = event.results?.[0]?.[0]?.transcript?.trim();
        if (transcript) {
          onTranscript(transcript);
        }
      };

      recognition.onerror = (event) => {
        setIsListening(false);
        if (event.error === "not-allowed" || event.error === "service-not-allowed") {
          setVoiceError("Microphone permission was denied.");
        } else if (event.error && event.error !== "aborted" && event.error !== "no-speech") {
          setVoiceError("Voice input failed. Please type or try again.");
        }
      };

      recognition.onend = () => {
        setIsListening(false);
      };

      recognitionRef.current = recognition;
      setIsListening(true);
      recognition.start();
    },
    [isListening, language, stopListening, stopSpeaking]
  );

  return {
    ttsSupported,
    sttSupported,
    speakingMessageId,
    isListening,
    voiceError,
    toggleSpeak,
    stopSpeaking,
    toggleListening,
  };
}
