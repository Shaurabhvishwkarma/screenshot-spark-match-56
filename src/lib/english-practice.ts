// Pure rules for English practice, shared by the server functions, the screen and the tests.

export const LEVELS = ["beginner", "intermediate", "advanced"] as const;
export type Level = (typeof LEVELS)[number];

export const TOPICS = [
  { id: "daily", label: "Daily conversation" },
  { id: "interview", label: "Job interview" },
  { id: "travel", label: "Travel" },
  { id: "work", label: "Workplace" },
] as const;
export const TOPIC_IDS = ["daily", "interview", "travel", "work"] as const;
export type TopicId = (typeof TOPIC_IDS)[number];

export const SPEAK_MODES = ["read_aloud", "speak_answer"] as const;
export type SpeakMode = (typeof SPEAK_MODES)[number];

export type AttemptKind = SpeakMode | "vocabulary";

export const KIND_LABELS: Record<AttemptKind, string> = {
  read_aloud: "Read aloud",
  speak_answer: "Spoken answer",
  vocabulary: "Vocabulary",
};

export const DRILL_SIZE = 5;
export const MAX_RECORDING_SECONDS = 30;

function normaliseWord(word: string): string {
  return word
    .toLowerCase()
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[^a-z0-9']/g, "")
    .replace(/^'+|'+$/g, "");
}

export type WordResult = { word: string; ok: boolean };

/**
 * Compares the sentence the learner was asked to read with what speech recognition heard.
 * A target word counts as said when it appears in the heard text in the same order.
 * The score is the share of target words that were heard, out of 100.
 */
export function scorePronunciation(target: string, heard: string): { score: number; words: WordResult[] } {
  const shown = target.split(/\s+/).filter((w) => normaliseWord(w) !== "");
  const want = shown.map(normaliseWord);
  const got = heard.split(/\s+/).map(normaliseWord).filter(Boolean);
  if (want.length === 0) return { score: 0, words: [] };

  // Longest common subsequence, so extra or missing words do not shift everything after them.
  const rows = want.length + 1;
  const cols = got.length + 1;
  const table = new Uint16Array(rows * cols);
  for (let i = want.length - 1; i >= 0; i--) {
    for (let j = got.length - 1; j >= 0; j--) {
      table[i * cols + j] =
        want[i] === got[j]
          ? (table[(i + 1) * cols + j + 1] ?? 0) + 1
          : Math.max(table[(i + 1) * cols + j] ?? 0, table[i * cols + j + 1] ?? 0);
    }
  }
  const ok = new Array<boolean>(want.length).fill(false);
  let i = 0;
  let j = 0;
  while (i < want.length && j < got.length) {
    if (want[i] === got[j]) {
      ok[i] = true;
      i++;
      j++;
    } else if ((table[(i + 1) * cols + j] ?? 0) >= (table[i * cols + j + 1] ?? 0)) {
      i++;
    } else {
      j++;
    }
  }
  const matched = ok.filter(Boolean).length;
  return {
    score: Math.round((matched / want.length) * 100),
    words: shown.map((word, index) => ({ word, ok: ok[index] ?? false })),
  };
}

export type AttemptRow = { kind: string; prompt: string; score: number; created_at: string };

export type ProgressSummary = {
  total: number;
  streakDays: number;
  speakingCount: number;
  speakingAverage: number | null;
  vocabularyAnswered: number;
  vocabularyAccuracy: number | null;
  wordsLearned: number;
  lastSevenDays: { day: string; label: string; count: number }[];
};

function dayKey(date: Date): string {
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${date.getFullYear()}-${month}-${day}`;
}

function daysBefore(date: Date, days: number): Date {
  const copy = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  copy.setDate(copy.getDate() - days);
  return copy;
}

const average = (values: number[]) =>
  values.length === 0 ? null : Math.round(values.reduce((sum, v) => sum + v, 0) / values.length);

/**
 * Turns saved attempts into the numbers on the progress tab. Days are the learner's local days.
 * The streak counts back from today, or from yesterday when today has no practice yet.
 * A word is learned when the learner's latest answer for it was correct.
 */
export function summariseProgress(attempts: AttemptRow[], now: Date): ProgressSummary {
  const perDay = new Map<string, number>();
  for (const attempt of attempts) {
    const key = dayKey(new Date(attempt.created_at));
    perDay.set(key, (perDay.get(key) ?? 0) + 1);
  }

  let streakDays = 0;
  let offset = perDay.has(dayKey(now)) ? 0 : 1;
  while (perDay.has(dayKey(daysBefore(now, offset)))) {
    streakDays++;
    offset++;
  }

  const speaking = attempts.filter((a) => a.kind === "read_aloud" || a.kind === "speak_answer");
  const vocabulary = attempts.filter((a) => a.kind === "vocabulary");

  const latest = new Map<string, { at: number; correct: boolean }>();
  for (const attempt of vocabulary) {
    const word = attempt.prompt.trim().toLowerCase();
    const at = new Date(attempt.created_at).getTime();
    const seen = latest.get(word);
    if (!seen || at >= seen.at) latest.set(word, { at, correct: attempt.score === 100 });
  }

  const lastSevenDays = Array.from({ length: 7 }, (_, index) => {
    const date = daysBefore(now, 6 - index);
    const day = dayKey(date);
    return {
      day,
      label: date.toLocaleDateString("en-IN", { weekday: "short" }),
      count: perDay.get(day) ?? 0,
    };
  });

  return {
    total: attempts.length,
    streakDays,
    speakingCount: speaking.length,
    speakingAverage: average(speaking.map((a) => a.score)),
    vocabularyAnswered: vocabulary.length,
    vocabularyAccuracy: average(vocabulary.map((a) => a.score)),
    wordsLearned: [...latest.values()].filter((w) => w.correct).length,
    lastSevenDays,
  };
}
