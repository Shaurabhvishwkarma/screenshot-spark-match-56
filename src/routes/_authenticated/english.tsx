import { createFileRoute, Link } from "@tanstack/react-router";
import { LEVELS, type Level } from "@/lib/english-practice";
import { Pills } from "@/components/english/parts";
import { ProgressTab } from "@/components/english/progress-tab";
import { SpeakTab } from "@/components/english/speak-tab";
import { VocabularyTab } from "@/components/english/vocabulary-tab";

const TABS = [
  { id: "speak", label: "Speaking" },
  { id: "vocabulary", label: "Vocabulary" },
  { id: "progress", label: "Progress" },
] as const;
type Tab = (typeof TABS)[number]["id"];

const LEVEL_OPTIONS = [
  { id: "beginner", label: "Beginner" },
  { id: "intermediate", label: "Intermediate" },
  { id: "advanced", label: "Advanced" },
] as const;

export const Route = createFileRoute("/_authenticated/english")({
  validateSearch: (search: Record<string, unknown>): { tab: Tab; level: Level } => {
    const tab = search["tab"];
    const level = search["level"];
    return {
      tab: TABS.some((t) => t.id === tab) ? (tab as Tab) : "speak",
      level: LEVELS.some((l) => l === level) ? (level as Level) : "beginner",
    };
  },
  head: () => ({
    meta: [
      { title: "English practice · AURA AI" },
      {
        name: "description",
        content: "Speaking exercises, pronunciation feedback, vocabulary drills and your progress in AURA AI.",
      },
    ],
  }),
  component: EnglishPractice,
});

function EnglishPractice() {
  const { tab, level } = Route.useSearch();
  const navigate = Route.useNavigate();

  return (
    <div className="aura-backdrop min-h-full">
      <div className="mx-auto flex max-w-3xl flex-col gap-6 px-4 py-8 md:py-12">
        <div>
          <h1 className="font-display text-3xl font-semibold tracking-tight">English practice</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Speak, get feedback, learn new words — and watch your progress build up.
          </p>
        </div>

        <nav aria-label="English practice sections" className="grid grid-cols-3 rounded-full border border-border bg-card p-1">
          {TABS.map((t) => (
            <Link
              key={t.id}
              to="/english"
              search={{ tab: t.id, level }}
              aria-current={tab === t.id ? "page" : undefined}
              className={`truncate rounded-full px-3 py-2 text-center text-sm transition-colors ${
                tab === t.id ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground"
              }`}
            >
              {t.label}
            </Link>
          ))}
        </nav>

        {tab !== "progress" && (
          <Pills
            label="Your level"
            options={LEVEL_OPTIONS}
            value={level}
            onChange={(next) => void navigate({ to: ".", search: { tab, level: next }, replace: true })}
          />
        )}

        {/* All three stay mounted so an exercise in progress survives a look at another section. */}
        <div hidden={tab !== "speak"}>
          <SpeakTab level={level} />
        </div>
        <div hidden={tab !== "vocabulary"}>
          <VocabularyTab level={level} />
        </div>
        <div hidden={tab !== "progress"}>
          <ProgressTab />
        </div>
      </div>
    </div>
  );
}
