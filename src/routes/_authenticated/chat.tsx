import { useState } from "react";
import { createFileRoute, Link, Outlet, useNavigate, useParams } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { History, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { threadsQuery } from "@/hooks/use-aura";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";

export const Route = createFileRoute("/_authenticated/chat")({
  head: () => ({ meta: [{ title: "Chat · AURA AI" }] }),
  component: ChatLayout,
});

function ThreadList({ onPick }: { onPick?: () => void }) {
  const threads = useQuery(threadsQuery);
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const params = useParams({ strict: false });
  const activeId = params.threadId;

  const remove = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("chat_threads").delete().eq("id", id);
      if (error) throw error;
      return id;
    },
    onSuccess: async (id) => {
      await queryClient.invalidateQueries({ queryKey: ["threads"] });
      if (id === activeId) navigate({ to: "/chat" });
    },
    onError: () => toast.error("Could not delete that chat."),
  });

  return (
    <div className="flex h-full min-h-0 flex-col">
      <Button asChild className="m-3 gap-2">
        <Link to="/chat" onClick={onPick}>
          <Plus className="size-4" />
          New chat
        </Link>
      </Button>
      <ul className="min-h-0 flex-1 space-y-1 overflow-y-auto px-2 pb-3">
        {threads.data?.length === 0 && (
          <li className="px-3 py-6 text-center text-sm text-muted-foreground">
            Your chats will appear here.
          </li>
        )}
        {threads.data?.map((t) => (
          <li
            key={t.id}
            className={`group grid grid-cols-[minmax(0,1fr)_auto] items-center rounded-lg ${
              t.id === activeId ? "bg-accent" : "hover:bg-accent/60"
            }`}
          >
            <Link
              to="/chat/$threadId"
              params={{ threadId: t.id }}
              onClick={onPick}
              className="truncate px-3 py-2 text-sm"
            >
              {t.title}
            </Link>
            <Button
              variant="ghost"
              size="icon-sm"
              aria-label={`Delete chat: ${t.title}`}
              className="mr-1 text-muted-foreground hover:text-destructive"
              onClick={() => remove.mutate(t.id)}
            >
              <Trash2 className="size-4" />
            </Button>
          </li>
        ))}
      </ul>
    </div>
  );
}

function ChatLayout() {
  const [open, setOpen] = useState(false);
  return (
    <div className="flex h-full min-h-0">
      <aside className="hidden w-64 shrink-0 border-r border-border md:block">
        <ThreadList />
      </aside>
      <div className="flex min-h-0 min-w-0 flex-1 flex-col">
        <div className="flex items-center justify-between border-b border-border px-3 py-2 md:hidden">
          <Sheet open={open} onOpenChange={setOpen}>
            <SheetTrigger asChild>
              <Button variant="ghost" size="sm" className="gap-2">
                <History className="size-4" />
                Chat history
              </Button>
            </SheetTrigger>
            <SheetContent side="left" className="w-72 p-0">
              <SheetHeader className="px-4 pt-4">
                <SheetTitle>Chat history</SheetTitle>
              </SheetHeader>
              <ThreadList onPick={() => setOpen(false)} />
            </SheetContent>
          </Sheet>
          <Button asChild variant="ghost" size="sm" className="gap-2">
            <Link to="/chat">
              <Plus className="size-4" />
              New
            </Link>
          </Button>
        </div>
        <div className="min-h-0 flex-1">
          <Outlet />
        </div>
      </div>
    </div>
  );
}
