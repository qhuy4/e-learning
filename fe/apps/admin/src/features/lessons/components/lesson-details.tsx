import { BookOpen, FileText, Paperclip } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@fe/components/ui/card";
import {
  LessonMaterialsPreview,
  LessonMediaPreview,
  type ReadOnlyLessonMaterial,
} from "@fe/components/course-editor/lesson-read-only";
import type { LessonDetail } from "../types/lesson.types";

const lessonTypes: Record<string, string> = {
  video: "Video",
  audio: "Âm thanh",
  text: "Văn bản",
  document: "Tài liệu",
  quiz: "Bài kiểm tra",
  live: "Trực tuyến",
};

interface LessonDetailsProps {
  lesson: LessonDetail;
  materials?: ReadOnlyLessonMaterial[];
  loadingMaterials: boolean;
  materialError: boolean;
}

export function LessonDetails({ lesson, materials, loadingMaterials, materialError }: LessonDetailsProps) {
  const duration = lesson.duration && lesson.duration > 0
    ? Math.floor(lesson.duration / 60) + ":" + String(Math.floor(lesson.duration % 60)).padStart(2, "0")
    : "—";
  const details = [
    ["Loại bài học", lessonTypes[lesson.type] ?? "Bài học"],
    ["Thời lượng", duration],
    ["Thứ tự", lesson.position ?? "—"],
    ["Hiển thị", lesson.status === 1 ? "Đang hiển thị" : "Đang ẩn"],
    ["Xem thử", lesson.isPreview ? "Được phép" : "Tắt"],
  ];

  return (
    <div className="grid min-w-0 items-start gap-5 xl:grid-cols-[minmax(0,1fr)_19rem]">
      <div className="min-w-0 space-y-5">
        {(lesson.type === "video" || lesson.type === "audio") && (
          <Card className="overflow-hidden rounded-xl">
            <CardHeader className="border-b">
              <CardTitle className="flex items-center gap-2 text-base">
                <BookOpen className="size-4 text-muted-foreground" aria-hidden />
                {lesson.type === "video" ? "Video bài học" : "Âm thanh bài học"}
              </CardTitle>
            </CardHeader>
            <CardContent className="pt-4">
              <LessonMediaPreview title={lesson.title} type={lesson.type} source={lesson.videoSource} poster={lesson.thumbnail} />
            </CardContent>
          </Card>
        )}

        <Card className="rounded-xl">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <FileText className="size-4 text-muted-foreground" aria-hidden /> Mô tả bài học
            </CardTitle>
          </CardHeader>
          <CardContent>
            {lesson.content ? (
              <p className="whitespace-pre-wrap break-words text-sm leading-relaxed">{lesson.content}</p>
            ) : <p className="text-sm text-muted-foreground">Chưa có mô tả.</p>}
          </CardContent>
        </Card>
      </div>

      <aside className="min-w-0 space-y-5" aria-label="Thông tin và tài liệu">
        <Card className="rounded-xl">
          <CardHeader>
            <CardTitle className="text-base">Thông tin bài học</CardTitle>
          </CardHeader>
          <CardContent>
            <dl className="divide-y text-sm">
              {details.map(([name, value]) => (
                <div key={name} className="flex items-center justify-between gap-3 py-2.5 first:pt-0 last:pb-0">
                  <dt className="text-muted-foreground">{name}</dt>
                  <dd className="text-right font-medium tabular-nums">{value}</dd>
                </div>
              ))}
            </dl>
            {lesson.thumbnail && (
              <img
                src={lesson.thumbnail}
                alt="Hình xem trước của bài học"
                className="mt-4 aspect-video w-full rounded-md border object-cover"
              />
            )}
          </CardContent>
        </Card>

        <Card className="rounded-xl">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Paperclip className="size-4 text-muted-foreground" aria-hidden /> Tài liệu đính kèm
            </CardTitle>
          </CardHeader>
          <CardContent>
            <LessonMaterialsPreview materials={materials} loading={loadingMaterials} failed={materialError} />
          </CardContent>
        </Card>
      </aside>
    </div>
  );
}
