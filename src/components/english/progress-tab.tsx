import { useQuery } from "@tanstack/react-query";
import { formatDistanceToNow } from "date-fns";
import { attemptsQuery } from "@/hooks/use-english";
import { KIND_LABELS, summariseProgress, type AttemptKind } from "@/lib/english-practice";
import { Card, ErrorNote } from "./parts";

export function ProgressTab() {
  const attempts = useQuery(attemptsQuery);

  if (attempts.isPending) return <p className="text-sm text-muted-foreground">Loading your progress…</p>;
  if (attempts.isError) return <ErrorNote>Your progress could not be loaded. Reload the page to try again.</ErrorNote>;

  const rows = attempts.data;
  const summary = summariseProgress(rows, new Date());
  const busiest = Math.max(1, ...summary.lastSevenDays.map((d) => d.count));
  const stats = [
    { label: "Day streak", value: String(summary.streakDays), note: summary.streakDays === 1 ? "day in a row" : "days in a row" },
    {
      label: "Speaking average",
      value: summary.speakingAverage === null ? "–" : String(summary.speakingAverage),
      note: `${summary.speakingCount} recording${summary.speakingCount === 1 ? "" : "s"}`,
    },
    {
      label: "Words learned",
      value: String(summary.wordsLearned),
      note:
        summary.vocabularyAccuracy === null
          ? "no answers yet"
          : `${summary.vocabularyAccuracy}% of ${summary.vocabularyAnswered} answers right`,
    },
    { label: "Total practice", value: String(summary.total), note: "attempts saved to your account" },
  ];

  return (
    <div className="space-y-5">
      <dl className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {stats.map((stat) => (
          <div key={stat.label} className="rounded-2xl border border-border bg-card p-4">
            <dt className="text-xs font-medium uppercase tracking-widest text-muted-foreground">{stat.label}</dt>
            <dd className="mt-2 font-display text-3xl font-semibold tabular-nums">{stat.value}</dd>
            <dd className="mt-1 text-xs text-muted-foreground">{stat.note}</dd>
          </div>
        ))}
      </dl>

      <Card>
        <h2 className="font-display font-semibold">Last 7 days</h2>
        <ol className="mt-5 grid h-36 grid-cols-7 items-end gap-2">
          {summary.lastSevenDays.map((day) => (
            <li key={day.day} className="flex h-full min-w-0 flex-col items-center justify-end gap-1.5">
              <span className="text-xs tabular-nums text-muted-foreground">{day.count}</span>
              <div
                className={`w-full max-w-10 rounded-md ${day.count > 0 ? "bg-aura" : "bg-muted"}`}
                style={{ height: `${Math.max(4, (day.count / busiest) * 100)}%` }}
                aria-hidden
              />
              <span className="text-xs text-muted-foreground">{day.label}</span>
            </li>
          ))}
        </ol>
      </Card>

      <Card>
        <h2 className="font-display font-semibold">Recent practice</h2>
        {rows.length === 0 ? (
          <p className="mt-3 text-sm text-muted-foreground">
            Nothing yet. Record a sentence or finish a vocabulary drill and it will show up here.
          </p>
        ) : (
          <ul className="mt-3 divide-y divide-border">
            {rows.slice(0, 12).map((row) => (
              <li key={row.id} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-4 py-3">
                <div className="min-w-0">
                  <p className="truncate text-sm">{row.prompt}</p>
                  <p className="mt-0.5 text-xs text-muted-foreground">
                    {KIND_LABELS[row.kind as AttemptKind] ?? row.kind} · {row.level} ·{" "}
                    {formatDistanceToNow(new Date(row.created_at), { addSuffix: true })}
                  </p>
                </div>
                <span className="shrink-0 text-sm font-medium tabular-nums">
                  {row.kind === "vocabulary" ? (row.score === 100 ? "Correct" : "Missed") : `${row.score}/100`}
                </span>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}
