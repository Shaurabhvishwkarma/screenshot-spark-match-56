import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import {
  ArrowRight,
  BookOpen,
  CalendarClock,
  GraduationCap,
  Languages,
  MessageCircle,
  Phone,
  SlidersHorizontal,
  Video,
  type LucideIcon,
} from "lucide-react";
import { formatDistanceToNow } from "date-fns";
import { profileQuery, threadsQuery } from "@/hooks/use-aura";
import { Badge } from "@/components/ui/badge";

export const Route = createFileRoute("/_authenticated/dashboard")({
  head: () => ({ meta: [{ title: "Home · AURA AI" }] }),
  component: Dashboard,
});

type Module = {
  title: string;
  text: string;
  icon: LucideIcon;
  to?: "/chat" | "/settings" | "/voice" | "/video" | "/english";
  needs?: string;
};

const MODULES: Module[] = [
  { title: "AI Chat", text: "Talk in Hindi, Hinglish or English, with saved history.", icon: MessageCircle, to: "/chat" },
  { title: "Personalize", text: "Name your assistant, set its style and manage its memory.", icon: SlidersHorizontal, to: "/settings" },
  { title: "Voice call", text: "Speak with your assistant in real time.", icon: Phone, to: "/voice", needs: "Uses live AI voice, counted per second" },
  { title: "Video call", text: "Face-to-face calls with an animated avatar.", icon: Video, to: "/video", needs: "Uses live AI voice; your camera is optional" },
  { title: "English practice", text: "Speaking exercises, pronunciation feedback, vocabulary and progress.", icon: Languages, to: "/english", needs: "Uses AI speech recognition for each recording" },
  { title: "Smart assistant", text: "Reminders, tasks and your daily schedule.", icon: CalendarClock, needs: "Calendar sync needs a calendar account" },
  { title: "Study assistant", text: "Explanations, notes, PDFs and coding help.", icon: GraduationCap, needs: "PDF reading needs file storage" },
  { title: "Extra tools", text: "Translation, image understanding, resumes and career help.", icon: BookOpen },
];

function Dashboard() {
  const profile = useQuery(profileQuery);
  const threads = useQuery(threadsQuery);
  const name = profile.data?.display_name.trim();
  const aiName = profile.data?.ai_name ?? "Aura";
  const recent = (threads.data ?? []).slice(0, 4);

  return (
    <div className="aura-backdrop min-h-full">
      <div className="mx-auto max-w-5xl px-4 py-8 md:px-8 md:py-12">
        <p className="text-sm text-muted-foreground">Namaste{name ? `, ${name}` : ""}</p>
        <h1 className="mt-1 font-display text-3xl font-semibold tracking-tight md:text-4xl">
          What shall we do <span className="text-aura">today?</span>
        </h1>

        <Link
          to="/chat"
          className="mt-8 grid grid-cols-[minmax(0,1fr)_auto] items-center gap-4 rounded-2xl border border-border bg-card p-5 shadow-glow transition-colors hover:border-primary/60 md:p-6"
        >
          <div className="min-w-0">
            <h2 className="font-display text-lg font-semibold">Start a chat with {aiName}</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              Ask anything — kuch bhi poochho, Hindi, Hinglish ya English mein.
            </p>
          </div>
          <span className="flex size-11 shrink-0 items-center justify-center rounded-full bg-aura text-primary-foreground">
            <ArrowRight className="size-5" />
          </span>
        </Link>

        {recent.length > 0 && (
          <section className="mt-10">
            <h2 className="font-display text-sm font-semibold uppercase tracking-widest text-muted-foreground">
              Recent chats
            </h2>
            <ul className="mt-3 grid gap-2 sm:grid-cols-2">
              {recent.map((t) => (
                <li key={t.id}>
                  <Link
                    to="/chat/$threadId"
                    params={{ threadId: t.id }}
                    className="block rounded-xl border border-border bg-card/60 px-4 py-3 transition-colors hover:bg-accent"
                  >
                    <p className="truncate text-sm font-medium">{t.title}</p>
                    <p className="mt-0.5 text-xs text-muted-foreground">
                      {formatDistanceToNow(new Date(t.updated_at), { addSuffix: true })}
                    </p>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        )}

        <section className="mt-10">
          <h2 className="font-display text-sm font-semibold uppercase tracking-widest text-muted-foreground">
            Your AURA
          </h2>
          <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {MODULES.map((m) => {
              const body = (
                <>
                  <div className="flex items-center justify-between gap-2">
                    <m.icon className={m.to ? "size-5 text-primary" : "size-5 text-muted-foreground"} />
                    <Badge variant={m.to ? "default" : "secondary"}>{m.to ? "Ready" : "Coming next"}</Badge>
                  </div>
                  <h3 className="mt-4 font-display font-semibold">{m.title}</h3>
                  <p className="mt-1 text-sm text-muted-foreground">{m.text}</p>
                  {m.needs && <p className="mt-3 text-xs text-aura-teal">{m.needs}</p>}
                </>
              );
              return m.to ? (
                <Link
                  key={m.title}
                  to={m.to}
                  className="rounded-2xl border border-border bg-card p-4 transition-colors hover:border-primary/60"
                >
                  {body}
                </Link>
              ) : (
                <div key={m.title} className="rounded-2xl border border-dashed border-border p-4 opacity-80">
                  {body}
                </div>
              );
            })}
          </div>
        </section>
      </div>
    </div>
  );
}
