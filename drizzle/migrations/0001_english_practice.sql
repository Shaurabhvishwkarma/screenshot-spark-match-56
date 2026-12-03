CREATE TABLE public.practice_attempts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid(),
  kind text NOT NULL,
  level text NOT NULL,
  prompt text NOT NULL,
  answer text NOT NULL DEFAULT '',
  score integer NOT NULL,
  feedback text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT practice_attempts_kind_chk CHECK (kind IN ('read_aloud','speak_answer','vocabulary')),
  CONSTRAINT practice_attempts_level_chk CHECK (level IN ('beginner','intermediate','advanced')),
  CONSTRAINT practice_attempts_score_chk CHECK (score BETWEEN 0 AND 100)
);
CREATE INDEX practice_attempts_user_created_idx ON public.practice_attempts (user_id, created_at DESC);
GRANT SELECT, INSERT, DELETE ON public.practice_attempts TO authenticated;
GRANT ALL ON public.practice_attempts TO service_role;
ALTER TABLE public.practice_attempts ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Own attempts select" ON public.practice_attempts FOR SELECT TO authenticated USING (auth.uid() = user_id);
CREATE POLICY "Own attempts insert" ON public.practice_attempts FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Own attempts delete" ON public.practice_attempts FOR DELETE TO authenticated USING (auth.uid() = user_id);