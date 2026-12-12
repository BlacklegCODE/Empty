"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  Bot,
  History,
  MessageSquarePlus,
  Mic,
  MicOff,
  Send,
  Sparkles,
  Square,
  User,
  Volume2,
} from "lucide-react";
import { useAppState } from "@/context/AppStateContext";
import { generateTutorReply, LANGUAGE_LABELS } from "@/data/mockCurriculum";
import { useSpeechTutor } from "@/hooks/useSpeechTutor";
import { apiClient, getStoredToken } from "@/lib/api/client";
import { SupportedLanguage, TutorMessage } from "@/types/gapguru";

const QUICK_PROMPTS = [
  "Why does `WHERE col = NULL` return 0 rows in SQL?",
  "Why does a mutable default list `lst=[]` share state in Python?",
  "How is correlation different from causation?",
];

interface PastSessionSummary {
  id: string;
  subject_id: string;
  language: SupportedLanguage;
  messages: TutorMessage[];
}

const WELCOME_MESSAGE: TutorMessage = {
  id: "m-init-1",
  role: "assistant",
  language: "en",
  timestamp: "Just now",
  content:
    "Welcome to GapGuru AI Tutor powered by **Gemini 2.5 Flash**. Select a subject and language (English, हिंदी, or मराठी) above to begin.",
};

function renderFormattedText(text: string) {
  const parts = text.split(/(\*\*[^*]+\*\*)/g);
  return parts.map((part, i) =>
    part.startsWith("**") && part.endsWith("**") && part.length > 4 ? (
      <strong key={i} className="font-semibold text-white">
        {part.slice(2, -2)}
      </strong>
    ) : (
      <span key={i}>{part}</span>
    )
  );
}

