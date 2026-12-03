// Pure helpers shared by the chat server route and its tests.

export type AuraProfile = {
  display_name: string;
  ai_name: string;
  ai_persona: string;
  ai_mode: string;
  speaking_style: string;
  language: string;
  memory_enabled: boolean;
};

export const REMEMBER_OPEN = "<remember>";
const REMEMBER_CLOSE = "</remember>";

const MODES: Record<string, string> = {
  friendly: "Warm, encouraging and easy-going, like a close friend.",
  funny: "Playful and witty, with light humour, while still being genuinely helpful.",
  professional: "Clear, precise and polite, like a trusted professional advisor.",
};

const LANGUAGES: Record<string, string> = {
  auto: "Reply in the language the user writes in: Hindi in Devanagari script, Hinglish (Hindi in Roman letters mixed with English) or English. Mirror their mix naturally.",
  english: "Always reply in English.",
  hindi: "Always reply in Hindi, written in Devanagari script.",
  hinglish: "Always reply in Hinglish: Hindi written in Roman letters, mixed naturally with English.",
};

export function buildInstructions(profile: AuraProfile, memories: string[]): string {
  const name = profile.ai_name.trim() || "Aura";
  const lines = [
    `You are ${name}, a personal AI assistant inside the AURA AI app.`,
    `You present with a ${profile.ai_persona === "male" ? "masculine" : "feminine"} conversational personality.`,
    `Tone: ${MODES[profile.ai_mode] ?? MODES["friendly"]}`,
    LANGUAGES[profile.language] ?? LANGUAGES["auto"],
    "Format replies with Markdown when it helps. Keep answers focused.",
  ];
  if (profile.display_name.trim()) lines.push(`The user's name is ${profile.display_name.trim()}.`);
  if (profile.speaking_style.trim()) {
    lines.push(`Speaking style the user asked for: ${profile.speaking_style.trim()}`);
  }
  if (profile.memory_enabled) {
    if (memories.length > 0) {
      lines.push(
        "Things the user approved you to remember about them:\n" +
          memories.map((m) => `- ${m}`).join("\n"),
      );
    }
    lines.push(
      `Memory: always write your full normal reply first. Then, only when the user shares a lasting personal fact or preference worth remembering in future chats (name, goals, job, likes), and it is not already in the list above, add one extra final line after your reply exactly like ${REMEMBER_OPEN}short fact in third person${REMEMBER_CLOSE}. At most one per reply. The tag never replaces the reply itself. Never mention this tag, and never add it for passing details or sensitive data such as passwords.`,
    );
  } else {
    lines.push("Memory is turned off: you do not remember anything between chats.");
  }
  return lines.join("\n\n");
}

/** Text safe to show while streaming: hides the memory tag and any partial start of it. */
export function visibleText(full: string): string {
  const at = full.indexOf(REMEMBER_OPEN);
  if (at !== -1) return full.slice(0, at).trimEnd();
  for (let n = Math.min(REMEMBER_OPEN.length - 1, full.length); n > 0; n--) {
    if (full.endsWith(REMEMBER_OPEN.slice(0, n))) return full.slice(0, full.length - n);
  }
  return full;
}

/** Splits a finished reply into its visible text and the memory it suggests, if any. */
export function extractMemory(full: string): { text: string; memory: string | null } {
  const at = full.indexOf(REMEMBER_OPEN);
  if (at === -1) return { text: full.trim(), memory: null };
  const rest = full.slice(at + REMEMBER_OPEN.length);
  const end = rest.indexOf(REMEMBER_CLOSE);
  const memory = (end === -1 ? rest : rest.slice(0, end)).trim().slice(0, 300);
  return { text: full.slice(0, at).trim(), memory: memory || null };
}

export function titleFromMessage(text: string): string {
  const clean = text.replace(/\s+/g, " ").trim();
  return clean.length > 60 ? `${clean.slice(0, 57)}…` : clean || "New chat";
}

// ---- Live voice and video calls ----

/** Live voice ids with a documented feminine / masculine presentation. */
export function voiceFor(persona: string): "gleam" | "meridian" {
  return persona === "male" ? "meridian" : "gleam";
}

function persona(profile: AuraProfile, memories: string[]): string[] {
  const name = profile.ai_name.trim() || "Aura";
  const lines = [
    `You are ${name}, a personal AI assistant talking with the user on a live call in the AURA AI app.`,
    `You present with a ${profile.ai_persona === "male" ? "masculine" : "feminine"} conversational personality.`,
    `Tone: ${MODES[profile.ai_mode] ?? MODES["friendly"] ?? ""}`,
    LANGUAGES[profile.language] ?? LANGUAGES["auto"] ?? "",
  ];
  if (profile.display_name.trim()) lines.push(`The user's name is ${profile.display_name.trim()}.`);
  if (profile.speaking_style.trim()) {
    lines.push(`Speaking style the user asked for: ${profile.speaking_style.trim()}`);
  }
  if (profile.memory_enabled && memories.length > 0) {
    lines.push(
      "Things the user approved you to remember about them:\n" + memories.map((m) => `- ${m}`).join("\n"),
    );
  }
  return lines;
}

export function buildVoiceInstructions(profile: AuraProfile, memories: string[]): string {
  return [
    ...persona(profile, memories),
    "Speak naturally in short spoken replies of one to three sentences. Never read out symbols, lists or formatting. Ask a focused question when details are unclear.",
    "Backchannel policy: Use moderate listening sounds without taking over.",
    "Interruption policy: Stop your answer and listen when the user interrupts.",
    [
      "Delegation policy:",
      "Backend tools: A careful-thinking helper that works out detailed answers, explanations, step-by-step solutions, translations and plans.",
      "Delegate to the backend when: The user asks something that needs careful reasoning, exact facts, calculations, a longer explanation, or a correction changes a question already being worked on.",
      "Do not delegate to the backend when: Greeting, small talk, clarifying a question, or repeating a still-current answer. Wait for the backend result before presenting its answer.",
    ].join("\n"),
  ].join("\n\n");
}

export function buildVoiceOpening(profile: AuraProfile): string {
  const name = profile.display_name.trim();
  return [
    "Start the conversation now in your configured role and language.",
    name ? `Greet ${name} by name in one short sentence,` : "Greet the user in one short sentence,",
    "ask what they would like to talk about, then listen.",
    profile.language === "auto" ? "Open in friendly Hinglish; switch to the user's language as soon as they speak." : "",
  ]
    .filter(Boolean)
    .join(" ");
}

export function buildVoiceBackendInstructions(profile: AuraProfile): string {
  return [
    "You work out answers for a spoken personal assistant; your text is read aloud to the user.",
    "Transcripts may be incomplete or corrected. Answer the latest question and use the latest correction.",
    LANGUAGES[profile.language] ?? LANGUAGES["auto"] ?? "",
    "Return the verified answer and one useful next step in at most 120 words of plain speech: no Markdown, lists, symbols or code. Ask for missing details instead of guessing.",
  ].join("\n");
}
