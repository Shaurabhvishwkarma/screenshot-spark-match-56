import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { LEVELS, SPEAK_MODES, TOPIC_IDS, scorePronunciation, type WordResult } from "./english-practice";
import {
  aiErrorMessage,
  generateExercises,
  generateVocabulary,
  pronunciationTips,
  reviewSpokenAnswer,
  transcribe,
  type Exercise,
  type VocabularyCard,
} from "./english.server";

type Failed = { ok: false; error: string };

const MAX_AUDIO_BYTES = 8 * 1024 * 1024;

export const getSpeakingExercises = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data) =>
    z.object({ level: z.enum(LEVELS), topic: z.enum(TOPIC_IDS), mode: z.enum(SPEAK_MODES) }).parse(data),
  )
  .handler(async ({ data, context }): Promise<{ ok: true; items: Exercise[] } | Failed> => {
    const { data: profile } = await context.supabase
      .from("profiles")
      .select("language")
      .eq("id", context.userId)
      .maybeSingle();
    try {
      const items = await generateExercises(data.mode, data.level, data.topic, profile?.language ?? "auto");
      return { ok: true, items };
    } catch (error) {
      return { ok: false, error: aiErrorMessage(error) };
    }
  });

export const getVocabularyDrill = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data) => z.object({ level: z.enum(LEVELS) }).parse(data))
  .handler(async ({ data, context }): Promise<{ ok: true; items: VocabularyCard[] } | Failed> => {
    // RLS limits this to the signed-in learner's own answers. Oldest first, so the latest answer wins.
    const { data: past, error } = await context.supabase
      .from("practice_attempts")
      .select("prompt, score")
      .eq("kind", "vocabulary")
      .order("created_at", { ascending: true })
      .limit(1000);
    if (error) {
      console.error("english: loading vocabulary history failed", error.message);
      return { ok: false, error: "Could not load your vocabulary history." };
    }
    const latest = new Map<string, boolean>();
    for (const row of past) latest.set(row.prompt.trim().toLowerCase(), row.score === 100);
    const learned = [...latest].filter(([, correct]) => correct).map(([word]) => word).slice(-150);
    const missed = [...latest].filter(([, correct]) => !correct).map(([word]) => word).slice(-10);
    try {
      return { ok: true, items: await generateVocabulary(data.level, learned, missed) };
    } catch (error) {
      return { ok: false, error: aiErrorMessage(error) };
    }
  });

export type SpeakingResult = {
  ok: true;
  heard: string;
  score: number;
  feedback: string;
  /** Read aloud only: each word of the sentence and whether it was heard. */
  words: WordResult[];
  /** Spoken answer only: a corrected version of what the learner said. */
  improved: string;
};

const speakingFields = z.object({
  mode: z.enum(SPEAK_MODES),
  level: z.enum(LEVELS),
  prompt: z.string().trim().min(1).max(600),
});

export const checkSpeaking = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data) => {
    if (!(data instanceof FormData)) throw new Error("Expected a recording.");
    const audio = data.get("audio");
    if (!(audio instanceof Blob)) throw new Error("Expected a recording.");
    const fields = speakingFields.parse({
      mode: data.get("mode"),
      level: data.get("level"),
      prompt: data.get("prompt"),
    });
    return { ...fields, audio };
  })
  .handler(async ({ data, context }): Promise<SpeakingResult | Failed> => {
    if (data.audio.size < 1000) return { ok: false, error: "That recording was too short. Try again." };
    if (data.audio.size > MAX_AUDIO_BYTES) return { ok: false, error: "That recording is too long." };

    const { data: profile } = await context.supabase
      .from("profiles")
      .select("language")
      .eq("id", context.userId)
      .maybeSingle();
    const language = profile?.language ?? "auto";

    let result: SpeakingResult;
    try {
      const heard = await transcribe(data.audio);
      if (!heard) return { ok: false, error: "No speech was heard. Move closer to the microphone and try again." };

      if (data.mode === "read_aloud") {
        const { score, words } = scorePronunciation(data.prompt, heard);
        let feedback = "";
        try {
          feedback = await pronunciationTips(
            data.prompt,
            heard,
            words.filter((w) => !w.ok).map((w) => w.word),
            language,
          );
        } catch (error) {
          // The score is already known; tips are an extra.
          aiErrorMessage(error);
        }
        result = { ok: true, heard, score, feedback, words, improved: "" };
      } else {
        const review = await reviewSpokenAnswer(data.prompt, heard, data.level, language);
        result = { ok: true, heard, words: [], ...review };
      }
    } catch (error) {
      return { ok: false, error: aiErrorMessage(error) };
    }

    const { error: saveError } = await context.supabase.from("practice_attempts").insert({
      user_id: context.userId,
      kind: data.mode,
      level: data.level,
      prompt: data.prompt,
      answer: result.heard,
      score: result.score,
      feedback: result.improved ? `${result.feedback}\n\nBetter: ${result.improved}` : result.feedback,
    });
    if (saveError) {
      console.error("english: saving attempt failed", saveError.message);
      return { ok: false, error: "Your attempt was checked but could not be saved. Please try again." };
    }
    return result;
  });
