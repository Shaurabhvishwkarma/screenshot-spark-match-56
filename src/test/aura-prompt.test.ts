import { describe, expect, it } from "vitest";
import {
  buildInstructions,
  buildVoiceInstructions,
  extractMemory,
  visibleText,
  voiceFor,
  type AuraProfile,
} from "@/lib/aura-prompt";

const profile: AuraProfile = {
  display_name: "Shaurabh",
  ai_name: "Mira",
  ai_persona: "female",
  ai_mode: "funny",
  speaking_style: "",
  language: "hinglish",
  memory_enabled: true,
};

describe("user-approved memory", () => {
  it("only gives the assistant the memories it is handed, and none when memory is off", () => {
    const on = buildInstructions(profile, ["Shaurabh is preparing for interviews"]);
    expect(on).toContain("Shaurabh is preparing for interviews");
    const off = buildInstructions({ ...profile, memory_enabled: false }, ["secret fact"]);
    expect(off).not.toContain("secret fact");
    expect(off).not.toContain("<remember>");
  });

  it("uses the custom assistant name and chosen language", () => {
    const text = buildInstructions(profile, []);
    expect(text).toContain("You are Mira");
    expect(text).toContain("Hinglish");
  });

  it("never shows the memory suggestion in the reply", () => {
    expect(visibleText("Nice to meet you!\n<remember>Likes chai</remember>")).toBe("Nice to meet you!");
    expect(visibleText("Hello <rem")).toBe("Hello ");
    expect(visibleText("a < b")).toBe("a < b");
  });

  it("separates the suggested memory from the reply", () => {
    expect(extractMemory("Got it.\n<remember>Likes chai</remember>")).toEqual({
      text: "Got it.",
      memory: "Likes chai",
    });
    expect(extractMemory("Plain reply")).toEqual({ text: "Plain reply", memory: null });
  });
});

describe("voice and video calls", () => {
  it("offers a female and a male voice", () => {
    expect(voiceFor("female")).not.toBe(voiceFor("male"));
  });

  it("uses approved memories on a call only while memory is on", () => {
    expect(buildVoiceInstructions(profile, ["Likes chai"])).toContain("Likes chai");
    expect(buildVoiceInstructions({ ...profile, memory_enabled: false }, ["Likes chai"])).not.toContain(
      "Likes chai",
    );
  });

  it("speaks as the custom assistant in the chosen language", () => {
    const text = buildVoiceInstructions(profile, []);
    expect(text).toContain("You are Mira");
    expect(text).toContain("Hinglish");
  });
});
