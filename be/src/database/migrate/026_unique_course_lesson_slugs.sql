-- Keep the first URL stable; disambiguate later lessons with the same slug in a course.
WITH duplicates AS (
  SELECT l.id, l.slug, row_number() OVER (PARTITION BY s.course_id, l.slug ORDER BY s.position, l.position, l.id) AS occurrence
  FROM lessons l
  JOIN sections s ON s.id = l.section_id
  WHERE l.deleted_at IS NULL AND s.deleted_at IS NULL
)
UPDATE lessons l
SET slug = left(d.slug, 220) || '-lesson-' || l.id::text
FROM duplicates d
WHERE l.id = d.id AND d.occurrence > 1;
