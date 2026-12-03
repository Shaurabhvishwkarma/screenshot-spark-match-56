import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { ArrowRight, Loader2, Mic, RotateCcw, Square } from "lucide-react";
import { attemptsQuery, useRecorder } from "@/hooks/use-english";
import { checkSpeaking, getSpeakingExercises, type SpeakingResult } from "@/lib/english.functions";
import {
  MAX_RECORDING_SECONDS,
  TOPICS,
  type Level,
  type SpeakMode,
  type TopicId,
} from "@/lib/english-practice";
import { Button } from "@/components/ui/button";
import { Card, ErrorNote, ListenButton, Pills, ScoreRing } from "./parts";

const MODES = [
  { id: "read_aloud", label: "Read aloud" },
  { id: "speak_answer", label: "Answer out loud" },
] as const;

type ExerciseSet = { mode: SpeakMode; level: Level; items: { text: string; hint: string }[] };

export function SpeakTab({ level }: { level: Level }) {
  const queryClient = useQueryClient();
  const [mode, setMode] = useState<SpeakMode>("read_aloud");
  const [topic, setTopic] = useState<TopicId>("daily");
  const [set, setSet] = useState<ExerciseSet | null>(null);
  const [index, setIndex] = useState(0);
  const [result, setResult] = useState<SpeakingResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const recorder = useRecorder();

  const generateFn = useServerFn(getSpeakingExercises);
  const checkFn = useServerFn(checkSpeaking);

  const generate = useMutation({
    mutationFn: () => generateFn({ data: { level, topic, mode } }),
    onMutate: () => setError(null),
    onSuccess: (response) => {
      if (!response.ok) return setError(response.error);
      setSet({ mode, level, items: response.items });
      setIndex(0);
      setResult(null);
    },
    onError: () => setError("The exercises could not be loaded. Please try again."),
  });

  const exercise = set?.items[index];

  const check = useMutation({
    mutationFn: (clip: Blob) => {
      if (!set || !exercise) throw new Error("No exercise is open.");
      const form = new FormData();
      form.set("audio", clip);
      form.set("mode", set.mode);
      form.set("level", set.level);
      form.set("prompt", exercise.text);
      return checkFn({ data: form });
    },
    onMutate: () => setError(null),
    onSuccess: (response) => {
      if (!response.ok) return setError(response.error);
      setResult(response);
      void queryClient.invalidateQueries({ queryKey: attemptsQuery.queryKey });
    },
    onError: () => setError("Your recording could not be checked. Please try again."),
  });

  const busy = generate.isPending || check.isPending || recorder.recording;
  const shownError = error ?? recorder.error;
  const missed = result?.words.filter((w) => !w.ok).map((w) => w.word) ?? [];

  return (
    <div className="space-y-5">
      <Card className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <Pills label="Exercise" options={MODES} value={mode} onChange={setMode} disabled={busy} />
          <Pills label="Topic" options={TOPICS} value={topic} onChange={setTopic} disabled={busy} />
        </div>
        <Button onClick={() => generate.mutate()} disabled={busy}>
          {generate.isPending && <Loader2 className="size-4 animate-spin" />}
          {generate.isPending ? "Writing your exercises…" : set ? "New set of exercises" : "Get exercises"}
        </Button>
        {!set && !generate.isPending && (
          <p className="text-sm text-muted-foreground">
            {mode === "read_aloud"
              ? "You get five sentences to read aloud. AURA scores how clearly each word came through and tells you how to say the ones it missed."
              : "You get five questions to answer in your own words. AURA corrects your grammar and shows a better way to say it."}
          </p>
        )}
      </Card>

      {set && exercise && (
        <Card className="space-y-5">
          <p className="text-xs font-medium uppercase tracking-widest text-muted-foreground">
            {set.mode === "read_aloud" ? "Read this aloud" : "Answer out loud"} · {index + 1} of {set.items.length}
          </p>
          <p className="font-display text-xl font-medium leading-relaxed md:text-2xl">
            {result && set.mode === "read_aloud"
              ? result.words.map((w, i) => (
                  <span
                    key={i}
                    className={
                      w.ok ? "text-aura-teal" : "text-aura-rose underline decoration-wavy underline-offset-4"
                    }
                  >
                    {w.word}{" "}
                  </span>
                ))
              : exercise.text}
          </p>
          {exercise.hint && <p className="text-sm text-muted-foreground">{exercise.hint}</p>}

          {!result && (
            <div className="flex flex-wrap items-center gap-3">
              {recorder.recording ? (
                <Button variant="destructive" onClick={recorder.stop}>
                  <Square className="size-4" />
                  Stop and check
                </Button>
              ) : (
                <Button
                  onClick={() => void recorder.start((clip) => check.mutate(clip))}
                  disabled={check.isPending || generate.isPending}
                >
                  {check.isPending ? <Loader2 className="size-4 animate-spin" /> : <Mic className="size-4" />}
                  {check.isPending ? "Listening to your recording…" : "Record"}
                </Button>
              )}
              {set.mode === "read_aloud" && !recorder.recording && <ListenButton text={exercise.text} />}
              {recorder.recording && (
                <span role="status" className="text-sm tabular-nums text-muted-foreground">
                  Recording… {recorder.seconds}s of {MAX_RECORDING_SECONDS}s
                </span>
              )}
            </div>
          )}

          {result && (
            <div className="space-y-4 border-t border-border pt-5">
              <div className="grid grid-cols-[auto_minmax(0,1fr)] items-start gap-4">
                <ScoreRing score={result.score} caption={set.mode === "read_aloud" ? "words heard" : "answer score"} />
                <div className="min-w-0 space-y-2 text-sm">
                  <p>
                    <span className="text-muted-foreground">AURA heard: </span>
                    {result.heard}
                  </p>
                  {missed.length > 0 && (
                    <p>
                      <span className="text-muted-foreground">Practise these words: </span>
                      {missed.join(", ")}
                    </p>
                  )}
                </div>
              </div>
              {result.feedback && <p className="whitespace-pre-line text-sm leading-relaxed">{result.feedback}</p>}
              {result.improved && (
                <div className="rounded-xl bg-muted p-4 text-sm">
                  <p className="text-xs font-medium uppercase tracking-widest text-muted-foreground">
                    A better way to say it
                  </p>
                  <p className="mt-2 leading-relaxed">{result.improved}</p>
                  <div className="mt-3">
                    <ListenButton text={result.improved} />
                  </div>
                </div>
              )}
              <div className="flex flex-wrap gap-3">
                <Button variant="secondary" onClick={() => setResult(null)}>
                  <RotateCcw className="size-4" />
                  Try again
                </Button>
                {index + 1 < set.items.length ? (
                  <Button
                    onClick={() => {
                      setIndex(index + 1);
                      setResult(null);
                    }}
                  >
                    Next
                    <ArrowRight className="size-4" />
                  </Button>
                ) : (
                  <p className="self-center text-sm text-aura-teal">That was the last one in this set.</p>
                )}
              </div>
            </div>
          )}
        </Card>
      )}

      {shownError && <ErrorNote>{shownError}</ErrorNote>}

      <p className="text-xs text-muted-foreground">
        Each recording (up to {MAX_RECORDING_SECONDS} seconds) is sent to AI speech recognition and is not kept;
        only the text and score are saved. Pronunciation is judged word by word from what the recognition heard,
        not from individual sounds, so treat it as a guide.
      </p>
    </div>
  );
}
