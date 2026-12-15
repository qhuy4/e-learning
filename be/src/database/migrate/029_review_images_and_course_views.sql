-- 029: hai bảng đang được ORM entity dùng nhưng chưa từng có DDL trong repo
-- (trước đây dev tạo bằng TypeORM synchronize; database.ts hiện để synchronize: false).
--   review_images -> modules/reviews/infrastructure/entity/review-image.orm-entity.ts
--   course_views  -> modules/analytics/infrastructure/entity/course-view.orm-entity.ts

CREATE TABLE IF NOT EXISTS review_images (
  id BIGSERIAL PRIMARY KEY,
  review_id BIGINT NOT NULL REFERENCES reviews(id) ON DELETE CASCADE,
  image_url TEXT NOT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_review_images_review_id
  ON review_images (review_id);

CREATE TABLE IF NOT EXISTS course_views (
  id BIGSERIAL PRIMARY KEY,
  course_id BIGINT NOT NULL,
  user_id BIGINT,
  ip_address VARCHAR(45),
  user_agent TEXT,
  viewed_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_course_views_course_id
  ON course_views (course_id);

CREATE INDEX IF NOT EXISTS idx_course_views_viewed_at
  ON course_views (viewed_at);

CREATE INDEX IF NOT EXISTS idx_course_views_course_viewed
  ON course_views (course_id, viewed_at);
