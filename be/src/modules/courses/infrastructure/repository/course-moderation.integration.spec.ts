import { deleteUnusedCourseAsset } from '@/common/storage/application/delete-unused-course-asset';
import type { FileStorage } from '@/common/storage/domain/interface/file-storage.interface';
import { randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import type { EventBus } from '@nestjs/cqrs';
import { CourseSuspendedEvent } from '../../application/event/course-suspended.event';
import { CourseSuspendedNotificationHandler } from '@/modules/notifications/application/event-handler/course-suspended.handler';
import type { NotificationService } from '@/modules/notifications/application/notification.service';
import { DataSource, EntitySchema } from 'typeorm';
import { AdminCourseRepository } from './admin-course.repository';
import { CourseRatingFilter } from '../../application/query/get-admin-courses.query';
import type { CourseOrmEntity } from '../entity/course.orm-entity';
import { CourseModerationRepository } from './course-moderation.repository';
import { CourseStatus } from '../../domain/enum/course-status.enum';
import { requireSuspendedCourseAccess } from '../../application/require-course-visibility';
import {
  GetAdminCourseStatsHandler,
  GetAdminCourseStatsQuery,
} from '../../application/query-handler/get-admin-course-stats.handler';
import {
  ModerateCourseCommand,
  ModerateCourseHandler,
} from '../../application/command-handler/moderate-course.handler';

const enabled = process.env.COURSE_MODERATION_TEST_LOCAL_DB === '1';

(enabled ? describe : describe.skip)(
  'course suspension and statistics on PostgreSQL',
  () => {
    const schema = 'course_suspension_' + randomUUID().replaceAll('-', '');
    const host = process.env.DB_HOST;
    const courseTable = new EntitySchema<CourseOrmEntity>({
      name: 'AdminCourseFixture',
      tableName: 'courses',
      columns: {
        id: { type: 'bigint', primary: true },
        status: { type: 'int' },
        title: { type: 'text' },
        description: { type: 'text', nullable: true },
        createdAt: { type: 'timestamptz', name: 'created_at' },
        submittedAt: {
          type: 'timestamptz',
          name: 'submitted_at',
          nullable: true,
        },
        deletedAt: {
          type: 'timestamptz',
          name: 'deleted_at',
          deleteDate: true,
          nullable: true,
        },
      },
    });
    const db = new DataSource({
      type: 'postgres',
      host,
      port: Number(process.env.DB_PORT ?? 5432),
      username: process.env.DB_USERNAME,
      password: process.env.DB_PASSWORD,
      database: process.env.DB_DATABASE,
      extra: { options: '-c search_path=' + schema },
      entities: [courseTable],
    });
    const moderation = new CourseModerationRepository(db);
    const publish = jest.fn();
    const actions = new ModerateCourseHandler(moderation, { publish } as unknown as EventBus);
    const statistics = new GetAdminCourseStatsHandler(db);

    beforeAll(async () => {
      if (!['localhost', '127.0.0.1', '::1'].includes(host ?? ''))
        throw new Error('Use a local test database.');
      await db.initialize();
      await db.query('CREATE SCHEMA ' + schema);
      await db.query(`
      CREATE TABLE users (id bigint PRIMARY KEY, name text);
      CREATE TABLE courses (
        id bigint PRIMARY KEY, parent_id bigint REFERENCES courses(id), status int NOT NULL,
        title text NOT NULL, version int NOT NULL, instructor_id bigint DEFAULT 3, deleted_at timestamptz, updated_at timestamptz,
        description text, created_at timestamptz DEFAULT now(), submitted_at timestamptz,
        published_at timestamptz, reviewed_at timestamptz, reviewed_by bigint, reject_reason text, thumbnail text
      );
      CREATE TABLE lessons (course_id bigint, video_source text, thumbnail text, deleted_at timestamptz);
      CREATE TABLE lesson_materials (file_key text);
      CREATE TABLE enrollments (
        course_id bigint, user_id bigint, status int, progress int,
        enrolled_at timestamp, created_at timestamp, deleted_at timestamp
      );
      CREATE TABLE orders (id bigint PRIMARY KEY, status text, paid_at timestamp, created_at timestamp);
      CREATE TABLE order_items (order_id bigint, course_id bigint, final_price numeric);
      CREATE TABLE reviews (
        id bigint PRIMARY KEY, course_id bigint, user_id bigint, rating smallint, comment text, status int,
        created_at timestamp, deleted_at timestamp
      );
      INSERT INTO users VALUES (1,'Quản trị viên'), (2,'Học viên'), (3,'Khách');
    `);
      await db.query(
        readFileSync('src/database/migrate/035_course_suspension.sql', 'utf8'),
      );
    });

    afterAll(async () => {
      if (!db.isInitialized) return;
      try {
        await db.query('DROP SCHEMA ' + schema + ' CASCADE');
      } finally {
        await db.destroy();
      }
    });

    beforeEach(async () => {
      publish.mockClear();
      await db.query(`
      TRUNCATE course_moderation_events, courses, lessons, lesson_materials, enrollments, orders, order_items, reviews;
      INSERT INTO courses(id,parent_id,status,title,version) VALUES
        (10,NULL,5,'Phiên bản gốc',1), (11,10,2,'Phiên bản mới',2);
      INSERT INTO enrollments(course_id,user_id,status,progress,enrolled_at) VALUES (10,2,2,100,'2026-12-01');
      INSERT INTO reviews(id,course_id,user_id,rating,comment,status,created_at) VALUES
        (20,10,2,5,'Bài hữu ích',1,'2026-12-01'), (21,10,3,3,'Góp ý',0,'2026-10-01');
      INSERT INTO orders(id,status,paid_at) VALUES
        (1,'3','2026-12-01'), (2,'1','2026-12-01'), (3,'3','2026-12-01');
      INSERT INTO order_items VALUES (1,10,200000), (2,10,500000), (3,10,0);
    `);
    });

    it('records one suspension, guards direct access and preserves enrolled learners', async () => {
      await expect(actions.execute(new ModerateCourseCommand('10', 1, 'suspended', '  '))).rejects.toThrow('Nhập lý do');
      await expect(actions.execute(new ModerateCourseCommand('10', 999, 'suspended', 'Lỗi lưu lịch sử'))).rejects.toThrow();
      expect(publish).not.toHaveBeenCalled();
      expect(await db.query('SELECT status FROM courses WHERE id=10')).toEqual([
        { status: 5 },
      ]);
      const results = await Promise.allSettled([
        actions.execute(
          new ModerateCourseCommand('10', 1, 'suspended', 'Kiểm tra học liệu'),
        ),
        actions.execute(
          new ModerateCourseCommand('10', 1, 'suspended', 'Kiểm tra học liệu'),
        ),
      ]);
      expect(
        results.filter((result) => result.status === 'fulfilled'),
      ).toHaveLength(1);
      expect(publish).toHaveBeenCalledTimes(1);
      expect(publish).toHaveBeenCalledWith(new CourseSuspendedEvent('10', 3, 'Phiên bản gốc', 'Kiểm tra học liệu'));
      const notify = jest.fn();
      await new CourseSuspendedNotificationHandler({ notify } as unknown as NotificationService).handle(publish.mock.calls[0][0]);
      expect(notify).toHaveBeenCalledWith(expect.objectContaining({
        userId: 3, type: 'course.suspended', actionUrl: '/courses/10',
        data: { courseId: '10', reason: 'Kiểm tra học liệu' },
      }));
      await expect(requireSuspendedCourseAccess(db, 10)).rejects.toThrow(
        'Không tìm thấy',
      );
      await expect(requireSuspendedCourseAccess(db, 10, 3)).rejects.toThrow(
        'Không tìm thấy',
      );
      await expect(
        requireSuspendedCourseAccess(db, 10, 2),
      ).resolves.toBeUndefined();
      const details = await moderation.details(
        '10',
        CourseStatus.SUSPENDED,
        true,
      );
      expect(details.moderationHistory).toHaveLength(1);
      expect(details).toMatchObject({
        canRestore: true,
        suspensionReason: 'Kiểm tra học liệu',
      });
      await moderation.change('10', 1, 'restored', 'Đã kiểm tra');
      expect(
        (await moderation.details('10', CourseStatus.PUBLISHED, true))
          .moderationHistory,
      ).toHaveLength(2);
    });

    it('publishes a replacement without archiving the suspended version or moving its data', async () => {
      await moderation.change('10', 1, 'suspended', 'Kiểm tra học liệu');
      expect(
        (await moderation.details('11', CourseStatus.PENDING_REVIEW, true))
          .suspendedAncestor,
      ).toMatchObject({ id: '10', reason: 'Kiểm tra học liệu' });
      await moderation.publish('11', 1);
      await expect(
        moderation.change('10', 1, 'restored', 'Khôi phục'),
      ).rejects.toThrow('phiên bản khác đang xuất bản');
      expect(await db.query('SELECT status FROM courses ORDER BY id')).toEqual([
        { status: 7 },
        { status: 5 },
      ]);
      expect(
        await db.query('SELECT course_id, progress FROM enrollments'),
      ).toEqual([{ course_id: '10', progress: 100 }]);
      expect(await db.query('SELECT DISTINCT course_id FROM reviews')).toEqual([
        { course_id: '10' },
      ]);
      expect(
        (await moderation.details('10', CourseStatus.SUSPENDED, true))
          .canRestore,
      ).toBe(false);
    });

    it('keeps a media asset referenced by a suspended version', async () => {
      await moderation.change('10', 1, 'suspended', 'Kiểm tra học liệu');
      await db.query(
        "INSERT INTO lessons VALUES (10,'lessons/videos/shared.mp4',NULL,NULL)",
      );
      const remove = jest.fn();
      const storage = { delete: remove } as unknown as FileStorage;
      await deleteUnusedCourseAsset(
        db.manager,
        storage,
        'lessons/videos/shared.mp4',
      );
      expect(remove).not.toHaveBeenCalled();
      await deleteUnusedCourseAsset(
        db.manager,
        storage,
        'lessons/videos/unused.mp4',
      );
      expect(remove).toHaveBeenCalledWith('lessons/videos/unused.mp4');
    });

    it('filters and sorts public ratings before pagination while preserving global counts', async () => {
      await db.query(`
        INSERT INTO courses (id,status,title,version) VALUES
          (12,5,'Điểm 2',1), (13,5,'Điểm 3',1), (14,7,'Đã đình chỉ',1), (15,5,'Điểm 1',1);
        INSERT INTO reviews (id,course_id,user_id,rating,status)
        SELECT 100 + n, 12, n, 2, 1 FROM generate_series(1,5) n
        UNION ALL SELECT 200 + n, 13, n, 3, 1 FROM generate_series(1,5) n
        UNION ALL SELECT 300 + n, 15, n, 1, 1 FROM generate_series(1,4) n;
        INSERT INTO reviews(id,course_id,user_id,rating,status,deleted_at) VALUES
          (401,14,1,1,0,NULL), (402,14,2,1,1,now());
      `);
      const repository = new AdminCourseRepository(
        db.getRepository(courseTable),
      );
      const list = (
        rating?: CourseRatingFilter,
        page = 1,
        limit = 10,
        sortOrder: 'asc' | 'desc' = 'asc',
      ) =>
        repository.findAll({
          page,
          limit,
          rating,
          sortBy: 'averageRating',
          sortOrder,
        });
      const belowFour = await list(CourseRatingFilter.BELOW_FOUR, 2, 1);
      expect(belowFour.meta).toMatchObject({
        total: 3,
        page: 2,
        totalPages: 3,
      });
      expect(belowFour.data.map(({ id }) => id)).toEqual(['12']);
      expect(belowFour.stats).toEqual({
        published: 4,
        lowRated: 2,
        suspended: 1,
      });
      expect(
        (await list(CourseRatingFilter.BELOW_THREE)).data.map(({ id }) => id),
      ).toEqual(['15', '12']);
      expect(
        (await list(CourseRatingFilter.BELOW_TWO)).data.map(({ id }) => id),
      ).toEqual(['15']);
      expect(
        (await list(CourseRatingFilter.LOW)).data.map(({ id }) => id),
      ).toEqual(['12', '13']);
      const unrated = await list(CourseRatingFilter.UNRATED);
      expect(unrated.data.map(({ id }) => id)).toEqual(['11', '14']);
      expect(unrated.data[0]).toMatchObject({
        averageRating: null,
        reviewCount: 0,
      });
      const all = await list(undefined, 1, 10, 'desc');
      expect(all.data.map(({ id }) => id)).toEqual([
        '10',
        '13',
        '12',
        '15',
        '14',
        '11',
      ]);
      expect(all.data[0]).toMatchObject({
        averageRating: 5,
        reviewCount: 1,
        studentCount: 1,
      });
    });

    it('filters statistics by date and reviews by stars and counts only paid purchases', async () => {
      const report = await statistics.execute(
        new GetAdminCourseStatsQuery('10', {
          from: '2026-11-01',
          to: '2026-12-01',
          stars: 5,
        }),
      );
      expect(report).toMatchObject({
        studentCount: 1,
        completed: 1,
        completionRate: 100,
        revenue: 200000,
        purchases: 1,
        ratingCount: 1,
        averageRating: 5,
        reviews: { total: 1 },
      });
      expect(report.distribution).toEqual(
        [5, 4, 3, 2, 1].map((rating) => ({
          rating,
          count: rating === 5 ? 1 : 0,
        })),
      );
      const all = await statistics.execute(
        new GetAdminCourseStatsQuery('10', { stars: 3 }),
      );
      expect(all).toMatchObject({
        ratingCount: 1,
        averageRating: 5,
        reviews: { total: 1, items: [{ rating: 3, status: 0 }] },
      });
      const recent = await statistics.execute(
        new GetAdminCourseStatsQuery('10', { from: '2026-12-02', to: '2026-12-05' }),
      );
      expect(recent).toMatchObject({
        studentCount: 1, completed: 1, completionRate: 100,
        newStudentsInPeriod: 0, revenue: 0, purchases: 0, ratingCount: 0,
      });
      const replacement = await statistics.execute(
        new GetAdminCourseStatsQuery('11', {}),
      );
      expect(replacement).toMatchObject({
        studentCount: 0,
        purchases: 0,
        ratingCount: 0,
      });
    });
  },
);
