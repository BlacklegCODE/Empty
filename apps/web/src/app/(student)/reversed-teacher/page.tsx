"use client";

import { useEffect, useRef, useState } from "react";
import { useAppState } from "@/context/AppStateContext";
import { getStoredToken } from "@/lib/api/client";
import { SupportedLanguage } from "@/types/gapguru";

const API_URL =
  (process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000").replace(/\/$/, "") +
    "/api/v1/reversed-teacher/chat";

type Turn = { role: "user" | "assistant"; content: string };

type TeacherReply = {
  reply: string;
  understanding_score: number;
  covered_points: string[];
  missing_points: string[];
  topic_understood: boolean;
};

const OPENING: Record<SupportedLanguage, (topic: string) => string> = {
  en: (t) => `Um... I'm really confused about "${t}". Can you teach me? What is it, in your own words?`,
  hi: (t) => `उम्म... मुझे "${t}" बिल्कुल समझ नहीं आ रहा। क्या आप मुझे अपने शब्दों में समझा सकते हैं कि यह क्या है?`,
  mr: (t) => `अं... मला "${t}" अजिबात समजत नाहीये. हे काय आहे ते तुमच्या शब्दांत समजावून सांगाल का?`,
};

export default function ReversedTeacherPage() {
  const { profile, subjects } = useAppState();
  const language = profile.preferredLanguage;
  const topics = subjects.flatMap((s) => s.topics.map((t) => ({ ...t, subjectName: s.name })));

  const [topicId, setTopicId] = useState("");
  const [turns, setTurns] = useState<Turn[]>([]);
  const [result, setResult] = useState<TeacherReply | null>(null);
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);

  const topic = topics.find((t) => t.id === topicId) ?? topics[0];

  useEffect(() => {
    const box = scrollRef.current;
    if (box) box.scrollTop = box.scrollHeight;
  }, [turns, sending]);

  const reset = () => {
    setTurns([]);
    setResult(null);
    setInput("");
    setError(null);
  };

  const send = async () => {
    const text = input.trim();
    if (!text || sending || !topic) return;

    const previous = turns;
    const next: Turn[] = [...previous, { role: "user", content: text }];
    setTurns(next);
    setInput("");
    setError(null);
    setSending(true);

    try {
      const res = await fetch(API_URL, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${getStoredToken() ?? ""}`,
        },
        body: JSON.stringify({
          topic_id: topic.id,
          language,
          history: next.slice(-20).map((t) => ({ ...t, content: t.content.slice(0, 4000) })),
        }),
      });
      const body = await res.json().catch(() => null);
      if (!res.ok || !body) {
        throw new Error(body?.error?.message ?? `Request failed (${res.status})`);
      }
      const data = body as TeacherReply;
      setResult(data);
      setTurns([...next, { role: "assistant", content: data.reply }]);
    } catch (err) {
      setTurns(previous);
      setInput(text);
      setError(err instanceof Error ? err.message : "Could not reach the server.");
    } finally {
      setSending(false);
    }
  };

  if (!topic) {
    return <p className="text-sm text-slate-400">No topics are available yet.</p>;
  }

  const chat: Turn[] = [{ role: "assistant", content: OPENING[language](topic.name) }, ...turns];

  return (
    <div className="space-y-5">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
        <div>
          <h1 className="text-3xl font-bold text-white">Reversed Teacher</h1>
          <p className="mt-1 text-sm text-slate-400">
            Your student is confused. Teach the topic until it makes sense.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <select
            aria-label="Topic to teach"
            value={topic.id}
            disabled={sending}
            onChange={(e) => {
              setTopicId(e.target.value);
              reset();
            }}
            className="max-w-full rounded-xl border border-slate-700 bg-slate-950/80 px-4 py-2 text-xs text-slate-200 outline-none focus:border-cyan-400"
          >
            {topics.map((t) => (
              <option key={t.id} value={t.id}>
                {t.subjectName}: {t.name}
              </option>
            ))}
          </select>
          <button
            type="button"
            onClick={reset}
            disabled={sending}
            className="rounded-xl border border-slate-700 px-4 py-2 text-xs font-medium text-slate-300 disabled:opacity-45"
          >
            Start over
          </button>
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-[1fr_270px]">
        <div className="glass-panel flex h-[560px] flex-col rounded-xl p-4">
          <div ref={scrollRef} className="tutor-scroll min-h-0 flex-1 space-y-3 overflow-y-auto pr-2">
            {chat.map((turn, i) => (
              <div key={i} className={`flex ${turn.role === "user" ? "justify-end" : "justify-start"}`}>
                <div
                  className={`max-w-[85%] whitespace-pre-wrap break-words rounded-2xl border px-4 py-3 text-sm leading-relaxed ${
                    turn.role === "user"
                      ? "border-indigo-400/35 bg-indigo-500/20 text-white"
                      : "border-slate-800 bg-slate-950/80 text-slate-200"
                  }`}
                >
                  <div className="mb-1 text-[10px] font-semibold uppercase text-cyan-300">
                    {turn.role === "user" ? "You (teacher)" : "Confused student"}
                  </div>
                  {turn.content}
                </div>
              </div>
            ))}
            {sending && <p className="text-xs text-cyan-300">Hmm, let me think about that...</p>}
          </div>

          {error && (
            <p role="alert" className="mt-2 text-xs text-rose-400">
              {error} Your message was kept, so you can send it again.
            </p>
          )}

          <form
            onSubmit={(e) => {
              e.preventDefault();
              send();
            }}
            className="mt-3 flex gap-2 border-t border-slate-800 pt-3"
          >
            <textarea
              aria-label="Your explanation"
              value={input}
              rows={2}
              maxLength={3000}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
                  e.preventDefault();
                  send();
                }
              }}
              placeholder="Explain it in your own words..."
              className="min-w-0 flex-1 resize-none rounded-xl border border-slate-700 bg-slate-950/80 px-4 py-2 text-sm text-slate-100 outline-none focus:border-cyan-400"
            />
            <button
              type="submit"
              disabled={!input.trim() || sending}
              className="rounded-xl bg-gradient-to-r from-cyan-400 to-indigo-500 px-5 text-xs font-semibold text-slate-950 disabled:opacity-45"
            >
              Teach
            </button>
          </form>
        </div>

        <aside className="glass-panel h-fit space-y-4 rounded-xl p-4" aria-live="polite">
          <div>
            <div className="text-xs font-semibold uppercase text-slate-400">Student understanding</div>
            <div className="mt-1 text-3xl font-bold text-white">{result?.understanding_score ?? 0}%</div>
            <progress
              aria-label="Student understanding"
              value={result?.understanding_score ?? 0}
              max={100}
              className="mt-2 h-2 w-full accent-cyan-400"
            />
            <p className="mt-1 text-[11px] text-slate-400">AI estimate. It does not change your mastery score.</p>
          </div>

          {result?.topic_understood && (
            <p className="text-sm font-medium text-emerald-300">✓ You taught this topic successfully!</p>
          )}

          {!!result?.covered_points.length && (
            <div>
              <div className="text-xs font-semibold text-emerald-300">Explained well</div>
              <ul className="mt-1 list-disc pl-4 text-xs text-slate-300">
                {result.covered_points.map((p, i) => (
                  <li key={i}>{p}</li>
                ))}
              </ul>
            </div>
          )}

          {!!result?.missing_points.length && (
            <div>
              <div className="text-xs font-semibold text-amber-300">Still unclear</div>
              <ul className="mt-1 list-disc pl-4 text-xs text-slate-300">
                {result.missing_points.map((p, i) => (
                  <li key={i}>{p}</li>
                ))}
              </ul>
            </div>
          )}
        </aside>
      </div>
    </div>
  );
}
