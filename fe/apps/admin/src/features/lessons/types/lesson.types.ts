export interface Lesson {
  sectionId?: number;
  title: string;
  duration?: number;
  position?: number;
  isPreview?: boolean;
  content?: string;
  videoSource?: File | string;
  thumbnail?: File | string;
}

export interface LessonDetail {
  id: string | number;
  title: string;
  type: string;
  duration: number | null;
  position: number | null;
  isPreview: boolean;
  content: string | null;
  videoSource: string | null;
  thumbnail: string | null;
  courseId: string | number | null;
  status: number;
}
