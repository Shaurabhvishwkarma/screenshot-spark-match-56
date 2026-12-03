// Server-only AI calls for English practice. Never import this from a component.
import {
  GatewayError,
  PaymentRequiredError,
  RateLimitError,
  streamResponse,
  transcribeAudio,
} from "@lovable.dev/ai-gateway";
import { z } from "zod";
import { DRILL_SIZE, type Level, type SpeakMode, type TopicId } from "./english-practice";

const LEVEL_GUIDE: Record<Level, string> = {
  beginner: "Beginner: short everyday sentences of 5 to 8 very common words.",
  intermediate: "Intermediate: natural sentences of 10 to 16 words, with common phrases and idioms.",
  advanced: "Advanced: 16 to 24 words, with richer vocabulary and sounds Indian learners find tricky (th, v/w, r/l).",
};

const TOPIC_GUIDE: Record<TopicId, string> = {
  daily: "everyday conversation with friends, family and shopkeepers",
  interview: "job interviews",
  travel: "travel: airports, hotels, directions, restaurants",
  work: "the workplace: meetings, emails, colleagues",
};

const EXPLAIN_IN: Record<string, string> = {
  auto: "Write explanations in simple, clear English.",
  english: "Write explanations in simple, clear English.",
  hindi: "Write explanations in Hindi (Devanagari script); keep the English words being taught in English.",
  hinglish:
    "Write explanations in Hinglish (Hindi in Roman letters mixed with English); keep the English words being taught in English.",
};

const explainIn = (language: string) => EXPLAIN_IN[language] ?? "Write explanations in simple, clear English.";

/** A message that is safe to show the learner; provider details stay in the server log. */
export function aiErrorMessage(error: unknown): string {
  if (error instanceof PaymentRequiredError) {
    return "AURA has run out of AI credits. Add credits to keep practising.";
  }
  if (error instanceof RateLimitError) {
    return "AURA is busy right now. Try again in a moment.";
  }
  if (error instanceof GatewayError) {
    console.error("english: gateway error", error.code, error.httpStatus, error.ids);
  } else {
    console.error("english: failed", error);
  }
  return "That did not work just now. Please try again.";
}

type JsonFormat = { name: string; schema: Record<string, unknown> };

async function generate(instructions: string, input: string, format?: JsonFormat): Promise<string> {
  const events = await streamResponse({
    model: "openai/gpt-6.1-sol",
    instructions,
    input,
    ...(format
      ? { text: { format: { type: "json_schema" as const, name: format.name, schema: format.schema, strict: true } } }
      : {}),
  });
  let full = "";
  let completed = false;
  for await (const event of events) {
    if (event.type === "response.output_text.delta") full += event.delta;
    else if (event.type === "response.completed") completed = true;
  }
  if (!completed || !full.trim()) throw new Error("The reply was cut off.");
  return full.trim();
}

const exerciseSet = z.object({
  items: z.array(z.object({ text: z.string().min(1), hint: z.string() })).min(1),
});
export type Exercise = z.infer<typeof exerciseSet>["items"][number];

export async function generateExercises(
  mode: SpeakMode,
  level: Level,
  topic: TopicId,
  language: string,
): Promise<Exercise[]> {
  const task =
    mode === "read_aloud"
      ? `Write ${DRILL_SIZE} different English sentences for the learner to read aloud. Spell numbers out as words and use no abbreviations or symbols. In "hint", give the meaning of the sentence.`
      : `Write ${DRILL_SIZE} different questions the learner answers out loud in two or three English sentences. In "hint", give one short tip on what a good answer includes.`;
  const raw = await generate(
    [
      "You write speaking exercises for an Indian learner practising spoken English.",
      `Topic: ${TOPIC_GUIDE[topic]}.`,
      LEVEL_GUIDE[level],
      task,
      `"text" is always in English. ${explainIn(language)} That applies to "hint".`,
    ].join("\n"),
    "Create a fresh set now.",
    {
      name: "exercise_set",
      schema: {
        type: "object",
        properties: {
          items: {
            type: "array",
            items: {
              type: "object",
              properties: { text: { type: "string" }, hint: { type: "string" } },
              required: ["text", "hint"],
              additionalProperties: false,
            },
          },
        },
        required: ["items"],
        additionalProperties: false,
      },
    },
  );
  return exerciseSet.parse(JSON.parse(raw)).items.slice(0, DRILL_SIZE);
}

const wordSet = z.object({
  items: z
    .array(
      z.object({
        word: z.string().min(1),
        part_of_speech: z.string(),
        meaning: z.string().min(1),
        meaning_hindi: z.string(),
        example: z.string(),
        wrong_meanings: z.array(z.string().min(1)).min(3),
      }),
    )
    .min(1),
});

export type VocabularyCard = {
  word: string;
  partOfSpeech: string;
  meaning: string;
  meaningHindi: string;
  example: string;
  options: string[];
};

