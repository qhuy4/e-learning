-- 037: cho phép đánh dấu "câu trả lời được chấp nhận" trong hỏi đáp khoá học.
-- Người đặt câu hỏi chọn 1 câu trả lời tốt nhất cho câu hỏi của mình.
ALTER TABLE public.course_question_answers
  ADD COLUMN IF NOT EXISTS is_accepted BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS accepted_at TIMESTAMP NULL;

-- Hỗ trợ truy vấn "câu trả lời được chấp nhận của 1 câu hỏi".
CREATE INDEX IF NOT EXISTS idx_course_question_answers_question_accepted
  ON public.course_question_answers (question_id, is_accepted);
