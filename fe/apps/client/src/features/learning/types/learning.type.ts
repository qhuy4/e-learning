// ─── Lesson Detail (từ GET /lessons/:id) ───────────────────────────────────
export interface LessonDetail {
  id: number;
  sectionId: number;
  title: string;
  slug: string;
  type: 'video' | 'reading' | string;
  videoProvider: string | null;
  videoSource: string | null;
  /** Ảnh xem trước (poster) — hiển thị trước khi bấm phát */
  thumbnail: string | null;
  duration: number | null;
  content: string | null;
  position: number;
  isPreview: boolean;
  status: number;
  /** true = bài đang bị khóa do bài đứng trước chưa hoàn thành (>= 90%) */
  isLocked?: boolean;
}

// ─── Course Learning (từ GET /courses/id/:id — dùng cho sidebar) ───────────
export interface LearningLesson {
  id: number;
  title: string;
  slug: string;
  type: 'video' | 'reading' | string;
  duration: number | null;
  position: number;
  isPreview: boolean;
}

export interface LearningSection {
  id: number;
  title: string;
  slug: string;
  description: string | null;
  position: number;
  lessons: LearningLesson[];
}

export interface LearningCourse {
  status?: number;
  id: number;
  title: string;
  slug: string;
  thumbnail: string | null;
  sections: LearningSection[];
  instructor?: {
    id?: number;
    name?: string | null;
    headline?: string | null;
  } | null;
}

// ─── Lesson Progress ────────────────────────────────────────────────────────
export interface LessonProgress {
  id: number;
  userId: number;
  courseId: number;
  lessonId: number;
  watchSeconds: number;
  progressPercent: number;
  isCompleted: boolean;
  completedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface CourseProgress {
  courseId: number;
  totalProgress: number;
  completedLessons: number;
  totalLessons: number;
  lessons: LessonProgress[];
}

// ─── Lesson Materials (tài liệu đính kèm theo bài học) ─────────────────────
export interface LessonMaterial {
  id: number;
  lessonId: number;
  title: string;
  description: string | null;
  fileName: string;
  fileSize: number | null;
  mimeType: string | null;
  downloadUrl: string | null;
  createdAt: string | null;
}

// ─── Lesson Notes (ghi chú cá nhân gắn với mốc thời gian video) ────────────
export interface LessonNote {
  id: number;
  lessonId: number;
  /** Giây trong video — bấm vào ghi chú sẽ tua về đây */
  noteTimeSeconds: number;
  content: string;
  createdAt: string | null;
  updatedAt: string | null;
}

// ─── Lesson Comments (hỏi đáp bình luận nhiều cấp kiểu FB/YouTube) ─────────
export interface LessonComment {
  id: number;
  lessonId: number;
  /** Bình luận gốc khi null — FE tự dựng cây nhiều cấp theo parentId */
  parentId: number | null;
  content: string;
  createdAt: string | null;
  updatedAt: string | null;
  /** Người viết là giảng viên của khóa → hiện badge "Giảng viên" */
  isInstructor: boolean;
  user?: { id: number; name: string };
}
