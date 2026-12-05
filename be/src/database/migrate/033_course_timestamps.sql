BEGIN;

ALTER TABLE public.courses
  ALTER COLUMN created_at SET DEFAULT CURRENT_TIMESTAMP,
  ALTER COLUMN updated_at SET DEFAULT CURRENT_TIMESTAMP,
  ADD COLUMN IF NOT EXISTS created_at_estimated boolean NOT NULL DEFAULT false;

-- Old rows may have lost their creation date. Use the first recorded course event.
UPDATE public.courses
SET created_at = LEAST(submitted_at, reviewed_at, published_at, updated_at),
    created_at_estimated = true
WHERE created_at IS NULL
  AND COALESCE(submitted_at, reviewed_at, published_at, updated_at) IS NOT NULL;

UPDATE public.courses
SET updated_at = GREATEST(created_at, submitted_at, reviewed_at, published_at)
WHERE updated_at IS NULL
  AND COALESCE(created_at, submitted_at, reviewed_at, published_at) IS NOT NULL;

COMMIT;
