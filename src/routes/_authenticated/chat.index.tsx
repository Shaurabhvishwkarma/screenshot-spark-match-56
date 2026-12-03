import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { createThread, profileQuery, setFirstMessage } from "@/hooks/use-aura";
import { AuraMark } from "@/components/aura/aura-mark";
import { Composer } from "@/components/aura/composer";

export const Route = createFileRoute("/_authenticated/chat/")({
  component: NewChat,
});

const STARTERS = [
  "Mujhe interview ke liye tips do",
  "आज का दिन कैसे प्लान करूँ?",
  "Explain black holes simply",
  "Ek mazedaar joke sunao",
];

function NewChat() {
  const profile = useQuery(profileQuery);
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const aiName = profile.data?.ai_name ?? "Aura";

  const start = useMutation({
    mutationFn: async (text: string) => {
      const threadId = await createThread();
      setFirstMessage(threadId, text);
      return threadId;
    },
    onSuccess: async (threadId) => {
      await queryClient.invalidateQueries({ queryKey: ["threads"] });
      navigate({ to: "/chat/$threadId", params: { threadId } });
    },
    onError: () => toast.error("Could not start a new chat. Please try again."),
  });

  return (
    <div className="aura-backdrop flex h-full flex-col">
      <div className="flex min-h-0 flex-1 flex-col items-center justify-center overflow-y-auto px-4 py-8 text-center">
        <AuraMark className="size-16" />
        <h1 className="mt-5 font-display text-2xl font-semibold tracking-tight md:text-3xl">
          Hi, I'm <span className="text-aura">{aiName}</span>
        </h1>
        <p className="mt-2 max-w-sm text-sm text-muted-foreground">
          Ask me anything in Hindi, Hinglish or English.
        </p>
        <div className="mt-6 flex max-w-xl flex-wrap justify-center gap-2">
          {STARTERS.map((s) => (
            <button
              key={s}
              type="button"
              disabled={start.isPending}
              onClick={() => start.mutate(s)}
              className="rounded-full border border-border bg-card px-4 py-2 text-sm transition-colors hover:border-primary/60 disabled:opacity-50"
            >
              {s}
            </button>
          ))}
        </div>
      </div>
      <div className="mx-auto w-full max-w-3xl px-4 pb-4">
        <Composer
          onSend={(text) => start.mutate(text)}
          placeholder={`Message ${aiName}…`}
          disabled={start.isPending}
        />
      </div>
    </div>
  );
}
