import { createFileRoute, Link, Outlet, redirect, useNavigate } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { Languages, LayoutDashboard, LogOut, MessageCircle, Phone, SlidersHorizontal, Video } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { AuraMark } from "@/components/aura/aura-mark";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/_authenticated")({
  ssr: false,
  beforeLoad: async () => {
    const { data } = await supabase.auth.getUser();
    if (!data.user) throw redirect({ to: "/auth" });
    return { user: data.user };
  },
  component: AppShell,
});

const NAV = [
  { to: "/dashboard", label: "Home", icon: LayoutDashboard },
  { to: "/chat", label: "Chat", icon: MessageCircle },
  { to: "/voice", label: "Voice", icon: Phone },
  { to: "/video", label: "Video", icon: Video },
  { to: "/english", label: "English", icon: Languages },
  { to: "/settings", label: "Personalize", icon: SlidersHorizontal },
] as const;

function AppShell() {
  const queryClient = useQueryClient();
  const navigate = useNavigate();

  async function handleSignOut() {
    await queryClient.cancelQueries();
    queryClient.clear();
    await supabase.auth.signOut();
    navigate({ to: "/auth", replace: true });
  }

  return (
    <div className="flex h-dvh flex-col bg-background md:flex-row">
      <aside className="hidden w-56 shrink-0 flex-col border-r border-border bg-sidebar p-4 md:flex">
        <Link to="/dashboard" className="flex items-center gap-2 px-2 py-1">
          <AuraMark className="size-7" />
          <span className="font-display text-lg font-semibold tracking-tight">AURA AI</span>
        </Link>
        <nav className="mt-8 flex flex-1 flex-col gap-1">
          {NAV.map(({ to, label, icon: Icon }) => (
            <Link
              key={to}
              to={to}
              className="flex items-center gap-3 rounded-lg px-3 py-2 text-sm text-muted-foreground transition-colors hover:bg-sidebar-accent hover:text-foreground"
              activeProps={{ className: "bg-sidebar-accent text-foreground" }}
            >
              <Icon className="size-4" />
              {label}
            </Link>
          ))}
        </nav>
        <Button variant="ghost" className="justify-start gap-3 text-muted-foreground" onClick={handleSignOut}>
          <LogOut className="size-4" />
          Sign out
        </Button>
      </aside>

      <header className="flex shrink-0 items-center justify-between border-b border-border px-4 py-3 md:hidden">
        <Link to="/dashboard" className="flex items-center gap-2">
          <AuraMark className="size-6" />
          <span className="font-display font-semibold">AURA AI</span>
        </Link>
        <Button variant="ghost" size="sm" className="text-muted-foreground" onClick={handleSignOut}>
          <LogOut className="size-4" />
          Sign out
        </Button>
      </header>

      <main className="min-h-0 min-w-0 flex-1 overflow-y-auto">
        <Outlet />
      </main>

      <nav className="grid shrink-0 grid-cols-6 border-t border-border bg-sidebar md:hidden">
        {NAV.map(({ to, label, icon: Icon }) => (
          <Link
            key={to}
            to={to}
            className="flex min-w-0 flex-col items-center gap-1 px-1 py-2.5 text-[11px] text-muted-foreground"
            activeProps={{ className: "text-primary" }}
          >
            <Icon className="size-5" />
            <span className="w-full truncate text-center">{label}</span>
          </Link>
        ))}
      </nav>
    </div>
  );
}
