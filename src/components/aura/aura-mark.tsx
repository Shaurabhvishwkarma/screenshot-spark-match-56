import { useId } from "react";
import { cn } from "@/lib/utils";

/** AURA's brand mark: concentric glowing rings around a core. */
export function AuraMark({ className }: { className?: string }) {
  const id = useId();
  return (
    <svg viewBox="0 0 64 64" className={cn("size-8", className)} aria-hidden="true">
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="var(--primary)" />
          <stop offset="1" stopColor="var(--aura-teal)" />
        </linearGradient>
      </defs>
      <circle cx="32" cy="32" r="26" fill="none" stroke={`url(#${id})`} strokeWidth="5" />
      <circle cx="32" cy="32" r="15" fill="none" stroke={`url(#${id})`} strokeWidth="3" opacity="0.6" />
      <circle cx="32" cy="32" r="6" fill={`url(#${id})`} />
    </svg>
  );
}
