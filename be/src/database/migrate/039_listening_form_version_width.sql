-- 039 — Sửa lệch schema cột form_version của student_listening_attempts.
-- Migration 014 khai báo VARCHAR(255) nhưng dùng CREATE TABLE IF NOT EXISTS,
-- nên khi bảng đã tồn tại từ script init cũ (VARCHAR(40)) thì không alter cột.
-- Version form thật dài ~65-75 ký tự:
--   listening-level-v2:<testId>:<wordId1>:<wordId2>
-- => INSERT luôn báo "value too long for type character varying(40)".
ALTER TABLE student_listening_attempts
  ALTER COLUMN form_version TYPE VARCHAR(255);
