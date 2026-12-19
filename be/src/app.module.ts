import { Module } from '@nestjs/common';
import { AppController } from '@/app.controller';
import { AppService } from '@/app.service';
import { TypeOrmModule } from '@nestjs/typeorm';
import { databaseConfig } from '@/database/database';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { CqrsModule } from '@nestjs/cqrs';
import { ScheduleModule } from '@nestjs/schedule';
import { UserModule } from '@/modules/users/user.module';
import { CoursesModule } from '@/modules/courses/courses.module';
import { QuizzesModule } from './modules/quizzes/quizzes.module';
import { DictationsModule } from './modules/dictations/dictations.module';
import { AuthModule } from '@/modules/auth/auth.module';
import { SectionsModule } from '@/modules/sections/sections.module';
import { LessonsModule } from '@/modules/lessons/lessons.module';
import { StorageModule } from '@/common/storage/storage.module';
import { InstructorModule } from '@/modules/instructors/instructor.module';
import { LocationModule } from '@/modules/locations/location.module';
import { LessonProgressModule } from './modules/lesson-progress/lesson-progress.module';
import { LessonNotesModule } from './modules/lesson-notes/lesson-notes.module';
import { LessonCommentsModule } from './modules/lesson-comments/lesson-comments.module';
import { ReviewsModule } from '@/modules/reviews/reviews.module';
import { OrdersModule } from '@/modules/orders/orders.module';
import { EnrollmentsModule } from '@/modules/enrollments/enrollments.module';
import { PaymentsModule } from '@/modules/payments/payments.module';
import { HomeModule } from '@/modules/home/home.module';
import { CouponsModule } from '@/modules/coupons/coupons.module';
import { CategoriesModule } from '@/modules/categories/categories.module';
import { InstructorPayoutsModule } from '@/modules/instructor-payouts/instructor-payouts.module';
import { CourseQuestionsModule } from '@/modules/course-questions/course-questions.module';
import { ReviewReportsModule } from '@/modules/review-reports/review-reports.module';
import { NotificationsModule } from '@/modules/notifications/notifications.module';
import { AdminDashboardModule } from '@/modules/analytics/admin-dashboard.module';
import { AchievementsModule } from '@/modules/achievements/achievements.module';
import { ExamsModule } from '@/modules/exams/exams.module';
import { ExamsImportModule } from '@/modules/exams/import/exams-import.module';
import { BookingsModule } from '@/modules/bookings/bookings.module';
import { MeetingRoomModule } from '@/modules/meeting-room/meeting-room.module';
import { FlashcardsModule } from '@/modules/flashcards/flashcards.module';
import { SkillProfilingModule } from '@/modules/skill-profiling/skill-profiling.module';
import { StudentAssessmentModule } from '@/modules/student-assessment/student-assessment.module';
import { InstructorApplicationsModule } from '@/modules/instructor-applications/instructor-applications.module';
import { BlogModule } from '@/modules/blog/blog.module';
import { HealthModule } from '@/modules/health/health.module';
import { CasSandboxPocModule } from '@/modules/cas-sandbox-poc/cas-sandbox-poc.module';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
    }),
    TypeOrmModule.forRootAsync({
      inject: [ConfigService],

      useFactory: (config: ConfigService) => {
        return databaseConfig(config);
      },
    }),
    CqrsModule.forRoot(),
    ScheduleModule.forRoot(),
    LocationModule,
    ReviewsModule,
    OrdersModule,
    EnrollmentsModule,
    CouponsModule,
    CategoriesModule,
    InstructorPayoutsModule,
    CourseQuestionsModule,
    ReviewReportsModule,
    NotificationsModule,
    AdminDashboardModule,
    AchievementsModule,
    BookingsModule,
    UserModule,
    AuthModule,
    InstructorModule,
    CoursesModule,
    SectionsModule,
    LessonsModule,
    StorageModule,
    LessonProgressModule,
    LessonNotesModule,
    LessonCommentsModule,
    PaymentsModule,
    HomeModule,
    QuizzesModule,
    DictationsModule,
    ExamsModule,
    ExamsImportModule,
    MeetingRoomModule,
    FlashcardsModule,
    SkillProfilingModule,
    StudentAssessmentModule,
    InstructorApplicationsModule,
    BlogModule,
    HealthModule,
    CasSandboxPocModule,
  ],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {}
