import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { ArrowRight, Check, Loader2, X } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { attemptsQuery } from "@/hooks/use-english";
import { getVocabularyDrill } from "@/lib/english.functions";
import type { Level } from "@/lib/english-practice";
import { Button } from "@/components/ui/button";
import { Card, ErrorNote, ListenButton } from "./parts";

type Drill = {
  level: Level;
  items: {
    word: string;
    partOfSpeech: string;
    meaning: string;
    meaningHindi: string;
    example: string;
    options: string[];
  }[];
};

export function VocabularyTab({ level }: { level: Level }) {
  const queryClient = useQueryClient();
  const [drill, setDrill] = useState<Drill | null>(null);
  const [index, setIndex] = useState(0);
  const [picked, setPicked] = useState<string | null>(null);
  const [correct, setCorrect] = useState(0);
  const [done, setDone] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const drillFn = useServerFn(getVocabularyDrill);
  const start = useMutation({
    mutationFn: () => drillFn({ data: { level } }),
    onMutate: () => setError(null),
    onSuccess: (response) => {
      if (!response.ok) return setError(response.error);
      setDrill({ level, items: response.items });
      setIndex(0);
      setPicked(null);
      setCorrect(0);
      setDone(false);
    },
    onError: () => setError("The drill could not be loaded. Please try again."),
  });

  const card = drill?.items[index];

  const answer = useMutation({
    mutationFn: async (option: string) => {
      if (!drill || !card) throw new Error("No drill is open.");
      const right = option === card.meaning;
      const { error: saveError } = await supabase.from("practice_attempts").insert({
        kind: "vocabulary",
        level: drill.level,
        prompt: card.word,
        answer: option,
        score: right ? 100 : 0,
        feedback: card.meaning,
      });
      if (saveError) throw saveError;
      return { option, right };
    },
    onMutate: () => setError(null),
    onSuccess: ({ option, right }) => {
      setPicked(option);
      if (right) setCorrect((n) => n + 1);
      void queryClient.invalidateQueries({ queryKey: attemptsQuery.queryKey });
    },
    onError: () => setError("Your answer could not be saved. Please pick it again."),
  });

  return (
    <div className="space-y-5">
      {(!drill || done) && (
        <Card className="space-y-4">
          {done && drill ? (
            <div>
              <p className="font-display text-2xl font-semibold">
                {correct} of {drill.items.length} correct
              </p>
              <p className="mt-1 text-sm text-muted-foreground">
                Words you missed come back in a later drill until you get them right.
              </p>
            </div>
          ) : (
            <p className="text-sm text-muted-foreground">
              Each drill has five new words for your level, with the meaning in English and Hindi. Words you already
              got right are not repeated.
            </p>
          )}
          <Button onClick={() => start.mutate()} disabled={start.isPending}>
            {start.isPending && <Loader2 className="size-4 animate-spin" />}
            {start.isPending ? "Choosing your words…" : done ? "Start another drill" : "Start a drill"}
          </Button>
        </Card>
      )}

      {drill && card && !done && (
        <Card className="space-y-5">
          <p className="text-xs font-medium uppercase tracking-widest text-muted-foreground">
            Word {index + 1} of {drill.items.length}
          </p>
          <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3">
            <div className="min-w-0">
              <h2 className="font-display text-3xl font-semibold break-words">{card.word}</h2>
              {card.partOfSpeech && <p className="text-sm text-muted-foreground">{card.partOfSpeech}</p>}
            </div>
            <ListenButton text={card.word} />
          </div>

          <fieldset disabled={picked !== null || answer.isPending} className="space-y-2">
            <legend className="text-sm text-muted-foreground">What does it mean?</legend>
            {card.options.map((option) => {
              const isRight = option === card.meaning;
              const state =
                picked === null
                  ? "border-border hover:border-primary/60"
                  : isRight
                    ? "border-aura-teal text-aura-teal"
                    : option === picked
                      ? "border-aura-rose text-aura-rose"
                      : "border-border opacity-60";
              return (
                <button
                  key={option}
                  type="button"
                  onClick={() => answer.mutate(option)}
                  className={`grid w-full grid-cols-[minmax(0,1fr)_auto] items-center gap-3 rounded-xl border px-4 py-3 text-left text-sm transition-colors ${state}`}
                >
                  <span className="min-w-0">{option}</span>
                  {picked !== null && isRight && <Check className="size-4 shrink-0" aria-label="Correct answer" />}
                  {picked === option && !isRight && <X className="size-4 shrink-0" aria-label="Your answer, not correct" />}
                </button>
              );
            })}
          </fieldset>

          {picked !== null && (
            <div className="space-y-3 border-t border-border pt-5 text-sm">
              <p role="status" className="font-medium">
                {picked === card.meaning ? "Correct!" : "Not quite."}
              </p>
              {card.meaningHindi && (
                <p>
                  <span className="text-muted-foreground">Hindi: </span>
                  {card.meaningHindi}
                </p>
              )}
              {card.example && (
                <p>
                  <span className="text-muted-foreground">Example: </span>
                  {card.example}
                </p>
              )}
              <Button
                onClick={() => {
                  if (index + 1 < drill.items.length) {
                    setIndex(index + 1);
                    setPicked(null);
                  } else {
                    setDone(true);
                  }
                }}
              >
                {index + 1 < drill.items.length ? "Next word" : "See my score"}
                <ArrowRight className="size-4" />
              </Button>
            </div>
          )}
        </Card>
      )}

      {error && <ErrorNote>{error}</ErrorNote>}
    </div>
  );
}
