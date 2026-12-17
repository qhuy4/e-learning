import {createBrowserRouter, useParams} from "react-router"
import App from "@/App"
import {ProtectedRoute} from "@/router/protectedRoute.tsx"
import {PublicRoute} from "@/router/publishRoute.tsx"
import DashboardPage from "@/pages/dashboard/dashboard-page"
import CoursesListPage from "@/pages/courses/courses-list-page"
import CreateCoursePage from "@/pages/courses/create-course-page"
import CourseDetailLayout from "@/pages/courses/course-detail-layout"
import CourseOverviewTab from "@/pages/courses/course-overview-tab"
import CourseContentTab from "@/pages/courses/course-content-tab"
import CourseStudentsTab from "@/pages/courses/course-students-tab"
import StudentsPage from "@/pages/students/students-page"
import StudentDetailPage from "@/pages/students/student-detail-page"
import BookingsPage from "@/pages/bookings/bookings-page"
import BookingDetailPage from "@/pages/bookings/booking-detail-page"
import SchedulePage from "@/pages/schedule/schedule-page"
import RevenuePage from "@/pages/revenue/revenue-page"
import ProfilePage from "@/pages/profile/profile-page"
import AvailabilityPage from "@/pages/availability/availability-page"
import CertificatesPage from "@/pages/certificates/certificates-page"
import CertificateDetailPage from "@/pages/certificates/certificate-detail-page"
import CertificateCreatePage from "@/pages/certificates/certificate-create-page"
import AchievementsPage from "@/pages/achievements/achievements-page"
import { NotificationsPage } from "@/pages/notifications/notifications-page"
import CourseAnalyticsPage from "@/pages/analytics/course-analytics-page"
import CourseRevenuePage from "@/pages/analytics/course-revenue-page"
import CourseReviewsPage from "@/pages/analytics/course-reviews-page"
import PaymentsPage from "@/pages/payments/payments-page"
import CasCallbackPage from "@/pages/payments/cas-callback-page"
import InstructorApplyPage from "@/pages/instructor/instructor-apply-page"
import InstructorActivatePage from "@/pages/instructor/instructor-activate-page"
import QuestionsPage from "@/pages/qa/questions-page"
import QuestionDetailPage from "@/pages/qa/question-detail-page"
import LessonCommentsPage from "@/pages/lesson-comments/lesson-comments-page"
import LessonCommentDetailPage from "@/pages/lesson-comments/lesson-comment-detail-page"
import LoginPage from "@/pages/authen/login-page"
import ForgotPasswordPage from "@/pages/authen/forgot-password-page"
import ResetPasswordPage from "@/pages/authen/reset-password-page"
import LogoutPage from "@/pages/authen/logout-page"
import TeachingProfilePage from "@/pages/teaching-profile/teaching-profile-page"
import SessionPricingPage from "@/pages/session-pricing/session-pricing-page"
import SkillProfilePage from "@/pages/skill-profile/skill-profile-page"
import EvidencePage from "@/pages/evidence/evidence-page"
import RecommendationsPage from "@/pages/recommendations/recommendations-page"
import {CreateLessonPage} from "@/features/lessons/pages/create-lesson-page"
import CreateQuizPage from "@/features/quizzes/pages/create-quiz-page"
import {MeetingRoom} from "@/pages/meeting-rooms/meeting.tsx";

function MeetingRoomWrapper() {
    const { meetingId } = useParams<{ meetingId: string }>();
    return <MeetingRoom meetingRoomId={Number(meetingId)} />;
}

export const router = createBrowserRouter([
    { path: "/apply", element: <InstructorApplyPage /> },
    { path: "/activate", element: <InstructorActivatePage /> },
    // Ngoài 2 route guard để đăng xuất được cả khi token còn hoặc đã hết hạn.
    { path: "/logout", element: <LogoutPage /> },
    {
        element: <ProtectedRoute/>,
        children: [
            {
                path: "/",
                element: <App />,
                children: [
                    { index: true, element: <DashboardPage /> },
                    { path: "blog", lazy: async () => ({ Component: (await import("@/pages/blog/blog-pages")).BlogInstructorPage }) },
                    { path: "blog/:id", lazy: async () => ({ Component: (await import("@/pages/blog/blog-pages")).BlogInstructorEditorPage }) },
                    { path: "courses", element: <CoursesListPage /> },
                    { path: "courses/create", element: <CreateCoursePage /> },
                    { path: "courses/:courseId/edit", element: <CreateCoursePage /> },
                    {
                        path: "courses/:courseId",
                        element: <CourseDetailLayout />,
                        children: [
                            { index: true, element: <CourseOverviewTab /> },
                            { path: "content", element: <CourseContentTab /> },
                            { path: "students", element: <CourseStudentsTab /> },
                            { path: "analytics", element: <CourseAnalyticsPage /> },
                            { path: "analytics/revenue", element: <CourseRevenuePage /> },
                            { path: "reviews", element: <CourseReviewsPage /> },
                        ],
                    },
                    { path: "students", element: <StudentsPage /> },
                    { path: "students/:enrollmentId", element: <StudentDetailPage /> },
                    { path: "bookings", element: <BookingsPage /> },
                    { path: "bookings/:id", element: <BookingDetailPage /> },
                    { path: "schedule", element: <SchedulePage /> },
                    { path: "revenue", element: <RevenuePage /> },
                    { path: "payments", element: <PaymentsPage /> },
                    { path: "payments/cas-callback", element: <CasCallbackPage /> },
                    { path: "availability", element: <AvailabilityPage /> },
                    { path: "certificates", element: <CertificatesPage /> },
                    { path: "certificates/create", element: <CertificateCreatePage /> },
                    { path: "certificates/:id", element: <CertificateDetailPage /> },
                    { path: "achievements", element: <AchievementsPage /> },
                    { path: "qa", element: <QuestionsPage /> },
                    { path: "qa/:id", element: <QuestionDetailPage /> },
                    { path: "lesson-comments", element: <LessonCommentsPage /> },
                    { path: "lesson-comments/:id", element: <LessonCommentDetailPage /> },
                    { path: "profile", element: <ProfilePage /> },
                    { path: "notifications", element: <NotificationsPage /> },
                    { path: "teaching-profile", element: <TeachingProfilePage /> },
                    { path: "session-pricing", element: <SessionPricingPage /> },
                    { path: "skill-profile", element: <SkillProfilePage /> },
                    { path: "evidence", element: <EvidencePage /> },
                    { path: "recommendations", element: <RecommendationsPage /> },
                    { path: "lessons/create", element: <CreateLessonPage /> },
                    { path: "lessons/:id/edit", element: <CreateLessonPage /> },
                    { path: "lessons/:id", element: <CreateLessonPage /> },
                    { path: "quizzes/create", element: <CreateQuizPage /> },
                    { path: "quizzes/:id/edit", element: <CreateQuizPage /> },
                ],
            },
            {
                path: "/meeting/:meetingId",
                element: <MeetingRoomWrapper />,
            },
        ],
    },
    {
        element: <PublicRoute />,
        children: [
            { path: "/login", element: <LoginPage /> },
            { path: "/forgot-password", element: <ForgotPasswordPage /> },
            { path: "/reset-password", element: <ResetPasswordPage /> },
        ],
    },
]);
