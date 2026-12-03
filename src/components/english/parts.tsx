import type { ReactNode } from "react";
import { Volume2 } from "lucide-react";
import { toast } from "sonner";
import { speakEnglish } from "@/hooks/use-english";
import { Button } from "@/components/ui/button";

export function Pills<T extends string>({
  label,
  options,
  value,
  onChange,
  disabled,
}: {
  label: string;
  options: readonly { id: T; label: string }[];
  value: T;
  onChange: (value: T) => void;
  disabled?: boolean;
}) {
  return (
    <fieldset disabled={disabled} className="min-w-0 disabled:opacity-60">
      <legend className="text-xs font-medium uppercase tracking-widest text-muted-foreground">{label}</legend>
      <div className="mt-2 flex flex-wrap gap-2">
        {options.map((option) => (
          <button
            key={option.id}
            type="button"
            aria-pressed={value === option.id}
            onClick={() => onChange(option.id)}
            className={`rounded-full border px-3.5 py-1.5 text-sm transition-colors ${
              value === option.id
                ? "border-primary bg-primary text-primary-foreground"
                : "border-border text-muted-foreground hover:text-foreground"
            }`}
          >
            {option.label}
          </button>
        ))}
      </div>
    </fieldset>
  );
}

export function ListenButton({ text, label = "Listen" }: { text: string; label?: string }) {
  return (
    <Button
      type="button"
      variant="secondary"
      size="sm"
      onClick={() => {
        if (!speakEnglish(text)) toast.error("This browser cannot read text aloud.");
      }}
    >
      <Volume2 className="size-4" />
      {label}
    </Button>
  );
}

export function Card({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <div className={`rounded-2xl border border-border bg-card p-5 md:p-6 ${className}`}>{children}</div>;
}

export function ErrorNote({ children }: { children: ReactNode }) {
  return (
    <p role="alert" className="text-sm text-destructive">
      {children}
    </p>
  );
}

/** A score out of 100 drawn as a ring. */
export function ScoreRing({ score, caption }: { score: number; caption: string }) {
  return (
    <div className="flex shrink-0 flex-col items-center gap-1">
      <div
        className="flex size-20 items-center justify-center rounded-full"
        style={{
          background: `conic-gradient(var(--aura-teal) ${score * 3.6}deg, var(--muted) 0deg)`,
        }}
      >
        <div className="flex size-16 items-center justify-center rounded-full bg-card font-display text-xl font-semibold tabular-nums">
          {score}
        </div>
      </div>
      <span className="text-xs text-muted-foreground">{caption}</span>
    </div>
  );
}
