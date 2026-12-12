import React from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import TutorPage from "@/app/(student)/tutor/page";
import { getSpeechLocale, pickBestVoice, stripMarkdownForSpeech } from "@/lib/speech";

vi.mock("@/context/AppStateContext", () => ({
  useAppState: () => ({
    profile: {
      name: "Rasika Babe",
      email: "rasika@college.edu",
      educationLevel: "B.Tech",
      preferredLanguage: "hi",
      isAuthenticated: true,
    },
    setLanguage: vi.fn(),
    subjects: [
      {
        id: "subj-python",
        name: "Python Programming",
        slug: "python",
        description: "",
        accent: "cyan",
        topics: [],
      },
    ],
    tutorMessages: [
      {
        id: "m-voice-1",
        role: "assistant",
        content: "**SQL NULL** कभी `=` से बराबर नहीं होता।",
        language: "hi",
        timestamp: "Just now",
      },
    ],
    setTutorMessages: vi.fn(),
    addTutorMessage: vi.fn(),
    backendOnline: false,
  }),
}));

describe("speech utilities", () => {
  it("strips markdown syntax cleanly for natural speech", () => {
    const input = "## Concept\n- Use **IS NULL** instead of `col = NULL`.\n```sql\nSELECT 1;\n```";
    expect(stripMarkdownForSpeech(input)).toBe(
      "Concept Use IS NULL instead of col = NULL. code example."
    );
  });

  it("maps GapGuru languages to BCP-47 speech locales", () => {
    expect(getSpeechLocale("en")).toBe("en-IN");
    expect(getSpeechLocale("hi")).toBe("hi-IN");
    expect(getSpeechLocale("mr")).toBe("mr-IN");
  });

  it("selects exact voice or falls back from Marathi to Hindi voice", () => {
    const voices = [
      { lang: "en-US", name: "US English" },
      { lang: "hi-IN", name: "Hindi India" },
    ] as SpeechSynthesisVoice[];

    expect(pickBestVoice(voices, "hi")?.name).toBe("Hindi India");
    expect(pickBestVoice(voices, "mr")?.name).toBe("Hindi India");
    expect(pickBestVoice(voices, "en")?.name).toBe("US English");

    const withMarathi = [
      ...voices,
      { lang: "mr-IN", name: "Marathi India" } as SpeechSynthesisVoice,
    ];
    expect(pickBestVoice(withMarathi, "mr")?.name).toBe("Marathi India");
  });
});

describe("TutorPage voice controls", () => {
  const speakMock = vi.fn();
  const cancelMock = vi.fn();

  beforeEach(() => {
    speakMock.mockClear();
    cancelMock.mockClear();

    class MockUtterance {
      text: string;
      lang = "";
      rate = 1;
      voice: SpeechSynthesisVoice | null = null;
      onend: (() => void) | null = null;
      onerror: ((e: { error?: string }) => void) | null = null;
      constructor(text: string) {
        this.text = text;
      }
    }

    vi.stubGlobal("SpeechSynthesisUtterance", MockUtterance);
    Object.defineProperty(window, "speechSynthesis", {
      configurable: true,
      value: {
        speak: speakMock,
        cancel: cancelMock,
        getVoices: () => [{ lang: "hi-IN", name: "Hindi India" } as SpeechSynthesisVoice],
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
      },
    });
  });

  it("speaks cleaned assistant message in its language and stops when clicked again", () => {
    render(<TutorPage />);

    const listenBtn = screen.getByRole("button", { name: /listen to explanation/i });
    fireEvent.click(listenBtn);

    expect(speakMock).toHaveBeenCalledTimes(1);
    const spokenUtterance = speakMock.mock.calls[0][0] as { text: string; lang: string };
    expect(spokenUtterance.text).toBe("SQL NULL कभी = से बराबर नहीं होता।");
    expect(spokenUtterance.lang).toBe("hi-IN");

    const stopBtn = screen.getByRole("button", { name: /stop reading aloud/i });
    fireEvent.click(stopBtn);
    expect(cancelMock).toHaveBeenCalled();
  });
});
