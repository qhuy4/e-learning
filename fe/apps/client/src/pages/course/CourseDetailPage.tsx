import { CourseSuspensionNotice } from '@/features/courses/components/CourseSuspensionNotice';
import { CourseStatus } from '@/features/courses/types/course.enums';
import { BookOpen, ChevronRight, MessagesSquare, School } from "lucide-react";
import { Link, useParams, useSearchParams } from "react-router";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@fe/components/ui/tabs";
import { CourseHeader } from "@/features/courses/components/CourseDetail/CourseHeader";
import { CourseContent } from "@/features/courses/components/CourseDetail/CourseContent";
import { CourseSidebar } from "@/features/courses/components/CourseDetail/CourseSidebar";
import { CourseLearningOutcomes } from "@/features/courses/components/CourseDetail/CourseLearningOutcomes";
import { RelatedCourses } from "@/features/courses/components/CourseDetail/RelatedCourses";
import { CourseReviewsSection } from "@/features/reviews/components/CourseReviewsSection";
import { useCourseBySlug } from "@/features/courses/hooks/use-courses";
import { useEnrollmentCheck } from "@/features/enrollment/hooks/use-enrollment";
import { useAuth } from "@/features/auth/hooks/use-auth";
import { CourseQuestions } from "@/features/courses/components/CourseDetail/CourseQuestions";
import { usePendingCourseOrder } from "@/features/checkout/hooks/use-pending-course-order";
import { isFailedPayment, isOrderAwaitingConfirmation } from "@/features/checkout/services/checkout.service";

export const CourseDetailPage = () => {
  const { slug } = useParams<{ slug: string }>();
  const { isAuthenticated, user } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const activeTab = searchParams.get("tab") === "qa" ? "qa" : "content";
  const rawQuestionId = Number(searchParams.get("question"));
  const questionId = Number.isSafeInteger(rawQuestionId) && rawQuestionId > 0 ? rawQuestionId : null;

  const { data: course, isLoading, isError } = useCourseBySlug(slug ?? "");
  const rawData = (course as any)?.data ?? course;
  const courseData = rawData?.data ?? rawData;

  const { data: enrollmentCheck } = useEnrollmentCheck(
    courseData?.slug,
    isAuthenticated,
  );
  const isEnrolled = isAuthenticated && (enrollmentCheck?.enrolled === true || Number(courseData?.status) === CourseStatus.SUSPENDED);
  const { data: pendingOrder } = usePendingCourseOrder(
    !isEnrolled && Number(courseData?.status) === CourseStatus.PUBLISHED ? Number(courseData.id) : undefined,
    isAuthenticated ? user?.id : undefined,
  );
  const checkoutAction = pendingOrder && (isOrderAwaitingConfirmation(pendingOrder)
    ? { href: `/payment/result?orderId=${pendingOrder.id}`, label: "Xem trạng thái giao dịch" }
    : {
      href: `/checkout/${courseData.slug}`,
      label: isFailedPayment(pendingOrder.paymentStatus) ? "Thử thanh toán lại" : "Tiếp tục thanh toán",
    });

  const selectQuestion = (id: number | null) => {
    setSearchParams((current) => {
      const next = new URLSearchParams(current);
      next.set("tab", "qa");
      if (id === null) next.delete("question");
      else next.set("question", String(id));
      return next;
    }, { preventScrollReset: true });
  };

  if (isLoading) {
    return (
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-10 py-6 flex flex-col gap-6">
        <div className="animate-pulse flex flex-col gap-4">
          <div className="h-4 bg-muted rounded w-1/4" />
          <div className="h-48 bg-muted rounded-xl" />
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-8 space-y-4">
              <div className="h-64 bg-muted rounded-xl" />
            </div>
            <div className="lg:col-span-4">
              <div className="h-48 bg-muted rounded-xl" />
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (isError || !courseData) {
    return (
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-10 py-6">
        <div className="bg-card rounded-xl border border-primary/30 shadow-sm p-12 text-center">
          <p className="text-muted-foreground text-lg">Không tìm thấy khóa học</p>
          <Link to="/courses" className="text-piemind-pink font-bold text-sm mt-2 inline-block hover:underline">
            Khám phá khóa học
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-10 py-6 flex flex-col gap-6">
      {/* Breadcrumbs */}
      <nav aria-label="Breadcrumb" className="flex items-center gap-2 text-sm text-muted-foreground">
        <Link to="/courses" className="hover:text-piemind-pink transition-colors flex items-center gap-1">
          <School className="size-4" />
          <span>Khóa học</span>
        </Link>
        <ChevronRight className="size-4 text-muted-foreground/40" />
        <span className="text-foreground font-bold">{courseData.title}</span>
      </nav>

      {Number(courseData.status) === CourseStatus.SUSPENDED && <CourseSuspensionNotice />}

      {/* Course Header Hero */}
      <CourseHeader course={courseData} showReviewStats />

      {/* Learning Outcomes */}
      <CourseLearningOutcomes course={courseData} />

      {/* Two-Column Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Main Content */}
        <main className="lg:col-span-8 flex flex-col gap-6">
            <Tabs value={activeTab} onValueChange={(tab) => {
              if (tab === "qa") selectQuestion(null);
              else setSearchParams((current) => {
                const next = new URLSearchParams(current);
                next.delete("tab");
                next.delete("question");
                return next;
              }, { preventScrollReset: true });
            }} className="gap-5">
              <TabsList aria-label="Khám phá khóa học" variant="line" className="h-auto w-full justify-start gap-3 border-b border-border p-0 sm:gap-6">
                <TabsTrigger value="content" className="h-auto flex-none gap-2 rounded-none px-1 py-3 font-semibold after:bottom-[-1px] after:bg-primary group-data-horizontal/tabs:after:bottom-[-1px] sm:px-2">
                  <BookOpen className="size-4" /> Nội dung <span className="hidden sm:inline">khóa học</span>
                </TabsTrigger>
                <TabsTrigger value="qa" className="h-auto flex-none gap-2 rounded-none px-1 py-3 font-semibold after:bg-primary group-data-horizontal/tabs:after:bottom-[-1px] sm:px-2">
                  <MessagesSquare className="size-4" /> Hỏi đáp chung
                </TabsTrigger>
              </TabsList>
              <TabsContent value="content"><CourseContent course={courseData} isEnrolled={isEnrolled} /></TabsContent>
              <TabsContent value="qa">
                <CourseQuestions
                  key={`${user?.id ?? "guest"}:${courseData.id}`}
                  courseId={Number(courseData.id)}
                  viewerId={isAuthenticated ? user?.id : undefined}
                  courseSlug={courseData.slug}
                  questionId={questionId}
                  onSelectQuestion={selectQuestion}
                />
              </TabsContent>
            </Tabs>
        </main>

        {/* Right: Sidebar */}
        <div className="lg:col-span-4">
          <CourseSidebar course={courseData} isEnrolled={isEnrolled} checkoutAction={checkoutAction ?? undefined} />
        </div>
      </div>

      {/* Đánh giá từ học viên */}
      <CourseReviewsSection key={courseData.id} courseId={courseData.id} isEnrolled={isEnrolled} />

      {/* Related Courses */}
      {slug && <RelatedCourses courseSlug={slug} />}
    </div>
  );
};
