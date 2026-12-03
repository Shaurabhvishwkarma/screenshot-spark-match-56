import { createFileRoute } from "@tanstack/react-router";
import { createClient } from "@supabase/supabase-js";
import { createUIMessageStream, createUIMessageStreamResponse } from "ai";
import {
  GatewayError,
  PaymentRequiredError,
  RateLimitError,
  streamResponse,
} from "@lovable.dev/ai-gateway";
import { z } from "zod";
import type { Database } from "@/integrations/supabase/types";
import {
  buildInstructions,
  extractMemory,
  titleFromMessage,
  visibleText,
} from "@/lib/aura-prompt";

const bodySchema = z.object({
  id: z.string().uuid(),
  text: z.string().trim().min(1).max(8000),
});

const HISTORY_LIMIT = 40;

function json(status: number, error: string) {
  return Response.json({ error }, { status });
}

export const Route = createFileRoute("/api/chat")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const header = request.headers.get("authorization") ?? "";
        const token = header.startsWith("Bearer ") ? header.slice(7) : "";
        if (!token) return json(401, "Please sign in again.");

        const supabase = createClient<Database>(
          process.env["SUPABASE_URL"]!,
          process.env["SUPABASE_PUBLISHABLE_KEY"]!,
          {
            auth: { persistSession: false, autoRefreshToken: false },
            global: { headers: { Authorization: `Bearer ${token}` } },
          },
        );
        const { data: auth, error: authError } = await supabase.auth.getUser(token);
        if (authError || !auth.user) return json(401, "Please sign in again.");
        const userId = auth.user.id;

        const parsed = bodySchema.safeParse(await request.json().catch(() => null));
        if (!parsed.success) return json(400, "That message could not be sent.");
        const { id: threadId, text } = parsed.data;

        // RLS limits every read and write below to the signed-in user's own rows.
        const { data: thread } = await supabase
          .from("chat_threads")
          .select("id, title")
          .eq("id", threadId)
          .eq("user_id", userId)
          .maybeSingle();
        if (!thread) return json(404, "This chat no longer exists.");

        const [profileRes, memoryRes, historyRes] = await Promise.all([
          supabase.from("profiles").select("*").eq("id", userId).maybeSingle(),
          supabase
            .from("memories")
            .select("content, status")
            .eq("user_id", userId)
            .order("created_at", { ascending: true })
            .limit(200),
          supabase
            .from("chat_messages")
            .select("role, content")
            .eq("thread_id", threadId)
            .order("created_at", { ascending: false })
            .limit(HISTORY_LIMIT),
        ]);
        if (historyRes.error) return json(500, "Could not load this chat.");

        const profile = profileRes.data ?? {
          display_name: "",
          ai_name: "Aura",
          ai_persona: "female",
          ai_mode: "friendly",
          speaking_style: "",
          language: "auto",
          memory_enabled: true,
        };
        const allMemories = memoryRes.data ?? [];
        const approved = allMemories.filter((m) => m.status === "approved").map((m) => m.content);

        const { error: insertError } = await supabase
          .from("chat_messages")
          .insert({ thread_id: threadId, user_id: userId, role: "user", content: text });
        if (insertError) {
          console.error("chat: saving user message failed", insertError.message);
          return json(500, "Could not save your message.");
        }

        const input = [
          ...(historyRes.data ?? [])
            .reverse()
            .map((m) => ({ role: m.role as "user" | "assistant", content: m.content })),
          { role: "user" as const, content: text },
        ];

        const stream = createUIMessageStream({
          execute: async ({ writer }) => {
            const partId = "reply";
            let full = "";
            let shown = 0;
            let completed = false;
            writer.write({ type: "text-start", id: partId });

            const events = await streamResponse(
              {
                model: "openai/gpt-6.1-sol",
                instructions: buildInstructions(profile, approved),
                input,
              },
              { signal: request.signal },
            );
            for await (const event of events) {
              if (event.type === "response.output_text.delta") {
                full += event.delta;
                const visible = visibleText(full);
                if (visible.length > shown) {
                  writer.write({ type: "text-delta", id: partId, delta: visible.slice(shown) });
                  shown = visible.length;
                }
              } else if (event.type === "response.completed") {
                completed = true;
              }
            }
            if (!completed) throw new Error("The reply was cut off.");

            const { text: reply, memory } = extractMemory(full);
            if (!reply) throw new Error("No reply came back. Please send your message again.");
            if (reply.length > shown) {
              writer.write({ type: "text-delta", id: partId, delta: reply.slice(shown) });
            }
            writer.write({ type: "text-end", id: partId });

            const { error: saveError } = await supabase.from("chat_messages").insert({
              thread_id: threadId,
              user_id: userId,
              role: "assistant",
              content: reply,
            });
            if (saveError) {
              console.error("chat: saving reply failed", saveError.message);
              throw new Error("The reply could not be saved.");
            }

            const { error: threadError } = await supabase
              .from("chat_threads")
              .update({
                updated_at: new Date().toISOString(),
                ...(thread.title === "New chat" ? { title: titleFromMessage(text) } : {}),
              })
              .eq("id", threadId);
            if (threadError) console.error("chat: updating thread failed", threadError.message);

            if (memory && profile.memory_enabled) {
              const known = allMemories.some(
                (m) => m.content.trim().toLowerCase() === memory.toLowerCase(),
              );
              if (!known) {
                const { error: memError } = await supabase
                  .from("memories")
                  .insert({ user_id: userId, content: memory, status: "pending" });
                if (memError) console.error("chat: saving memory failed", memError.message);
              }
            }
          },
          onError: (error) => {
            if (error instanceof PaymentRequiredError) {
              return "AURA has run out of AI credits. Add credits to keep chatting.";
            }
            if (error instanceof RateLimitError) {
              return "AURA is getting a lot of messages right now. Try again in a moment.";
            }
            if (error instanceof GatewayError) {
              console.error("chat: gateway error", error.code, error.httpStatus, error.ids);
              return "AURA could not reply just now. Please try again.";
            }
            console.error("chat: failed", error);
            return error instanceof Error ? error.message : "Something went wrong.";
          },
        });

        return createUIMessageStreamResponse({ stream });
      },
    },
  },
});
