import { useEffect, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { BrainCircuit, Languages, MessageCircle, SlidersHorizontal } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { AuraMark } from "@/components/aura/aura-mark";
import { Button } from "@/components/ui/button";

const DESCRIPTION =
  "AURA AI is your personal AI assistant that chats in Hindi, Hinglish and English, remembers only what you approve, and takes on the name and personality you choose.";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "AURA AI — Your personal AI assistant" },
      { name: "description", content: DESCRIPTION },
      { property: "og:title", content: "AURA AI — Your personal AI assistant" },
      { property: "og:description", content: DESCRIPTION },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Index,
});

const FEATURES = [
  { icon: MessageCircle, title: "Real conversations", text: "Replies appear as they are written, and every chat is saved for later." },
  { icon: Languages, title: "Hindi, Hinglish, English", text: "Write the way you speak. AURA answers in the same language." },
  { icon: SlidersHorizontal, title: "Your assistant, your way", text: "Pick its name, personality and speaking style." },
  { icon: BrainCircuit, title: "Memory you control", text: "AURA asks before remembering anything, and you can erase it any time." },
];

function Index() {
  const [signedIn, setSignedIn] = useState(false);
  useEffect(() => {
    void supabase.auth.getSession().then(({ data }) => setSignedIn(data.session !== null));
  }, []);
  const cta = signedIn ? { to: "/dashboard" as const, label: "Open AURA" } : { to: "/auth" as const, label: "Get started" };

  return (
    <div className="aura-backdrop min-h-dvh bg-background">
      <header className="mx-auto flex max-w-5xl items-center justify-between px-4 py-5 md:px-8">
        <div className="flex items-center gap-2">
          <AuraMark className="size-7" />
          <span className="font-display text-lg font-semibold tracking-tight">AURA AI</span>
        </div>
        <Button asChild variant="secondary" size="sm">
          <Link to={cta.to}>{signedIn ? "Open AURA" : "Sign in"}</Link>
        </Button>
      </header>

      <main className="mx-auto max-w-5xl px-4 pb-20 md:px-8">
        <section className="py-14 text-center md:py-24">
          <AuraMark className="mx-auto size-20" />
          <h1 className="mx-auto mt-8 max-w-3xl font-display text-4xl font-semibold leading-tight tracking-tight md:text-6xl">
            One assistant for <span className="text-aura">everything you do</span>
          </h1>
          <p className="mx-auto mt-5 max-w-xl text-base text-muted-foreground md:text-lg">
            Chat, learn and plan with an AI that speaks your language — Hindi, Hinglish ya English.
          </p>
          <Button asChild size="lg" className="mt-8 bg-aura text-primary-foreground shadow-glow hover:opacity-90">
            <Link to={cta.to}>{cta.label}</Link>
          </Button>
        </section>

        <section className="grid gap-3 sm:grid-cols-2">
          {FEATURES.map((f) => (
            <div key={f.title} className="rounded-2xl border border-border bg-card/70 p-5">
              <f.icon className="size-5 text-primary" />
              <h2 className="mt-4 font-display font-semibold">{f.title}</h2>
              <p className="mt-1 text-sm text-muted-foreground">{f.text}</p>
            </div>
          ))}
        </section>
        <p className="mt-10 text-center text-sm text-muted-foreground">
          Voice and video calls are live. English practice, reminders and study tools are on the way.
        </p>
      </main>
    </div>
  );
}