export async function generateVocabulary(
  level: Level,
  learned: string[],
  missed: string[],
): Promise<VocabularyCard[]> {
  const raw = await generate(
    [
      "You build vocabulary drills for an Indian learner of English.",
      LEVEL_GUIDE[level].replace(/sentences? of[^,.]*/, "useful words"),
      `Choose ${DRILL_SIZE} useful English words or short phrases for this level.`,
      'For each: "meaning" is a short plain-English definition (under 12 words); "meaning_hindi" is the Hindi meaning in Devanagari; "example" is one natural sentence using the word; "wrong_meanings" are exactly three believable but wrong definitions of similar length to the right one.',
      learned.length ? `Do not use these words, the learner already knows them: ${learned.join(", ")}.` : "",
      missed.length
        ? `The learner got these wrong before; include up to two of them again: ${missed.join(", ")}.`
        : "",
    ]
      .filter(Boolean)
      .join("\n"),
    "Create a fresh drill now.",
    {
      name: "vocabulary_drill",
      schema: {
        type: "object",
        properties: {
          items: {
            type: "array",
            items: {
              type: "object",
              properties: {
                word: { type: "string" },
                part_of_speech: { type: "string" },
                meaning: { type: "string" },
                meaning_hindi: { type: "string" },
                example: { type: "string" },
                wrong_meanings: { type: "array", items: { type: "string" } },
              },
              required: ["word", "part_of_speech", "meaning", "meaning_hindi", "example", "wrong_meanings"],
              additionalProperties: false,
            },
          },
        },
        required: ["items"],
        additionalProperties: false,
      },
    },
  );
  return wordSet
    .parse(JSON.parse(raw))
    .items.slice(0, DRILL_SIZE)
    .map((item) => {
      const options = [item.meaning, ...item.wrong_meanings.slice(0, 3)];
      for (let i = options.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        const a = options[i]!;
        options[i] = options[j]!;
        options[j] = a;
      }
      return {
        word: item.word,
        partOfSpeech: item.part_of_speech,
        meaning: item.meaning,
        meaningHindi: item.meaning_hindi,
        example: item.example,
        options,
      };
    });
}

const EXTENSIONS: Record<string, string> = { webm: "webm", mp4: "mp4", ogg: "ogg", wav: "wav", mpeg: "mp3" };

/** What speech recognition heard in the recording. No hint text is sent, so it cannot be nudged towards the target. */
export async function transcribe(audio: Blob): Promise<string> {
  const subtype = (audio.type.split(";")[0] ?? "").split("/")[1] ?? "webm";
  const file = new File([audio], `speech.${EXTENSIONS[subtype] ?? "webm"}`, { type: audio.type || "audio/webm" });
  const result = await transcribeAudio({ model: "openai/gpt-transcribe", file, language: "en" });
  return (typeof result === "string" ? result : result.text).trim();
}

export async function pronunciationTips(
  target: string,
  heard: string,
  missed: string[],
  language: string,
): Promise<string> {
  return generate(
    [
      "You are a kind English pronunciation coach for an Indian learner.",
      "The learner read a sentence aloud. You get the sentence, what speech recognition heard, and the words it did not hear correctly.",
      "You cannot hear the audio, so never claim to have heard a sound. Base your advice only on the difference between the two texts.",
      missed.length
        ? "For up to three of the missed words, explain how to say the word: syllables, the stressed syllable and the tricky sound, compared with what was heard."
        : "Every word was recognised. Praise briefly and give one tip on rhythm or stress for this sentence.",
      "At most 70 words, plain text, no Markdown.",
      explainIn(language),
    ].join("\n"),
    `Sentence: ${target}\nHeard: ${heard}\nMissed words: ${missed.join(", ") || "none"}`,
  );
}

const answerReview = z.object({
  score: z.number(),
  feedback: z.string(),
  improved: z.string(),
});

export async function reviewSpokenAnswer(question: string, heard: string, level: Level, language: string) {
  const raw = await generate(
    [
      "You are a kind spoken-English coach for an Indian learner.",
      "The learner answered a question out loud; you get the speech-recognition transcript of the answer.",
      `Their level: ${level}. Judge grammar, word choice, and whether the answer fits the question.`,
      '"score" is a whole number from 0 to 100. "feedback" names what was good and the one or two most useful corrections, in at most 70 words of plain text. "improved" is a natural, corrected English version of their own answer, keeping their ideas.',
      `${explainIn(language)} That applies to "feedback"; "improved" is always English.`,
    ].join("\n"),
    `Question: ${question}\nLearner's answer: ${heard}`,
    {
      name: "answer_review",
      schema: {
        type: "object",
        properties: {
          score: { type: "integer" },
          feedback: { type: "string" },
          improved: { type: "string" },
        },
        required: ["score", "feedback", "improved"],
        additionalProperties: false,
      },
    },
  );
  const review = answerReview.parse(JSON.parse(raw));
  return { ...review, score: Math.min(100, Math.max(0, Math.round(review.score))) };
}
