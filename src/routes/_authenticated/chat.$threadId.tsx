import { useEffect, useMemo } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useChat } from "@ai-sdk/react";
import { DefaultChatTransport, type UIMessage } from "ai";
import { BookmarkPlus } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import {
  memoriesQuery,
  profileQuery,
  takeFirstMessage,
  threadMessagesQuery,
} from "@/hooks/use-aura";
import {
  Conversation,
  ConversationContent,
  ConversationScrollButton,
} from "@/components/ai-elements/conversation";
import { Message, MessageContent, MessageResponse } from "@/components/ai-elements/message";
import { Shimmer } from "@/components/ai-elements/shimmer";
import { AuraMark } from "@/components/aura/aura-mark";
import { Composer } from "@/components/aura/composer";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/_authenticated/chat/$threadId")({
  component: ThreadPage,
});

function ThreadPage() {
  const { threadId } = Route.useParams();
  const thread = useQuery(threadMessagesQuery(threadId));

  if (thread.isPending || thread.isFetching) {
    return (
      <div className="flex h-full items-center justify-center">
        <Shimmer>Opening your chat…</Shimmer>
      </div>
    );
  }
  if (thread.isError || !thread.data.exists) {
    return (
      <div className="flex h-full flex-col items-center justify-center gap-3 px-4 text-center">
        <p className="text-sm text-muted-foreground">This chat could not be found.</p>
        <Button asChild>
          <Link to="/chat">Start a new chat</Link>
        </Button>
      </div>
    );
  }

  const initial: UIMessage[] = thread.data.messages.map((m) => ({
    id: m.id,
    role: m.role === "assistant" ? "assistant" : "user",
    parts: [{ type: "text", text: m.content }],
  }));
  return <ChatWindow key={threadId} threadId={threadId} initialMessages={initial} />;
}

function ChatWindow({ threadId, initialMessages }: { threadId: string; initialMessages: UIMessage[] }) {
  const queryClient = useQueryClient();
  const profile = useQuery(profileQuery);
  const aiName = profile.data?.ai_name ?? "Aura";

  const transport = useMemo(
    () =>
      new DefaultChatTransport<UIMessage>({
        api: "/api/chat",
        headers: async () => {
          const { data } = await supabase.auth.getSession();
          return { Authorization: `Bearer ${data.session?.access_token ?? ""}` };
        },
        prepareSendMessagesRequest: ({ id, messages }) => {
          const last = messages[messages.length - 1];
          const text = (last?.parts ?? [])
            .map((p) => (p.type === "text" ? p.text : ""))
            .join("");
          return { body: { id, text } };
        },
      }),
    [],
  );

  const { messages, sendMessage, status, stop, error } = useChat({
    id: threadId,
    messages: initialMessages,
    transport,
    onFinish: () => {
      void queryClient.invalidateQueries({ queryKey: ["threads"] });
      void queryClient.invalidateQueries({ queryKey: ["memories"] });
    },
  });

  // Sends the message typed on the "new chat" screen. Deferred by a tick so that a
  // development double-mount (whose cleanup stops the chat) cannot cancel it.
  useEffect(() => {
    const timer = window.setTimeout(() => {
      const first = takeFirstMessage(threadId);
      if (first) void sendMessage({ text: first });
    }, 0);
    return () => window.clearTimeout(timer);
  }, [threadId, sendMessage]);

  const busy = status === "submitted" || status === "streaming";

  return (
    <div className="flex h-full min-h-0 flex-col">
      <Conversation className="min-h-0">
        <ConversationContent className="mx-auto w-full max-w-3xl">
          {messages.map((message) => (
            <Message key={message.id} from={message.role}>
              {message.role === "assistant" && (
                <div className="flex items-center gap-2 text-xs font-medium text-muted-foreground">
                  <AuraMark className="size-4" />
                  {aiName}
                </div>
              )}
              <MessageContent>
                {message.parts.map((part, i) =>
                  part.type !== "text" ? null : message.role === "assistant" ? (
                    <MessageResponse key={i}>{part.text}</MessageResponse>
                  ) : (
                    <p key={i} className="whitespace-pre-wrap">
                      {part.text}
                    </p>
                  ),
                )}
              </MessageContent>
            </Message>
          ))}
          {status === "submitted" && (
            <div className="flex items-center gap-2 text-sm">
              <AuraMark className="size-4" />
              <Shimmer>{`${aiName} is thinking…`}</Shimmer>
            </div>
          )}
          {error && (
            <p role="alert" className="rounded-lg border border-destructive/50 px-4 py-3 text-sm text-destructive">
              {error.message || "Something went wrong. Please try again."}
            </p>
          )}
        </ConversationContent>
        <ConversationScrollButton />
      </Conversation>

      <div className="mx-auto w-full max-w-3xl space-y-2 px-4 pb-4">
        {!busy && <MemorySuggestions aiName={aiName} />}
        <Composer
          onSend={(text) => void sendMessage({ text })}
          placeholder={`Message ${aiName}…`}
          status={status}
          onStop={() => void stop()}
          focusKey={threadId}
        />
      </div>
    </div>
  );
}

function MemorySuggestions({ aiName }: { aiName: string }) {
  const queryClient = useQueryClient();
  const memories = useQuery(memoriesQuery);
  const pending = (memories.data ?? []).filter((m) => m.status === "pending");

  const decide = useMutation({
    mutationFn: async ({ id, keep }: { id: string; keep: boolean }) => {
      const result = keep
        ? await supabase.from("memories").update({ status: "approved" }).eq("id", id)
        : await supabase.from("memories").delete().eq("id", id);
      if (result.error) throw result.error;
      return keep;
    },
    onSuccess: (keep) => {
      void queryClient.invalidateQueries({ queryKey: ["memories"] });
      if (keep) toast.success(`${aiName} will remember that.`);
    },
    onError: () => toast.error("Could not update that memory."),
  });

  return pending.map((m) => (
    <div
      key={m.id}
      className="grid grid-cols-[auto_minmax(0,1fr)] items-start gap-3 rounded-xl border border-primary/40 bg-card px-4 py-3 sm:grid-cols-[auto_minmax(0,1fr)_auto] sm:items-center"
    >
      <BookmarkPlus className="mt-0.5 size-4 shrink-0 text-primary sm:mt-0" />
      <p className="min-w-0 text-sm">
        <span className="text-muted-foreground">Remember this? </span>
        {m.content}
      </p>
      <div className="col-span-2 flex gap-2 sm:col-span-1">
        <Button size="sm" disabled={decide.isPending} onClick={() => decide.mutate({ id: m.id, keep: true })}>
          Remember
        </Button>
        <Button
          size="sm"
          variant="ghost"
          disabled={decide.isPending}
          onClick={() => decide.mutate({ id: m.id, keep: false })}
        >
          No thanks
        </Button>
      </div>
    </div>
  ));
}
