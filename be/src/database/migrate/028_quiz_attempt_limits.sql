-- Existing quizzes previously allowed unlimited attempts, regardless of max_attempts.
-- Keep those settings unchanged until an instructor explicitly enables a limit.
ALTER TABLE public.quizzes
  ADD COLUMN IF NOT EXISTS attempt_limit_enabled BOOLEAN NOT NULL DEFAULT FALSE;

ALTER TABLE public.quiz_attempts
  ADD COLUMN IF NOT EXISTS draft_answers JSONB NOT NULL DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS expires_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS deadline_snapshot_set BOOLEAN NOT NULL DEFAULT FALSE;
CREATE INDEX IF NOT EXISTS idx_quiz_attempts_expiring
  ON public.quiz_attempts (expires_at) WHERE status = 'IN_PROGRESS' AND expires_at IS NOT NULL;
