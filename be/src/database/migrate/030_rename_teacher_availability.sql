-- 030: rename teacher_availability_* -> instructor_availability_*.
-- 009_rename_mentor_to_instructor.sql làm việc này nhưng abort khi DB đã có sẵn
-- cả mentor_* lẫn instructor_applications (DB dev từng chạy init-db legacy), nên
-- phần availability bị bỏ sót. File này chỉ xử lý phần availability và chạy idempotent.

DO $$
BEGIN
  IF to_regclass('public.teacher_availability_recurring') IS NOT NULL
     AND to_regclass('public.instructor_availability_recurring') IS NULL THEN
    ALTER TABLE public.teacher_availability_recurring
      RENAME TO instructor_availability_recurring;
  END IF;

  IF to_regclass('public.teacher_availability_exceptions') IS NOT NULL
     AND to_regclass('public.instructor_availability_exceptions') IS NULL THEN
    ALTER TABLE public.teacher_availability_exceptions
      RENAME TO instructor_availability_exceptions;
  END IF;
END $$;

-- Đồng bộ tên sequence / index / constraint cho khớp tên bảng mới (mỹ thuật,
-- nhưng giúp các lần chạy 009 sau này không vấp tên cũ).
DO $$
DECLARE
  r RECORD;
BEGIN
  FOR r IN
    SELECT c.relkind AS kind,
           c.relname AS old_name,
           replace(c.relname, 'teacher_availability', 'instructor_availability') AS new_name
    FROM pg_class c
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE n.nspname = 'public'
      AND c.relname LIKE '%teacher_availability%'
      AND c.relkind IN ('S', 'i')
  LOOP
    IF r.kind = 'S' THEN
      EXECUTE format('ALTER SEQUENCE public.%I RENAME TO %I', r.old_name, r.new_name);
    ELSE
      EXECUTE format('ALTER INDEX public.%I RENAME TO %I', r.old_name, r.new_name);
    END IF;
  END LOOP;

  FOR r IN
    SELECT con.conname AS old_name,
           replace(con.conname, 'teacher_availability', 'instructor_availability') AS new_name,
           cls.relname AS table_name
    FROM pg_constraint con
    JOIN pg_class cls ON cls.oid = con.conrelid
    JOIN pg_namespace n ON n.oid = cls.relnamespace
    WHERE n.nspname = 'public'
      AND con.conname LIKE '%teacher_availability%'
  LOOP
    EXECUTE format('ALTER TABLE public.%I RENAME CONSTRAINT %I TO %I',
                   r.table_name, r.old_name, r.new_name);
  END LOOP;
END $$;
