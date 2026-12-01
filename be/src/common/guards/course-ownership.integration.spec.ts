import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { CommandBus, QueryBus } from '@nestjs/cqrs';
import { DataSource } from 'typeorm';
import request = require('supertest');
import { CourseOwnershipGuard } from './course-ownership.guard';
import { JwtAuthGuard } from './jwt-auth.guard';
import { RolesGuard } from './roles.guard';
import { CourseOrmEntity } from '@/modules/courses/infrastructure/entity/course.orm-entity';
import { SectionOrmEntity } from '@/modules/sections/infrastructure/entity/section.orm-entity';
import { InstructorCoursesController } from '@/modules/courses/presentation/instructor-courses.controller';
import { InstructorSectionController } from '@/modules/sections/presentation/instructor-section.controller';

describe('course ownership on HTTP routes', () => {
  let app: INestApplication;
  const commandBus = { execute: jest.fn().mockResolvedValue({ ok: true }) };
  const queryBus = { execute: jest.fn().mockResolvedValue({ ok: true }) };
  const dataSource = {
    getRepository: (entity: unknown) => ({
      findOne: async () => entity === CourseOrmEntity
        ? { id: '10', instructorId: '7' }
        : entity === SectionOrmEntity ? { id: '20', courseId: '10' } : null,
    }),
  };

  beforeAll(async () => {
    const module = await Test.createTestingModule({
      controllers: [InstructorCoursesController, InstructorSectionController],
      providers: [
        CourseOwnershipGuard,
        { provide: DataSource, useValue: dataSource },
        { provide: CommandBus, useValue: commandBus },
        { provide: QueryBus, useValue: queryBus },
      ],
    })
      .overrideGuard(JwtAuthGuard)
      .useValue({ canActivate: (context) => {
        const req = context.switchToHttp().getRequest();
        req.user = { id: Number(req.headers['x-test-user']), role: Number(req.headers['x-test-role'] ?? 2) };
        return true;
      } })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .compile();
    app = module.createNestApplication();
    await app.init();
  });

  afterAll(async () => { await app.close(); });
  beforeEach(() => { jest.clearAllMocks(); });

  it('allows the owner but rejects another instructor before accessing the course', async () => {
    await request(app.getHttpServer()).get('/instructor/courses/10').set('x-test-user', '7').expect(200);
    await request(app.getHttpServer()).get('/instructor/courses/10').set('x-test-user', '8').expect(403);
    expect(queryBus.execute).toHaveBeenCalledTimes(1);
  });

  it('rejects a section under the wrong course and rejects students', async () => {
    await request(app.getHttpServer()).patch('/instructor/courses/11/sections/20').set('x-test-user', '7').send({ title: 'test' }).expect(404);
    await request(app.getHttpServer()).post('/instructor/courses/10/sections').set('x-test-user', '7').set('x-test-role', '3').send({ title: 'test' }).expect(403);
    expect(commandBus.execute).not.toHaveBeenCalled();
  });
});
