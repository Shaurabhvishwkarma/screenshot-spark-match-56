import { useRef } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { profileQuery } from "@/hooks/use-aura";
import { useAuraCall, useVoiceLevel } from "@/hooks/use-aura-call";
import { AuraMark } from "@/components/aura/aura-mark";
import {
  callIsIdle,
  CallControls,
  CallStatus,
  Captions,
  useVoiceChoice,
  VoicePicker,
} from "@/components/aura/call-parts";

export const Route = createFileRoute("/_authenticated/voice")({
  head: () => ({ meta: [{ title: "Voice call · AURA AI" }] }),
  component: VoiceCall,
});

function VoiceCall() {
  const profile = useQuery(profileQuery);
  const aiName = profile.data?.ai_name ?? "Aura";
  const call = useAuraCall();
  const [voice, setVoice] = useVoiceChoice(profile.data?.ai_persona);
  const orb = useRef<HTMLDivElement>(null);
  useVoiceLevel(call.audioRef, orb, call.status === "connected");

  return (
    <div className="aura-backdrop min-h-full">
      <div className="mx-auto flex max-w-2xl flex-col gap-6 px-4 py-8 md:py-12">
        <div className="text-center">
          <h1 className="font-display text-3xl font-semibold tracking-tight">Voice call</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Talk with {aiName} out loud, in Hindi, Hinglish or English.
          </p>
        </div>

        <div ref={orb} className="flex justify-center py-6">
          <div
            className="rounded-full p-6 shadow-glow"
            style={{ transform: "scale(calc(1 + var(--level, 0) * 0.18))" }}
          >
            <AuraMark className="size-32 md:size-40" />
          </div>
        </div>

        {/* Stays mounted for the whole call: this is where the assistant's voice plays. */}
        <audio ref={call.audioRef} className="sr-only" />

        <CallStatus call={call} aiName={aiName} />
        {callIsIdle(call) && <VoicePicker value={voice} onChange={setVoice} />}
        <CallControls call={call} voice={voice} startLabel="Start call" />
        <Captions captions={call.captions} aiName={aiName} />

        <p className="text-center text-xs text-muted-foreground">
          To cut in, just start talking or press Interrupt. Calls use live AI voice, counted per second, and end
          after two minutes of silence or one hour.
        </p>
      </div>
    </div>
  );
}
