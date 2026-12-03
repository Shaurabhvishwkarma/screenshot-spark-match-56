import { useCallback, useEffect, useRef, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { Video, VideoOff } from "lucide-react";
import { profileQuery } from "@/hooks/use-aura";
import { useAuraCall, useVoiceLevel } from "@/hooks/use-aura-call";
import { AuraAvatar } from "@/components/aura/aura-avatar";
import {
  callIsIdle,
  CallControls,
  CallStatus,
  Captions,
  useVoiceChoice,
  VoicePicker,
} from "@/components/aura/call-parts";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/_authenticated/video")({
  head: () => ({ meta: [{ title: "Video call · AURA AI" }] }),
  component: VideoCall,
});

/** The user's own camera preview. It never leaves this device. */
function useCamera() {
  const videoRef = useRef<HTMLVideoElement>(null);
  const stream = useRef<MediaStream | null>(null);
  const [on, setOn] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const turnOff = useCallback(() => {
    stream.current?.getTracks().forEach((track) => track.stop());
    stream.current = null;
    if (videoRef.current) videoRef.current.srcObject = null;
    setOn(false);
  }, []);

  const toggle = useCallback(async () => {
    if (stream.current) return turnOff();
    setError(null);
    try {
      const media = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "user" } });
      stream.current = media;
      setOn(true);
    } catch {
      setError("Camera access was not allowed. You can still talk without it.");
    }
  }, [turnOff]);

  // The <video> only exists while the camera is on, so attach after it renders.
  useEffect(() => {
    if (on && videoRef.current && stream.current) videoRef.current.srcObject = stream.current;
  }, [on]);
  useEffect(() => turnOff, [turnOff]);

  return { videoRef, on, error, toggle };
}

function VideoCall() {
  const profile = useQuery(profileQuery);
  const aiName = profile.data?.ai_name ?? "Aura";
  const call = useAuraCall();
  const camera = useCamera();
  const [voice, setVoice] = useVoiceChoice(profile.data?.ai_persona);
  const stage = useRef<HTMLDivElement>(null);
  useVoiceLevel(call.audioRef, stage, call.status === "connected");

  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-5 px-4 py-6 md:py-10">
      <div className="text-center">
        <h1 className="font-display text-3xl font-semibold tracking-tight">Video call</h1>
        <p className="mt-1 text-sm text-muted-foreground">Face to face with {aiName}.</p>
      </div>

      <div
        ref={stage}
        className="aura-backdrop relative flex aspect-[4/5] items-center justify-center overflow-hidden rounded-3xl border border-border bg-card sm:aspect-video"
      >
        <AuraAvatar persona={voice} className="size-48 sm:size-64" />
        <p className="absolute left-4 top-4 rounded-full bg-background/70 px-3 py-1 text-xs font-medium">{aiName}</p>
        <div className="absolute bottom-4 right-4 flex aspect-[3/4] w-24 items-center justify-center overflow-hidden rounded-xl border border-border bg-background sm:w-32">
          {camera.on ? (
            <video
              ref={camera.videoRef}
              autoPlay
              playsInline
              muted
              aria-label="Your camera"
              className="size-full -scale-x-100 object-cover"
            />
          ) : (
            <span className="px-2 text-center text-xs text-muted-foreground">Camera off</span>
          )}
        </div>
      </div>

      {/* Stays mounted for the whole call: this is where the assistant's voice plays. */}
      <audio ref={call.audioRef} className="sr-only" />

      <CallStatus call={call} aiName={aiName} />
      {camera.error && (
        <p role="alert" className="text-center text-sm text-destructive">
          {camera.error}
        </p>
      )}
      {callIsIdle(call) && <VoicePicker value={voice} onChange={setVoice} />}
      <CallControls call={call} voice={voice} startLabel="Start video call">
        <Button variant="secondary" className="gap-2" aria-pressed={camera.on} onClick={() => void camera.toggle()}>
          {camera.on ? <Video className="size-4" /> : <VideoOff className="size-4" />}
          {camera.on ? "Turn camera off" : "Turn camera on"}
        </Button>
      </CallControls>
      <Captions captions={call.captions} aiName={aiName} />

      <p className="text-center text-xs text-muted-foreground">
        Your camera is optional and stays on this device: {aiName} hears you but cannot see you yet. To cut in,
        just start talking or press Interrupt.
      </p>
    </div>
  );
}
