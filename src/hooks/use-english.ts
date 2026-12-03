import { useCallback, useEffect, useRef, useState } from "react";
import { queryOptions } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { MAX_RECORDING_SECONDS } from "@/lib/english-practice";

export const attemptsQuery = queryOptions({
  queryKey: ["practice-attempts"],
  queryFn: async () => {
    const { data, error } = await supabase
      .from("practice_attempts")
      .select("id, kind, level, prompt, score, created_at")
      .order("created_at", { ascending: false })
      .limit(1000);
    if (error) throw error;
    return data;
  },
});

/** Reads English text aloud with the browser's own voice. False when the browser has none. */
export function speakEnglish(text: string): boolean {
  if (!("speechSynthesis" in window)) return false;
  window.speechSynthesis.cancel();
  const utterance = new SpeechSynthesisUtterance(text);
  utterance.lang = "en-US";
  utterance.rate = 0.9;
  window.speechSynthesis.speak(utterance);
  return true;
}

/** Records one short clip from the microphone and hands it over when recording stops. */
export function useRecorder() {
  const [recording, setRecording] = useState(false);
  const [seconds, setSeconds] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const recorder = useRef<MediaRecorder | null>(null);
  const stream = useRef<MediaStream | null>(null);
  const timer = useRef<number | null>(null);

  const release = useCallback(() => {
    if (timer.current !== null) window.clearInterval(timer.current);
    timer.current = null;
    stream.current?.getTracks().forEach((track) => track.stop());
    stream.current = null;
    recorder.current = null;
  }, []);

  const stop = useCallback(() => {
    if (recorder.current?.state === "recording") recorder.current.stop();
  }, []);

  const start = useCallback(
    async (onDone: (clip: Blob) => void) => {
      setError(null);
      if (recorder.current) return;
      if (!navigator.mediaDevices || typeof MediaRecorder === "undefined") {
        setError("This browser cannot record audio. Try a recent version of Chrome, Edge or Safari.");
        return;
      }
      try {
        const media = await navigator.mediaDevices.getUserMedia({ audio: true });
        const chunks: Blob[] = [];
        const rec = new MediaRecorder(media);
        stream.current = media;
        recorder.current = rec;
        rec.ondataavailable = (event) => {
          if (event.data.size > 0) chunks.push(event.data);
        };
        rec.onstop = () => {
          const clip = new Blob(chunks, { type: rec.mimeType || "audio/webm" });
          release();
          setRecording(false);
          onDone(clip);
        };
        rec.start();
        setSeconds(0);
        setRecording(true);
        const startedAt = Date.now();
        timer.current = window.setInterval(() => {
          const elapsed = Math.floor((Date.now() - startedAt) / 1000);
          setSeconds(elapsed);
          if (elapsed >= MAX_RECORDING_SECONDS) stop();
        }, 250);
      } catch (cause) {
        release();
        const name = cause instanceof DOMException ? cause.name : "";
        setError(
          name === "NotAllowedError"
            ? "The microphone is blocked. Allow microphone access for this site, then try again."
            : name === "NotFoundError"
              ? "No microphone was found on this device."
              : "The microphone could not be started.",
        );
      }
    },
    [release, stop],
  );

  useEffect(
    () => () => {
      if (recorder.current) recorder.current.onstop = null;
      if (recorder.current?.state === "recording") recorder.current.stop();
      release();
    },
    [release],
  );

  return { recording, seconds, error, start, stop };
}
