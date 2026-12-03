import { useEffect, useRef, useState } from "react";
import { Hand, Mic, MicOff, Phone, PhoneOff } from "lucide-react";
import type { useAuraCall, Caption, VoiceChoice } from "@/hooks/use-aura-call";
import { Button } from "@/components/ui/button";

type Call = ReturnType<typeof useAuraCall>;

export function callIsIdle(call: Call) {
  return call.status === "idle" || call.status === "closed";
}

export function callStatusText(call: Call, aiName: string) {
  if (call.status === "connecting") return `Calling ${aiName}…`;
  if (call.status === "stopping") return "Ending the call…";
  if (call.status === "connected") {
    if (call.thinking) return `${aiName} is thinking…`;
    return call.muted ? "You are muted" : `On a call with ${aiName}`;
  }
  return call.hasConnected ? "Call ended" : "Ready when you are";
}

function clock(total: number) {
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, "0")}`;
}

/** Status line, errors and the time this call has used. */
export function CallStatus({ call, aiName }: { call: Call; aiName: string }) {
  return (
    <div className="space-y-2 text-center">
      <p role="status" className="text-sm text-muted-foreground">
        {callStatusText(call, aiName)}
        {call.seconds !== null && <span className="ml-2 tabular-nums">· {clock(call.seconds)} of call time used</span>}
      </p>
      {call.error && (
        <p role="alert" className="text-sm text-destructive">
          {call.error}
        </p>
      )}
      {call.notice && !call.error && <p className="text-sm text-aura-teal">{call.notice}</p>}
      {call.playbackBlocked && (
        <Button size="sm" variant="secondary" onClick={call.resumePlayback}>
          Tap to hear {aiName}
        </Button>
      )}
    </div>
  );
}

export function VoicePicker({
  value,
  onChange,
}: {
  value: VoiceChoice;
  onChange: (voice: VoiceChoice) => void;
}) {
  return (
    <fieldset className="flex items-center justify-center gap-2">
      <legend className="sr-only">Assistant voice</legend>
      {(["female", "male"] as const).map((voice) => (
        <button
          key={voice}
          type="button"
          aria-pressed={value === voice}
          onClick={() => onChange(voice)}
          className={`rounded-full border px-4 py-1.5 text-sm transition-colors ${
            value === voice
              ? "border-primary bg-primary text-primary-foreground"
              : "border-border text-muted-foreground hover:text-foreground"
          }`}
        >
          {voice === "female" ? "Female voice" : "Male voice"}
        </button>
      ))}
    </fieldset>
  );
}

/** Start, mute, interrupt and end. Extra buttons (such as the camera) go in `children`. */
export function CallControls({
  call,
  voice,
  startLabel,
  children,
}: {
  call: Call;
  voice: VoiceChoice;
  startLabel: string;
  children?: React.ReactNode;
}) {
  const idle = callIsIdle(call);
  const live = call.status === "connected";
  if (idle) {
    return (
      <div className="flex flex-wrap items-center justify-center gap-3">
        {children}
        <Button size="lg" className="gap-2 bg-aura text-primary-foreground shadow-glow hover:opacity-90" onClick={() => call.start(voice)}>
          <Phone className="size-4" />
          {call.hasConnected ? "Call again" : startLabel}
        </Button>
      </div>
    );
  }
  return (
    <div className="flex flex-wrap items-center justify-center gap-3">
      <Button variant="secondary" className="gap-2" disabled={!live} aria-pressed={call.muted} onClick={() => call.setMuted(!call.muted)}>
        {call.muted ? <MicOff className="size-4" /> : <Mic className="size-4" />}
        {call.muted ? "Unmute" : "Mute"}
      </Button>
      {children}
      <Button variant="secondary" className="gap-2" disabled={!live} onClick={call.interrupt}>
        <Hand className="size-4" />
        Interrupt
      </Button>
      <Button variant="destructive" className="gap-2" disabled={call.status === "stopping"} onClick={call.stop}>
        <PhoneOff className="size-4" />
        End call
      </Button>
    </div>
  );
}

/** Live captions of both speakers; follows the newest line. */
export function Captions({ captions, aiName }: { captions: Caption[]; aiName: string }) {
  const end = useRef<HTMLDivElement>(null);
  useEffect(() => {
    end.current?.scrollIntoView({ block: "nearest" });
  }, [captions]);

  return (
    <div role="log" aria-label="Live captions" className="h-40 overflow-y-auto rounded-2xl border border-border bg-card/60 p-4 text-sm">
      {captions.length === 0 ? (
        <p className="text-muted-foreground">Captions appear here while you talk.</p>
      ) : (
        <ul className="space-y-2">
          {captions.map((row) => (
            <li key={row.id}>
              <span className={row.role === "assistant" ? "font-medium text-primary" : "font-medium text-aura-teal"}>
                {row.role === "assistant" ? aiName : "You"}:
              </span>{" "}
              {row.text}
            </li>
          ))}
        </ul>
      )}
      <div ref={end} />
    </div>
  );
}

/** Voice choice that starts from the saved personality and can be changed before a call. */
export function useVoiceChoice(persona: string | undefined) {
  const [picked, setPicked] = useState<VoiceChoice | null>(null);
  const voice: VoiceChoice = picked ?? (persona === "male" ? "male" : "female");
  return [voice, setPicked] as const;
}
