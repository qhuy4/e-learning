BEGIN;

ALTER TABLE public.courses ADD COLUMN IF NOT EXISTS submitted_at timestamp;

-- Existing pending courses have no submission timestamp. Use their last update as a fallback.
UPDATE public.courses
SET submitted_at = COALESCE(updated_at, created_at)
WHERE status = 2 AND submitted_at IS NULL AND deleted_at IS NULL;

COMMIT;
