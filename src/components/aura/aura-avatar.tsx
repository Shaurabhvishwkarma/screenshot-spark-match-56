import { useId } from "react";
import { cn } from "@/lib/utils";

/**
 * AURA's animated face for video calls. The mouth and glow follow the `--level`
 * CSS variable (0 to 1) set on an ancestor by useVoiceLevel.
 */
export function AuraAvatar({ persona, className }: { persona: "female" | "male"; className?: string }) {
  const id = useId();
  const grow = { transformBox: "fill-box", transformOrigin: "center" } as const;
  return (
    <svg viewBox="0 0 240 240" className={cn("size-64", className)} role="img" aria-label="Animated assistant avatar">
      <defs>
        <linearGradient id={`${id}-ring`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="var(--primary)" />
          <stop offset="1" stopColor="var(--aura-teal)" />
        </linearGradient>
        <radialGradient id={`${id}-face`} cx="0.4" cy="0.35" r="0.8">
          <stop offset="0" stopColor="color-mix(in oklab, var(--primary) 55%, var(--card))" />
          <stop offset="1" stopColor="var(--card)" />
        </radialGradient>
      </defs>
      <circle
        cx="120"
        cy="120"
        r="104"
        fill="none"
        stroke={`url(#${id}-ring)`}
        strokeWidth="3"
        opacity="0.45"
        style={{ ...grow, transform: "scale(calc(1 + var(--level, 0) * 0.08))" }}
      />
      <circle cx="120" cy="120" r="88" fill={`url(#${id}-face)`} stroke={`url(#${id}-ring)`} strokeWidth="4" />
      {persona === "female" ? (
        <path d="M44 112c2-52 40-76 76-76s74 24 76 76c-14-30-38-46-76-46s-62 16-76 46z" fill={`url(#${id}-ring)`} opacity="0.85" />
      ) : (
        <path d="M52 96c6-40 36-58 68-58s62 18 68 58c-18-20-40-28-68-28s-50 8-68 28z" fill={`url(#${id}-ring)`} opacity="0.85" />
      )}
      <g className="aura-blink" style={grow} fill="var(--foreground)">
        <ellipse cx="92" cy="116" rx="9" ry="11" />
        <ellipse cx="148" cy="116" rx="9" ry="11" />
      </g>
      <ellipse
        cx="120"
        cy="160"
        rx="20"
        ry="12"
        fill="var(--foreground)"
        style={{ ...grow, transform: "scaleY(calc(0.22 + var(--level, 0) * 1.5))" }}
      />
    </svg>
  );
}
