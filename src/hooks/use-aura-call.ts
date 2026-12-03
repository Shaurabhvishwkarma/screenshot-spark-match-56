import { useCallback, useEffect, useRef, useState, type RefObject } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useLiveVoice, type LiveEvent } from "@/hooks/use-live-voice";

export type Caption = { id: number; role: "user" | "assistant"; text: string };
export type VoiceChoice = "female" | "male";

const MAX_CAPTIONS = 40;

/** One live call with the assistant: captions, thinking state and time used. */
export function useAuraCall() {
  const [captions, setCaptions] = useState<Caption[]>([]);
  const [thinking, setThinking] = useState(false);
  const [seconds, setSeconds] = useState<number | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const voiceChoice = useRef<VoiceChoice>("female");
  const nextId = useRef(1);

  const onEvent = useCallback((event: LiveEvent) => {
    if (event.type === "session.input_transcript.delta" || event.type === "session.output_transcript.delta") {
      const delta = typeof event["delta"] === "string" ? event["delta"] : "";
      if (!delta) return;
      const role: Caption["role"] = event.type === "session.input_transcript.delta" ? "user" : "assistant";
      if (role === "assistant") setThinking(false);
      setCaptions((rows) => {
        const last = rows[rows.length - 1];
        if (last && last.role === role) {
          return [...rows.slice(0, -1), { ...last, text: last.text + delta }];
        }
        return [...rows, { id: nextId.current++, role, text: delta }].slice(-MAX_CAPTIONS);
      });
    } else if (event.type === "session.usage.updated" || event.type === "session.closed") {
      const used = event.usage?.seconds;
      // Snapshots are cumulative; starting a call always counts as at least 15 seconds.
      if (typeof used === "number" && Number.isFinite(used)) setSeconds(Math.max(15, Math.round(used)));
    } else if (event.type === "gateway.session.created") {
      setSeconds(15);
    } else if (event.type === "app.delegation.pending") {
      setThinking(true);
    } else if (event.type === "app.delegation.done") {
      setThinking(false);
    } else if (event.type === "app.greeting.error") {
      setNotice("The greeting did not start. Say hello to begin.");
    }
  }, []);

  const getStartPayload = useCallback(async () => {
    const { data } = await supabase.auth.getSession();
    const token = data.session?.access_token;
    if (!token) throw new Error("Please sign in again to start a call.");
    return { token, voice: voiceChoice.current };
  }, []);

  const call = useLiveVoice({ onEvent, getStartPayload });
  const { start: startCall, status } = call;

  const start = useCallback(
    (voice: VoiceChoice) => {
      voiceChoice.current = voice;
      setCaptions([]);
      setThinking(false);
      setSeconds(null);
      setNotice(null);
      startCall();
    },
    [startCall],
  );

  useEffect(() => {
    if (status === "stopping" || status === "closed") setThinking(false);
  }, [status]);

  return { ...call, start, captions, thinking, seconds, notice };
}

/**
 * Writes how loud the assistant is speaking (0 to 1) into the `--level` CSS variable
 * of `target`, every frame, without re-rendering React.
 */
export function useVoiceLevel(
  audioRef: RefObject<HTMLAudioElement | null>,
  target: RefObject<HTMLElement | null>,
  active: boolean,
) {
  useEffect(() => {
    const el = target.current;
    if (!active || !el) return;
    let context: AudioContext | undefined;
    let analyser: AnalyserNode | undefined;
    let attached: MediaProvider | null = null;
    let frame = 0;
    let level = 0;
    const samples = new Uint8Array(256);

    const tick = () => {
      frame = requestAnimationFrame(tick);
      const stream = audioRef.current?.srcObject ?? null;
      if (stream instanceof MediaStream && stream !== attached) {
        attached = stream;
        void context?.close();
        context = new AudioContext();
        analyser = context.createAnalyser();
        analyser.fftSize = 256;
        context.createMediaStreamSource(stream).connect(analyser);
      }
      let peak = 0;
      if (analyser) {
        analyser.getByteTimeDomainData(samples);
        for (const sample of samples) peak = Math.max(peak, Math.abs(sample - 128) / 128);
      }
      level += (Math.min(1, peak * 2.5) - level) * 0.35;
      el.style.setProperty("--level", level.toFixed(3));
    };
    frame = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(frame);
      void context?.close();
      el.style.setProperty("--level", "0");
    };
  }, [audioRef, target, active]);
}
