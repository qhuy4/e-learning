import { BadRequestException, ForbiddenException } from '@nestjs/common';
import { DataSource } from 'typeorm';
import { GetCourseAnalyticsHandler } from './get-course-analytics.handler';

describe('GetCourseAnalyticsHandler', () => {
  const query = jest.fn();
  const handler = new GetCourseAnalyticsHandler({ query } as unknown as DataSource);

  beforeEach(() => {
    query.mockReset();
    query.mockImplementation((sql: string) => {
      if (sql.startsWith('SELECT id, instructor_id')) return [{ id: 1, instructor_id: 7 }];
      if (sql.includes('FROM enrollments WHERE')) return [{ students: 2, completed: 1, progress: '65.5' }];
      if (sql.includes('FROM sections s JOIN lessons l') && sql.includes('lesson_progress')) return [{ sectionId: '3', sectionTitle: 'Chương', sectionPosition: 1, lessonId: '4', title: 'Bài', type: 'video', position: 1, started: 2, completed: 1 }];
      if (sql.includes('JOIN lesson_quizzes')) return [{ id: '6', title: 'Quiz', lessonTitle: 'Bài', passingScore: 5, attempts: 2, averageScore: '6.5', passed: 1 }];
      if (sql.includes('FROM reviews')) return [{ rating: 5, count: 2 }, { rating: 3, count: 1 }];
      if (sql.includes('AS "sharePct"')) return [{ gross: '100', income: '70', sales: 1, estimated: 1, undated: 0, sharePct: 70 }];
      if (sql.includes('TO_CHAR(COALESCE')) return [{ date: '2026-01-01', revenue: '100' }];
      if (sql.includes('AS gross FROM order_items')) return [{ gross: '200' }];
      throw new Error('Unexpected SQL');
    });
  });

  it('returns consistent learning, quiz, rating and revenue statistics', async () => {
    const result = await handler.execute({ instructorId: 7, courseId: 1, dateRange: 'all' });
    expect(result.overview).toMatchObject({ totalStudents: 2, completionRate: 50, avgRating: 4.3 });
    expect(result.sections[0].lessons[0]).toMatchObject({ totalStarted: 2, completed: 1, completionRate: 50 });
    expect(result.quizzes[0]).toMatchObject({ attempts: 2, averageScore: 6.5, passed: 1 });
    expect(result.revenue).toMatchObject({ totalRevenue: 200, periodRevenue: 100, income: 70, sales: 1, estimated: 1 });
  });

  it('validates custom ranges and passes both inclusive bounds to the queries', async () => {
    await handler.execute({ instructorId: 7, courseId: 1, dateRange: 'custom', startDate: '2026-01-01', endDate: '2026-01-31' });
    const periodQueries = query.mock.calls.filter((call) => call[0].includes('$3::date'));
    expect(periodQueries.length).toBeGreaterThan(0);
    for (const [, params] of periodQueries) expect(params).toEqual([1, '2026-01-01', '2026-01-31']);
    await expect(handler.execute({ instructorId: 7, courseId: 1, dateRange: 'custom', startDate: '2026-02-30', endDate: '2026-03-01' })).rejects.toBeInstanceOf(BadRequestException);
    await expect(handler.execute({ instructorId: 7, courseId: 1, dateRange: 'custom', startDate: '2026-02-01', endDate: '2026-01-01' })).rejects.toBeInstanceOf(BadRequestException);
  });

  it('does not return statistics for another instructor', async () => {
    await expect(handler.execute({ instructorId: 8, courseId: 1, dateRange: 'all' })).rejects.toBeInstanceOf(ForbiddenException);
    expect(query).toHaveBeenCalledTimes(1);
  });
});
