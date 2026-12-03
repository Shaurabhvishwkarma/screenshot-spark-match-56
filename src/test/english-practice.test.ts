import { describe, expect, it } from "vitest";
import { scorePronunciation, summariseProgress, type AttemptRow } from "@/lib/english-practice";

describe("pronunciation score", () => {
  it("gives 100 when every word was heard, ignoring case and punctuation", () => {
    const { score, words } = scorePronunciation("Could you help me, please?", "could you help me please");
    expect(score).toBe(100);
    expect(words.every((w) => w.ok)).toBe(true);
  });

  it("marks only the words that were not heard and scores the share that were", () => {
    const { score, words } = scorePronunciation("I would like three vegetables", "I would like tree vegetables");
    expect(score).toBe(80);
    expect(words.filter((w) => !w.ok).map((w) => w.word)).toEqual(["three"]);
  });

  it("does not lose the rest of the sentence when a word is skipped or added", () => {
    expect(scorePronunciation("The weather is very nice today", "the weather very nice today").score).toBe(83);
    expect(scorePronunciation("Nice to meet you", "um nice to uh meet you").score).toBe(100);
  });

  it("scores 0 when nothing matches", () => {
    expect(scorePronunciation("Good morning", "").score).toBe(0);
  });
});

describe("progress tracker", () => {
  const at = (daysAgo: number, hour = 10) => new Date(2026, 11, 3 - daysAgo, hour).toISOString();
  const now = new Date(2026, 11, 3, 22);
  const row = (kind: string, prompt: string, score: number, daysAgo: number, hour?: number): AttemptRow => ({
    kind,
    prompt,
    score,
    created_at: at(daysAgo, hour),
  });

  it("counts a streak of days in a row, and keeps it alive until the end of today", () => {
    const three = [row("read_aloud", "a", 80, 0), row("read_aloud", "b", 60, 1), row("vocabulary", "c", 100, 2)];
    expect(summariseProgress(three, now).streakDays).toBe(3);
    const notYetToday = [row("read_aloud", "b", 60, 1), row("vocabulary", "c", 100, 2)];
    expect(summariseProgress(notYetToday, now).streakDays).toBe(2);
    const broken = [row("read_aloud", "a", 80, 0), row("read_aloud", "b", 60, 2)];
    expect(summariseProgress(broken, now).streakDays).toBe(1);
    expect(summariseProgress([row("read_aloud", "b", 60, 3)], now).streakDays).toBe(0);
  });

  it("averages speaking scores and counts a word as learned only when the latest answer was right", () => {
    const summary = summariseProgress(
      [
        row("read_aloud", "s1", 90, 0),
        row("speak_answer", "q1", 70, 0),
        row("vocabulary", "Resilient", 0, 1),
        row("vocabulary", "resilient", 100, 0),
        row("vocabulary", "candid", 100, 1),
        row("vocabulary", "candid", 0, 0, 12),
      ],
      now,
    );
    expect(summary.speakingAverage).toBe(80);
    expect(summary.wordsLearned).toBe(1);
    expect(summary.vocabularyAccuracy).toBe(50);
    expect(summary.total).toBe(6);
    expect(summary.lastSevenDays).toHaveLength(7);
    expect(summary.lastSevenDays[6]?.count).toBe(4);
  });

  it("shows no averages before any practice", () => {
    const empty = summariseProgress([], now);
    expect(empty.speakingAverage).toBeNull();
    expect(empty.vocabularyAccuracy).toBeNull();
    expect(empty.streakDays).toBe(0);
  });
});
