-- 006 - Sửa created_at / updated_at của bảng notifications
--
-- Lý do: trên một số môi trường dev, bảng notifications được tạo bởi
-- TypeORM synchronize nên không có DEFAULT cho created_at / updated_at
-- (khác với 005_notifications.sql). Hệ quả: notification có created_at = NULL
-- -> list sai thứ tự, cron reminder không chống được gửi lặp.
--
-- Script này idempotent: chỉ bổ sung default/ràng buộc, không mất dữ liệu.

-- 1. Backfill các dòng thiếu timestamp
UPDATE notifications
SET    created_at = NOW()
WHERE  created_at IS NULL;

UPDATE notifications
SET    updated_at = NOW()
WHERE  updated_at IS NULL;

-- 2. Bổ sung DEFAULT + NOT NULL giống định nghĩa trong 005_notifications.sql
ALTER TABLE notifications
  ALTER COLUMN created_at SET DEFAULT NOW();

ALTER TABLE notifications
  ALTER COLUMN updated_at SET DEFAULT NOW();

ALTER TABLE notifications
  ALTER COLUMN created_at SET NOT NULL;
