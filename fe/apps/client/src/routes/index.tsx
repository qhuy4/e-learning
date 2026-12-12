import {
    createBrowserRouter,
    Navigate,
    Outlet,
    RouterProvider,
    useLocation,
    useParams,
} from "react-router";
import { MainLayout } from "../layouts/MainLayout";
import { HomePage } from "../pages/home/HomePage";
import { CourseCatalogPage } from "../pages/course/CourseCatalogPage";
import { CourseDetailPage } from "../pages/course/CourseDetailPage";
import { CoursePreviewPage } from "../pages/course/CoursePreviewPage";
import { LearningPage } from "../pages/learning/LearningPage";

import { TeachLandingPage } from "../pages/instructor/TeachLandingPage";
import { InstructorLoginPage } from "../pages/auth/InstructorLoginPage";

import { StudentLoginPage } from "../pages/auth/StudentLoginPage";
import { StudentRegisterPage } from "../pages/auth/StudentRegisterPage";
import { ForgotPasswordPage } from "../pages/auth/ForgotPasswordPage";
import { VerifyEmailPage } from "../pages/auth/VerifyEmailPage";
import { ResetPasswordPage } from "../pages/auth/ResetPasswordPage";
import { FindInstructorsPage } from "../pages/instructors/FindInstructorsPage";
import { BookingProfileDetailPage } from "../pages/instructors/BookingProfileDetailPage";
import { CheckoutPage } from "../pages/checkout/CheckoutPage";
import { PaymentResultPage } from "../pages/payment/PaymentResultPage";
import { MyCoursesPage } from "../pages/my-courses/MyCoursesPage";

import { ExamDetailPage } from "../features/exams/pages/ExamDetailPage";
import { ExamTakingPage } from "../features/exams/pages/ExamTakingPage";
import { ExamResultPage } from "../features/exams/pages/ExamResultPage";
import { ExamReviewPage } from "../features/exams/pages/ExamReviewPage";
import { PracticePage } from "../pages/practice/PracticePage";

import { ToeicLandingPage } from "../features/toeic/pages/ToeicLandingPage";
import { ToeicInstructionsPage } from "../features/toeic/pages/ToeicInstructionsPage";
import { ToeicListeningPage } from "../features/toeic/pages/ToeicListeningPage";
import { ToeicReviewPage } from "../features/toeic/pages/ToeicReviewPage";
import { ToeicResultPage } from "../features/toeic/pages/ToeicResultPage";
import { WritingShell } from "../features/toeic/components/chrome/WritingShell";
import { SpeakingShell } from "../features/toeic/components/chrome/SpeakingShell";
import { ToeicExamProvider } from "../features/toeic/contexts/toeic-exam-context";

import { IeltsLandingPage } from "../features/ielts/pages/IeltsLandingPage";
import { IeltsInstructionsPage } from "../features/ielts/pages/IeltsInstructionsPage";
import { IeltsListeningPage } from "../features/ielts/pages/IeltsListeningPage";
import { IeltsWritingPage } from "../features/ielts/pages/IeltsWritingPage";
import { IeltsSpeakingPage } from "../features/ielts/pages/IeltsSpeakingPage";
import { IeltsReviewPage } from "../features/ielts/pages/IeltsReviewPage";
import { IeltsResultPage } from "../features/ielts/pages/IeltsResultPage";
import { IeltsExamProvider } from "../features/ielts/contexts/ielts-exam-context";

import { MeetingRoom } from "@/pages/meeting/meeting.tsx";
import { ProfilePage } from "@/pages/profile/ProfilePage";
import { NotificationsPage } from "@/pages/notifications/NotificationsPage";
import { useAuth } from "@/features/auth/hooks/use-auth";
import SkillMatchPage from "@/pages/matching/SkillMatchPage";


function MeetingRoomWrapper() {
    const { meetingId } = useParams<{ meetingId: string }>();
    const { isAuthenticated } = useAuth();

    if (!isAuthenticated) {
        return <Navigate to="/student/login" replace />;
    }

    return <MeetingRoom meetingRoomId={Number(meetingId)} />;
}

/** URL cũ /exams/* → /practice/* (giữ bookmark và link cũ hoạt động). */
function LegacyExamsRedirect() {
    const location = useLocation();
    const base = location.pathname.replace(/^\/exams(?=\/|$)/, "/practice");
    const to =
        (base === "/practice" ? "/practice/dictation" : base) +
        location.search +
        location.hash;

    return <Navigate to={to} replace />;
}

/** Matching v1 — chỉ sinh viên đã đăng nhập. */
function SkillMatchWrapper() {
    const { isAuthenticated } = useAuth();

    if (!isAuthenticated) {
        return <Navigate to="/student/login" replace />;
    }

    return <SkillMatchPage />;
}

