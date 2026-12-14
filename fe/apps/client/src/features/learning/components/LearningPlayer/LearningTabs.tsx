import { Tabs, TabsList, TabsTrigger, TabsContent } from '@fe/components/ui/tabs';
import { FileText, Download, Lock } from 'lucide-react';
import { Link } from 'react-router-dom';
import type { LessonDetail } from '../../types/learning.type';
import { useLessonMaterials } from '../../hooks/use-learning';
import { LessonNotes } from '../LessonNotes';
import { LessonComments } from '../LessonComments';
import type { VideoPlayerHandle } from './VideoPlayer';
import type { RefObject } from 'react';

const formatFileSize = (bytes?: number | null) => {
  if (!bytes || bytes <= 0) return '';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
};

const fileExt = (name: string) => {
  const i = name.lastIndexOf('.');
  return i > 0 ? name.slice(i + 1).toUpperCase() : 'FILE';
};

interface LearningTabsProps {
  lesson: LessonDetail;
  previewToken?: string;
  isEnrolled?: boolean;
  courseSlug?: string;
  /** Ref player video — panel Ghi chú dùng để tua về mốc note */
  videoRef?: RefObject<VideoPlayerHandle | null>;
}

export const LearningTabs = ({
  lesson,
  previewToken,
  isEnrolled,
  courseSlug,
  videoRef,
}: LearningTabsProps) => {
  const {
    data: materials,
    isLoading: materialsLoading,
    isError: materialsError,
  } = useLessonMaterials(lesson.id, isEnrolled === true, previewToken);

  if (!isEnrolled) {
    return (
      <div className="p-4 md:p-6 lg:p-8">
        <div className="relative overflow-hidden rounded-2xl border border-slate-200 bg-gradient-to-br from-slate-50 via-white to-piemind-pink/[0.06] px-6 py-10 text-center">
          <span className="mx-auto flex size-14 items-center justify-center rounded-2xl bg-slate-900 text-white shadow-lg shadow-slate-900/15">
            <Lock className="size-6" />
          </span>
          <h2 className="mt-4 text-lg font-extrabold text-slate-900">Nội dung dành cho học viên</h2>
          <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-slate-500">
            Mở khóa khóa học để dùng ghi chú cá nhân, hỏi đáp cùng giảng viên và tải tài liệu đi kèm.
          </p>
          <Link
            to={`/checkout/${courseSlug}`}
            className="mt-5 inline-flex items-center gap-2 rounded-xl bg-piemind-pink px-4 py-2.5 text-sm font-bold text-white shadow-[0_4px_14px_rgba(243,129,129,0.28)] transition hover:bg-piemind-pink/90"
          >
            Mở khóa nội dung
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="p-4 md:p-6 lg:p-8 w-full font-sans">
      <Tabs defaultValue="overview" className="w-full">
        {/* Tab strip kiểu chuyên nghiệp: chữ trái + gạch dưới hồng khi chọn */}
        <TabsList
          variant="line"
          className="w-full justify-start gap-5 sm:gap-8 flex-wrap p-0 group-data-horizontal/tabs:h-auto border-b border-slate-200"
        >
          {/* Bài kiểm tra không có video → ẩn tab Ghi chú */}
          {(
            [
              ['overview', 'Tổng quan'],
              ...(lesson.type === 'quiz' ? [] : [['notes', 'Ghi chú']]),
              ['qa', 'Thảo luận bài học'],
              ['resources', 'Tài liệu'],
            ] as Array<[string, string]>
          ).map(([value, label]) => (
            <TabsTrigger
              key={value}
              value={value}
              className="flex-none rounded-none px-1 pt-2 pb-3.5 text-sm font-bold text-slate-500 hover:text-slate-800 data-active:text-piemind-pink data-active:after:opacity-100 after:bg-piemind-pink group-data-horizontal/tabs:after:bottom-[-2px] group-data-horizontal/tabs:after:h-[3px]"
            >
              {label}
            </TabsTrigger>
          ))}
        </TabsList>

        {/* TAB TỔNG QUAN */}
        <TabsContent value="overview" className="pt-4 focus-visible:outline-none focus-visible:ring-0">
          <h2 className="text-lg font-bold text-slate-900 mb-3">Về bài học này</h2>
          <p className="text-slate-600 leading-relaxed text-sm md:text-base">
            {lesson.content ?? 'Chưa có mô tả cho bài học này.'}
          </p>
        </TabsContent>

        {/* TAB GHI CHÚ — ghi chú cá nhân theo mốc thời gian, bấm vào để tua lại */}
        <TabsContent value="notes" className="pt-4 focus-visible:outline-none focus-visible:ring-0">
          <LessonNotes lessonId={lesson.id} videoRef={videoRef} />
        </TabsContent>

        {/* TAB HỎI ĐÁP — bình luận nhiều cấp, giảng viên trả lời trực tiếp */}
        <TabsContent value="qa" className="pt-4 focus-visible:outline-none focus-visible:ring-0">
          {courseSlug && (
            <Link to={`/courses/${courseSlug}?tab=qa`} className="mb-3 inline-flex text-sm font-semibold text-piemind-pink hover:underline">
              Mở hỏi đáp chung của khóa học →
            </Link>
          )}
          <LessonComments lessonId={lesson.id} />
        </TabsContent>

        {/* TAB TÀI LIỆU */}
        <TabsContent value="resources" className="pt-4 focus-visible:outline-none focus-visible:ring-0">
          {materialsLoading ? (
            <p className="text-sm text-slate-500 text-center py-8">Đang tải tài liệu...</p>
          ) : materialsError ? (
            <p className="text-sm text-slate-500 text-center py-8">
              {previewToken
                ? 'Không thể tải tài liệu trong chế độ xem trước.'
                : 'Không thể tải tài liệu. Vui lòng đăng nhập và ghi danh khóa học.'}
            </p>
          ) : !materials || materials.length === 0 ? (
            <p className="text-sm text-slate-500 text-center py-8">Chưa có tài liệu đính kèm.</p>
          ) : (
            <div className="space-y-3">
              {materials.map((m) => {
                const size = formatFileSize(m.fileSize);
                return (
                  <div
                    key={m.id}
                    className="flex items-center justify-between gap-4 p-4 border border-slate-200 rounded-2xl hover:border-piemind-pink/30 hover:shadow-md transition-all bg-white group"
                  >
                    <div className="flex items-center gap-4 min-w-0">
                      <div className="w-12 h-12 bg-piemind-pink/10 text-piemind-pink rounded-xl flex items-center justify-center shrink-0 group-hover:bg-piemind-pink/15 transition-colors">
                        <FileText className="w-6 h-6" />
                      </div>
                      <div className="min-w-0">
                        <h4 className="font-semibold text-sm text-slate-900 truncate">
                          {m.title}
                        </h4>
                        <p className="text-xs text-slate-500 mt-0.5 font-medium truncate">
                          {fileExt(m.fileName)}
                          {size && ` · ${size}`}
                          {m.description ? ` · ${m.description}` : ''}
                        </p>
                      </div>
                    </div>
                    {m.downloadUrl && (
                      <a
                        href={m.downloadUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="shrink-0 flex items-center gap-2 text-sm font-semibold text-piemind-pink px-5 py-2.5 border-2 border-piemind-pink/20 rounded-xl hover:bg-piemind-pink hover:border-piemind-pink hover:text-white transition-colors shadow-sm"
                      >
                        <Download className="w-4 h-4" />
                        Tải xuống
                      </a>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </TabsContent>
      </Tabs>
    </div>
  );
};
