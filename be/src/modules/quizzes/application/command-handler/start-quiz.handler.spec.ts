import { ForbiddenException } from '@nestjs/common';
import { StartQuizHandler } from './start-quiz.handler';
import { StartQuizCommand } from '../command/start-quiz.command';

describe('StartQuizHandler course access', () => {
  const enrollments = { existsActiveByUserAndCourse: jest.fn() };
  const mappings = { find: jest.fn() };
  const lessons = { findOne: jest.fn() };
  const sections = { findOne: jest.fn() };
  const access = { isLocked: jest.fn() };
  const lifecycle = { start: jest.fn() };
  let handler: StartQuizHandler;
  beforeEach(() => {
    jest.resetAllMocks();
    handler = new StartQuizHandler(enrollments as any, mappings as any, lessons as any, sections as any, access as any, lifecycle as any);
    mappings.find.mockResolvedValue([{ lessonId: '5', quizId: '14' }]);
    lessons.findOne.mockResolvedValue({ id: '5', sectionId: '2' });
    sections.findOne.mockResolvedValue({ id: '2', courseId: '9' });
  });
  it('rejects a locked lesson', async () => {
    enrollments.existsActiveByUserAndCourse.mockResolvedValue(true); access.isLocked.mockResolvedValue(true);
    await expect(handler.execute(new StartQuizCommand('14', '7'))).rejects.toBeInstanceOf(ForbiddenException);
    expect(lifecycle.start).not.toHaveBeenCalled();
  });
  it('rejects a student without an enrollment', async () => {
    enrollments.existsActiveByUserAndCourse.mockResolvedValue(false);
    await expect(handler.execute(new StartQuizCommand('14', '7'))).rejects.toBeInstanceOf(ForbiddenException);
    expect(lifecycle.start).not.toHaveBeenCalled();
  });
  it('starts an unlocked quiz', async () => {
    enrollments.existsActiveByUserAndCourse.mockResolvedValue(true); access.isLocked.mockResolvedValue(false);
    await handler.execute(new StartQuizCommand('14', '7'));
    expect(lifecycle.start).toHaveBeenCalledWith(14, 7);
  });
});