const router = createBrowserRouter([
    {
        path: "/",
        element: <MainLayout />,
        children: [
            {
                index: true,
                element: <HomePage />,
            },
            { path: "blog", lazy: async () => ({ Component: (await import("@/pages/blog/blog-pages")).BlogPage }) },
            { path: "blog/:slug", lazy: async () => ({ Component: (await import("@/pages/blog/blog-pages")).BlogArticlePage }) },
            { path: "help", lazy: async () => ({ Component: (await import("@/pages/info/site-info")).HelpPage }) },
            { path: "terms", lazy: async () => ({ Component: (await import("@/pages/info/site-info")).TermsPage }) },
            { path: "privacy", lazy: async () => ({ Component: (await import("@/pages/info/site-info")).PrivacyPage }) },
            { path: "contact", lazy: async () => ({ Component: (await import("@/pages/info/site-info")).ContactPage }) },
            { path: "about", lazy: async () => ({ Component: (await import("@/pages/info/site-info")).AboutPage }) },
            {
                path: "courses",
                element: <CourseCatalogPage />,
            },
            {
                path: "courses/:slug",
                element: <CourseDetailPage />,
            },
            {
                path: "courses/preview/:token",
                element: <CoursePreviewPage />,
            },
            {
                path: "checkout/:slug",
                element: <CheckoutPage />,
            },
            {
                path: "payment/result",
                element: <PaymentResultPage />,
            },
            {
                path: "payment/success",
                element: (
                    <Navigate to="/payment/result?status=success" replace />
                ),
            },
            {
                path: "payment/cancel",
                element: (
                    <Navigate to="/payment/result?status=failed" replace />
                ),
            },
            {
                path: "my-courses",
                element: <MyCoursesPage />,
            },
            {
                path: "my-bookings",
                // Gộp vào tab history của Profile (BookingHistoryTab) — chỉ còn 1 trang lịch sử.
                element: <Navigate to="/profile?tab=history" replace />,
            },
            {
                path: "profile",
                element: <ProfilePage />,
            },
            {
                path: "notifications",
                element: <NotificationsPage />,
            },
            {
                path: "instructors",
                element: <FindInstructorsPage />,
            },
            {
                path: "instructors/:instructorId/book",
                element: <BookingProfileDetailPage />,
            },
            {
                path: "skill-match",
                element: <SkillMatchWrapper />,
            },
            {
                path: "become-instructors",
                element: <TeachLandingPage />,
            },
            {
                path: "login",
                element: <InstructorLoginPage />,
            },
            {
                path: "instructor/register",
                element: <Navigate to="/become-instructors" replace />,
            },
            {
                path: "instructor/profile",
                element: <Navigate to="/become-instructors" replace />,
            },
            {
                path: "instructor/kyc",
                element: <Navigate to="/become-instructors" replace />,
            },
            {
                path: "student/login",
                element: <StudentLoginPage />,
            },
            {
                path: "student/register",
                element: <StudentRegisterPage />,
            },
            {
                path: "student/forgot-password",
                element: <ForgotPasswordPage />,
            },
            {
                path: "student/reset-password",
                element: <ResetPasswordPage />,
            },
            {
                path: "student/verify-email",
                element: <VerifyEmailPage />,
            },
            {
                path: "practice",
                element: <PracticePage />,
                children: [
                    { index: true, element: <Navigate to="/practice/dictation" replace /> },
                    {
                        // route giữ nguyên (chỉ tạm ẩn khỏi giao diện ở PracticePage)
                        path: "exams",
                        lazy: async () => ({
                            Component: (await import("@/features/exams/components/list/ExamCatalog"))
                                .ExamCatalog,
                        }),
                    },
                    {
                        path: "dictation",
                        lazy: async () => ({
                            Component: (await import("@/pages/practice/PracticeDictationTab"))
                                .PracticeDictationTab,
                        }),
                    },
                    {
                        path: "flashcards",
                        lazy: async () => ({
                            Component: (
                                await import("@/features/flashcards/FlashcardPractice")
                            ).FlashcardPractice,
                        }),
                    },
                ],
            },
            {
                path: "practice/:id",
                element: <ExamDetailPage />,
            },
            {
                path: "practice/:examId/result/:attemptId",
                element: <ExamResultPage />,
            },
            {
                path: "toeic",
                element: <ToeicLandingPage />,
            },
            {
                path: "ielts",
                element: <IeltsLandingPage />,
            },
            { path: "*", lazy: async () => ({ Component: (await import("@/pages/info/NotFoundPage")).NotFoundPage }) },
        ],
    },

    // Tương thích URL cũ /exams/* → /practice/*
    {
        path: "/exams/*",
        element: <LegacyExamsRedirect />,
    },

    // Làm bài thi giao diện đề chung: full-screen
    {
        path: "/practice/:id/take",
        element: <ExamTakingPage />,
    },

    // Xem chi tiết bài làm (review)
    {
        path: "/practice/:examId/review/:attemptId",
        element: <ExamReviewPage />,
    },

    {
        path: "/learning/:courseSlug/:lessonSlug?",
        element: <LearningPage />,
    },

    // TOEIC module: one shared provider across instructions / run / writing / speaking / review / result.
    {
        element: (
            <ToeicExamProvider>
                <Outlet />
            </ToeicExamProvider>
        ),
        children: [
            { path: "toeic/instructions", element: <ToeicInstructionsPage /> },
            {
                path: "toeic/run",
                element: <ToeicListeningPage />,
            },
            { path: "toeic/writing", element: <WritingShell /> },
            { path: "toeic/speaking", element: <SpeakingShell /> },
            { path: "toeic/review", element: <ToeicReviewPage /> },
            { path: "toeic/result", element: <ToeicResultPage /> },
        ],
    },

    // IELTS module: same pattern
    {
        element: (
            <IeltsExamProvider>
                <Outlet />
            </IeltsExamProvider>
        ),
        children: [
            { path: "ielts/instructions", element: <IeltsInstructionsPage /> },
            { path: "ielts/listening", element: <IeltsListeningPage /> },
            // { path: "ielts/reading", element: <JailbreakPage /> },
            { path: "ielts/writing", element: <IeltsWritingPage /> },
            { path: "ielts/speaking", element: <IeltsSpeakingPage /> },
            { path: "ielts/review", element: <IeltsReviewPage /> },
            { path: "ielts/result", element: <IeltsResultPage /> },
        ],
    },

    {
        path: "/meeting/:meetingId",
        element: <MeetingRoomWrapper />,
    },
]);

export const AppRouter = () => {
    return <RouterProvider router={router} />;
};