export default function TutorPage() {
  const {
    profile,
    setLanguage,
    subjects,
    tutorMessages,
    setTutorMessages,
    addTutorMessage,
    backendOnline,
  } = useAppState();
  const [selectedSubjectId, setSelectedSubjectId] = useState(subjects[0].id);
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [pastSessions, setPastSessions] = useState<PastSessionSummary[]>([]);
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);
  const scrollContainerRef = useRef<HTMLDivElement | null>(null);
  const {
    ttsSupported,
    sttSupported,
    speakingMessageId,
    isListening,
    voiceError,
    toggleSpeak,
    stopSpeaking,
    toggleListening,
  } = useSpeechTutor(profile.preferredLanguage);

  const selectedSubject =
    subjects.find((s) => s.id === selectedSubjectId)?.name ?? subjects[0].name;

  const loadSessions = useCallback(async () => {
    if (!backendOnline || !getStoredToken()) return;
    try {
      const res = await apiClient.listTutorSessions();
      const nonEmpty = res.sessions.filter((s) => s.messages.length > 0);
      setPastSessions(nonEmpty);
      return nonEmpty;
    } catch {
      return [];
    }
  }, [backendOnline]);

  useEffect(() => {
    let cancelled = false;
    loadSessions().then((nonEmpty) => {
      if (cancelled || !nonEmpty || nonEmpty.length === 0) return;
      if (!sessionId) {
        const match = nonEmpty.find((s) => s.subject_id === selectedSubjectId) ?? nonEmpty[0];
        if (match) {
          setSessionId(match.id);
          setTutorMessages(match.messages);
        }
      }
    });
    return () => {
      cancelled = true;
    };
  }, [loadSessions, selectedSubjectId, sessionId, setTutorMessages]);

  useEffect(() => {
    const el = scrollContainerRef.current;
    if (!el) return;
    requestAnimationFrame(() => {
      el.scrollTop = el.scrollHeight;
    });
  }, [tutorMessages, sending]);

  const handleSelectSession = (s: PastSessionSummary) => {
    stopSpeaking();
    setSessionId(s.id);
    setSelectedSubjectId(s.subject_id);
    setTutorMessages(s.messages);
    setAiError(null);
  };

  const handleNewConversation = () => {
    stopSpeaking();
    setSessionId(null);
    setTutorMessages([{ ...WELCOME_MESSAGE, language: profile.preferredLanguage }]);
    setAiError(null);
  };

  const handleSend = async (text?: string) => {
    const query = (text ?? input).trim();
    if (!query || sending) return;
    setAiError(null);

    const userMsg: TutorMessage = {
      id: `u-${Date.now()}`,
      role: "user",
      content: query,
      language: profile.preferredLanguage,
      timestamp: new Date().toLocaleTimeString([], {
        hour: "2-digit",
        minute: "2-digit",
      }),
    };

    addTutorMessage(userMsg);
    if (!text) setInput("");
    setSending(true);

    try {
      if (backendOnline && getStoredToken()) {
        let sid = sessionId;
        if (!sid) {
          const created = await apiClient.createTutorSession(
            selectedSubjectId,
            profile.preferredLanguage
          );
          sid = created.session_id;
          setSessionId(sid);
        }
        const res = await apiClient.sendTutorMessage(
          sid,
          query,
          profile.preferredLanguage
        );
        addTutorMessage(res.reply);
        loadSessions();
      } else {
        const reply = generateTutorReply(
          query,
          selectedSubject,
          profile.preferredLanguage
        );
        addTutorMessage({
          id: `a-${Date.now()}`,
          role: "assistant",
          content: reply,
          language: profile.preferredLanguage,
          timestamp: new Date().toLocaleTimeString([], {
            hour: "2-digit",
            minute: "2-digit",
          }),
        });
      }
    } catch (err) {
      setAiError(
        err instanceof Error
          ? `${err.message} Your message was preserved.`
          : "AI_PROVIDER_UNAVAILABLE: Could not reach tutor. Your message was preserved."
      );
      if (!text) setInput(query);
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-end">
        <div>
          <div className="flex items-center gap-2 text-xs font-medium uppercase tracking-widest text-cyan-300">
            <span>AI Tutor</span>
            <span
              className={`rounded-full border px-2 py-0.5 font-mono text-[10px] ${
                backendOnline
                  ? "border-emerald-400/40 bg-emerald-500/15 text-emerald-300"
                  : "border-amber-400/40 bg-amber-500/15 text-amber-300"
              }`}
            >
              {backendOnline ? "LIVE" : "OFFLINE"}
            </span>
          </div>
          <h1 className="mt-1 text-3xl font-bold text-white">AI Tutor</h1>
          <p className="mt-1 text-sm text-slate-400">
            Responding in{" "}
            <strong className="text-cyan-300">
              {LANGUAGE_LABELS[profile.preferredLanguage].name}
            </strong>{" "}
            (switch language below or in the top bar anytime).
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center rounded-xl border border-slate-700 bg-slate-950/80 p-1">
            {(["en", "hi", "mr"] as SupportedLanguage[]).map((lang) => (
              <button
                key={lang}
                type="button"
                onClick={() => setLanguage(lang)}
                className={`rounded-lg px-2.5 py-1 text-xs font-medium transition ${
                  profile.preferredLanguage === lang
                    ? "bg-cyan-500/20 text-cyan-300"
                    : "text-slate-400 hover:text-slate-200"
                }`}
              >
                {LANGUAGE_LABELS[lang].native}
              </button>
            ))}
          </div>

          <select
            id="tutor-subject-select"
            name="subject"
            value={selectedSubjectId}
            onChange={(e) => {
              setSelectedSubjectId(e.target.value);
              setSessionId(null);
            }}
            className="rounded-xl border border-slate-700 bg-slate-950/80 px-4 py-2 text-xs font-medium text-slate-200 outline-none focus:border-cyan-400"
            aria-label="Tutor Subject Context"
          >
            {subjects.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-[270px_1fr]">
        {/* Past Conversations Panel */}
        <aside className="glass-panel flex h-[260px] flex-col rounded-xl p-3 lg:h-[560px]">
          <div className="mb-3 flex items-center justify-between gap-2 border-b border-slate-800/80 pb-2.5">
            <div className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-slate-300">
              <History className="h-3.5 w-3.5 text-cyan-300" />
              <span>Past Conversations</span>
            </div>
            <button
              type="button"
              onClick={handleNewConversation}
              className="inline-flex items-center gap-1 rounded-lg border border-cyan-400/35 bg-cyan-500/15 px-2.5 py-1 text-[11px] font-medium text-cyan-200 transition hover:bg-cyan-500/25"
            >
              <MessageSquarePlus className="h-3.5 w-3.5" />
              New Chat
            </button>
          </div>

          <div className="tutor-scroll min-h-0 flex-1 space-y-2 overflow-y-auto pr-1">
            {pastSessions.length === 0 ? (
              <p className="px-2 py-4 text-xs text-slate-500">
                No past conversations yet. Start a chat to save it here.
              </p>
            ) : (
              pastSessions.map((s) => {
                const subjName =
                  subjects.find((sub) => sub.id === s.subject_id)?.name ?? s.subject_id;
                const firstUserMsg =
                  s.messages.find((m) => m.role === "user")?.content ?? "Conversation";
                const isActive = sessionId === s.id;
                return (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => handleSelectSession(s)}
                    className={`w-full rounded-xl border p-2.5 text-left transition ${
                      isActive
                        ? "border-cyan-400/50 bg-cyan-500/10"
                        : "border-slate-800/80 bg-slate-950/50 hover:border-slate-700"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 text-[10px] font-mono text-slate-400">
                      <span className="truncate text-cyan-300">{subjName}</span>
                      <span className="shrink-0 rounded bg-slate-800 px-1.5 py-0.5 uppercase">
                        {s.language}
                      </span>
                    </div>
                    <p className="mt-1 line-clamp-2 text-xs text-slate-200">{firstUserMsg}</p>
                    <div className="mt-1 text-[10px] text-slate-500">
                      {s.messages.length} messages
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </aside>

        {/* Active Chat Panel */}
        <div className="glass-panel flex h-[560px] flex-col rounded-xl p-4 sm:p-5">
          <div
            ref={scrollContainerRef}
            className="tutor-scroll min-h-0 flex-1 space-y-4 overflow-y-auto pr-2"
          >
            {tutorMessages.map((m) => (
              <div
                key={m.id}
                className={`flex gap-3 ${
                  m.role === "user" ? "justify-end" : "justify-start"
                }`}
              >
                {m.role === "assistant" && (
                  <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-cyan-400/35 bg-cyan-500/15">
                    <Bot className="h-4 w-4 text-cyan-300" />
                  </div>
                )}

                <div
                  className={`max-w-[82%] rounded-2xl px-4 py-3 text-sm leading-relaxed ${
                    m.role === "user"
                      ? "border border-indigo-400/35 bg-indigo-500/20 text-white"
                      : "border border-slate-800 bg-slate-950/80 text-slate-200"
                  }`}
                >
                  <div className="whitespace-pre-line">{renderFormattedText(m.content)}</div>
                  <div className="mt-2 flex items-center justify-between gap-3 font-mono text-[10px] text-slate-500">
                    <span>
                      {m.language.toUpperCase()} · {m.timestamp}
                    </span>
                    {m.role === "assistant" && ttsSupported && (
                      <button
                        type="button"
                        onClick={() => toggleSpeak(m.id, m.content, m.language)}
                        aria-label={
                          speakingMessageId === m.id
                            ? "Stop reading aloud"
                            : "Listen to explanation"
                        }
                        className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[10px] font-medium transition ${
                          speakingMessageId === m.id
                            ? "border-cyan-400/60 bg-cyan-500/20 text-cyan-200"
                            : "border-slate-700/80 bg-slate-900/80 text-slate-300 hover:border-cyan-400/40 hover:text-cyan-200"
                        }`}
                      >
                        {speakingMessageId === m.id ? (
                          <>
                            <Square className="h-2.5 w-2.5 fill-current" />
                            Stop
                          </>
                        ) : (
                          <>
                            <Volume2 className="h-3 w-3" />
                            Listen
                          </>
                        )}
                      </button>
                    )}
                  </div>
                </div>

                {m.role === "user" && (
                  <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-indigo-400/35 bg-indigo-500/15">
                    <User className="h-4 w-4 text-indigo-300" />
                  </div>
                )}
              </div>
            ))}
            {sending && (
              <div className="flex items-center gap-2 font-mono text-xs text-cyan-300">
                <Sparkles className="h-3.5 w-3.5 animate-spin" />
                Synthesizing explanation in{" "}
                {LANGUAGE_LABELS[profile.preferredLanguage].name}...
              </div>
            )}
            {aiError && (
              <div className="rounded-xl border border-rose-500/40 bg-rose-500/10 px-4 py-2.5 text-xs text-rose-200">
                {aiError}
              </div>
            )}
            {voiceError && (
              <div className="rounded-xl border border-amber-500/40 bg-amber-500/10 px-4 py-2 text-xs text-amber-200">
                {voiceError}
              </div>
            )}
          </div>

          <div className="my-3 flex flex-wrap gap-2">
            {QUICK_PROMPTS.map((qp) => (
              <button
                key={qp}
                type="button"
                onClick={() => handleSend(qp)}
                className="rounded-full border border-slate-800 bg-slate-950/70 px-3 py-1 text-[11px] text-slate-300 transition hover:border-cyan-400/40 hover:text-cyan-200"
              >
                {qp}
              </button>
            ))}
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleSend();
            }}
            className="flex gap-2 border-t border-slate-800/80 pt-3"
          >
            <input
              id="tutor-message-input"
              name="message"
              type="text"
              autoComplete="off"
              aria-label="Ask AI Tutor"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder={
                isListening
                  ? `Listening in ${LANGUAGE_LABELS[profile.preferredLanguage].name}...`
                  : `Ask ${selectedSubject} question in ${LANGUAGE_LABELS[profile.preferredLanguage].name}...`
              }
              className="flex-1 rounded-xl border border-slate-700/80 bg-slate-950/80 px-4 py-2.5 text-sm text-slate-100 outline-none focus:border-cyan-400"
            />
            {sttSupported && (
              <button
                type="button"
                onClick={() =>
                  toggleListening((transcript) =>
                    setInput((prev) => (prev.trim() ? `${prev.trim()} ${transcript}` : transcript))
                  )
                }
                disabled={sending}
                aria-label={isListening ? "Stop voice input" : "Ask by voice"}
                title={isListening ? "Stop listening" : "Speak your question"}
                className={`inline-flex items-center justify-center rounded-xl border px-3 py-2.5 text-xs font-medium transition disabled:opacity-45 ${
                  isListening
                    ? "border-rose-400/60 bg-rose-500/20 text-rose-200"
                    : "border-slate-700/80 bg-slate-900/80 text-slate-300 hover:border-cyan-400/40 hover:text-cyan-200"
                }`}
              >
                {isListening ? (
                  <MicOff className="h-4 w-4 animate-pulse" />
                ) : (
                  <Mic className="h-4 w-4" />
                )}
              </button>
            )}
            <button
              type="submit"
              disabled={!input.trim() || sending}
              className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-cyan-400 to-indigo-500 px-5 py-2.5 text-xs font-semibold text-slate-950 disabled:opacity-45"
            >
              <Send className="h-4 w-4" />
              Send
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
