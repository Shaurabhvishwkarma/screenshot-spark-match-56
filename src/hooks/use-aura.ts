import { queryOptions } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import type { Tables } from "@/integrations/supabase/types";

export type Profile = Tables<"profiles">;
export type Thread = Pick<Tables<"chat_threads">, "id" | "title" | "updated_at">;
export type Memory = Tables<"memories">;

async function currentUserId() {
  const { data } = await supabase.auth.getSession();
  const id = data.session?.user.id;
  if (!id) throw new Error("Not signed in");
  return id;
}

export const profileQuery = queryOptions({
  queryKey: ["profile"],
  queryFn: async (): Promise<Profile> => {
    const id = await currentUserId();
    const { data, error } = await supabase.from("profiles").select("*").eq("id", id).maybeSingle();
    if (error) throw error;
    if (data) return data;
    // Accounts created before the profile trigger get a profile on first load.
    const created = await supabase.from("profiles").insert({ id }).select("*").single();
    if (created.error) throw created.error;
    return created.data;
  },
});

export const threadsQuery = queryOptions({
  queryKey: ["threads"],
  queryFn: async (): Promise<Thread[]> => {
    const { data, error } = await supabase
      .from("chat_threads")
      .select("id, title, updated_at")
      .order("updated_at", { ascending: false })
      .limit(200);
    if (error) throw error;
    return data;
  },
});

export const memoriesQuery = queryOptions({
  queryKey: ["memories"],
  queryFn: async (): Promise<Memory[]> => {
    const { data, error } = await supabase
      .from("memories")
      .select("*")
      .order("created_at", { ascending: false });
    if (error) throw error;
    return data;
  },
});

export const threadMessagesQuery = (threadId: string) =>
  queryOptions({
    queryKey: ["thread-messages", threadId],
    staleTime: Infinity,
    gcTime: 0,
    queryFn: async () => {
      const [thread, messages] = await Promise.all([
        supabase.from("chat_threads").select("id").eq("id", threadId).maybeSingle(),
        supabase
          .from("chat_messages")
          .select("id, role, content")
          .eq("thread_id", threadId)
          .order("created_at", { ascending: true }),
      ]);
      if (thread.error) throw thread.error;
      if (messages.error) throw messages.error;
      return { exists: thread.data !== null, messages: messages.data };
    },
  });

export async function createThread(): Promise<string> {
  const { data, error } = await supabase.from("chat_threads").insert({}).select("id").single();
  if (error) throw error;
  return data.id;
}

// First message typed on the "new chat" screen, handed to the chat page it opens.
const firstMessages = new Map<string, string>();
export function setFirstMessage(threadId: string, text: string) {
  firstMessages.set(threadId, text);
}
export function takeFirstMessage(threadId: string): string | undefined {
  const text = firstMessages.get(threadId);
  firstMessages.delete(threadId);
  return text;
}
