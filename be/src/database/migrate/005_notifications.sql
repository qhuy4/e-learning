-- 005 — Bảng notifications (polymorphic target: chỉ tới users)
--
-- Thiết kế:
--   * Mỗi dòng = 1 thông báo hướng tới 1 user cụ thể (notifiable_id = users.id).
--   * Broadcast tới nhiều admin = INSERT N dòng (1 per admin).
--   * type là khoá template: course.approved, payment.succeeded, booking.created, ...
--   * data (json) chứa payload để FE điều hướng + render động.
--   * entity_type / entity_id trỏ tới entity nguồn (course, order, review, ...)
--     → cho phép click notification nhảy tới đúng trang chi tiết.
--   * is_read / read_at phục vụ unread badge realtime.

CREATE TABLE IF NOT EXISTS notifications (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  type            VARCHAR(255) NOT NULL,
  title           VARCHAR(255),
  body            TEXT,
  data            JSON,
  notifiable_type VARCHAR(255) NOT NULL DEFAULT 'user',
  notifiable_id   BIGINT       NOT NULL,
  is_read         BOOLEAN      NOT NULL DEFAULT FALSE,
  read_at         TIMESTAMP,
  action_url      TEXT,
  entity_type     VARCHAR(255),
  entity_id       BIGINT,
  created_at      TIMESTAMP    NOT NULL DEFAULT NOW(),
  updated_at      TIMESTAMP    NOT NULL DEFAULT NOW(),
  CONSTRAINT fk_notifications_user
    FOREIGN KEY (notifiable_id) REFERENCES users(id) ON DELETE CASCADE
);

-- Index cho query "list thông báo của tôi, unread trước, mới nhất"
CREATE INDEX IF NOT EXISTS idx_notifications_user_created
  ON notifications (notifiable_id, created_at DESC);

-- Index cho unread count realtime
CREATE INDEX IF NOT EXISTS idx_notifications_user_unread
  ON notifications (notifiable_id, is_read);

-- Index lọc theo type (dùng cho filter của admin/instructor/student page)
CREATE INDEX IF NOT EXISTS idx_notifications_type
  ON notifications (type);
