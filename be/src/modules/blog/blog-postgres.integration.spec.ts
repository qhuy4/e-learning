import { INestApplication, ValidationPipe } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { CqrsModule } from '@nestjs/cqrs';
import { Test } from '@nestjs/testing';
import { randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import request from 'supertest';
import { DataSource } from 'typeorm';
import { Role } from '@/common/enum/role.enum';
import { JwtAuthGuard } from '@/common/guards/jwt-auth.guard';
import { ResponseInterceptor } from '@/common/exception/response.interceptor';
import {
  BlogCommandHandler,
  BlogQueryHandler,
} from './application/blog.handlers';
import { BlogReadRepository } from './infrastructure/blog-read.repository';
import { BlogWriteRepository } from './infrastructure/blog-write.repository';
import {
  BlogAdminController,
  BlogStudioController,
  PublicBlogController,
} from './presentation/blog.controller';
import { BlogMediaService } from './presentation/blog-media.service';

const url = process.env.CHECKOUT_TEST_DATABASE_URL;
const local = process.env.CHECKOUT_TEST_LOCAL_DB === '1';

(url || local ? describe : describe.skip)('Blog API with PostgreSQL', () => {
  const schema = 'blog_test_' + randomUUID().replace(/-/g, '');
  const db = new DataSource({
    type: 'postgres',
    ...(url
      ? { url }
      : {
          host: process.env.DB_HOST,
          port: Number(process.env.DB_PORT ?? 5432),
          username: process.env.DB_USERNAME,
          password: process.env.DB_PASSWORD,
          database: process.env.DB_DATABASE,
        }),
    extra: { options: '-c search_path=' + schema },
  });
  let app: INestApplication;
  const admin = 1;
  const instructor = 2;
  const other = 3;
  const student = 4;
  const roles = {
    1: Role.ADMIN,
    2: Role.INSTRUCTOR,
    3: Role.INSTRUCTOR,
    4: Role.STUDENT,
  };
  const auth = (req: request.Test, id: number) =>
    req.set('x-test-actor', String(id));
  const posts = '/blog/studio/posts';
  const article = (slug: string) => '/blog/posts/' + slug;
  const content = (value: string) => ({
    type: 'doc',
    content: [
      {
        type: 'heading',
        attrs: { level: 2 },
        content: [{ type: 'text', text: value }],
      },
    ],
  });
  const saveBody = (post, title: string) => ({
    revisionId: Number(post.revisionId),
    version: post.version,
    title,
    excerpt: 'Useful learning notes',
    coverUrl: null,
    content: content(title),
    seoTitle: title,
    seoDescription: 'Learn more',
    categoryId: null,
    tagIds: [],
    courseIds: [],
  });

  beforeAll(async () => {
    await db.initialize();
    await db.query('CREATE SCHEMA ' + schema);
    await db.query(`
      CREATE TABLE users (id bigint PRIMARY KEY,name text NOT NULL,role int NOT NULL);
      CREATE TABLE courses (id bigint PRIMARY KEY,title text,slug text,thumbnail text,status smallint,deleted_at timestamp);
      CREATE TABLE notifications (
        id uuid PRIMARY KEY,type varchar NOT NULL,title varchar,body text,data json,notifiable_type varchar NOT NULL,
        notifiable_id bigint NOT NULL,is_read boolean NOT NULL DEFAULT false,read_at timestamp,action_url text,entity_type varchar,entity_id bigint,
        created_at timestamp,updated_at timestamp
      );
      INSERT INTO users VALUES(1,'Admin',1),(2,'Instructor',2),(3,'Other',2),(4,'Learner',3);
      INSERT INTO courses VALUES(90,'English for beginners','english',NULL,5,NULL),(91,'Draft course','draft',NULL,1,NULL);
    `);
    await db.query(readFileSync('src/database/migrate/031_blog.sql', 'utf8'));
    // Reapplying the migration should preserve tables and constraints.
    await db.query(readFileSync('src/database/migrate/031_blog.sql', 'utf8'));
    const module = await Test.createTestingModule({
      imports: [CqrsModule.forRoot()],
      controllers: [
        BlogAdminController,
        BlogStudioController,
        PublicBlogController,
      ],
      providers: [
        BlogReadRepository,
        BlogWriteRepository,
        BlogCommandHandler,
        BlogQueryHandler,
        { provide: DataSource, useValue: db },
        {
          provide: ConfigService,
          useValue: new ConfigService({ JWT_SECRET: 'blog-test' }),
        },
        { provide: BlogMediaService, useValue: {} },
      ],
    })
      .overrideGuard(JwtAuthGuard)
      .useValue({
        canActivate(context) {
          const req = context.switchToHttp().getRequest();
          const id = Number(req.headers['x-test-actor']);
          if (!roles[id]) return false;
          req.user = { id, role: roles[id] };
          return true;
        },
      })
      .compile();
    app = module.createNestApplication();
    app.useGlobalPipes(
      new ValidationPipe({ whitelist: true, transform: true }),
    );
    app.useGlobalInterceptors(new ResponseInterceptor());
    await app.init();
  }, 15000);

  afterAll(async () => {
    if (app) await app.close();
    if (!db.isInitialized) return;
    try {
      await db.query('DROP SCHEMA IF EXISTS ' + schema + ' CASCADE');
    } finally {
      await db.destroy();
    }
  });

  const http = () => request(app.getHttpServer());
  const work = async (id: number, actor: number) => {
    const result = await auth(http().get(posts + '/' + id), actor).expect(200);
    return result.body.data;
  };
  const create = async (title: string, actor: number) => {
    const result = await auth(http().post(posts), actor)
      .send({ title })
      .expect(201);
    return result.body.data as { id: number; slug: string };
  };
  const action = (
    id: number,
    actor: number,
    post,
    step: string,
    reason?: string,
  ) =>
    auth(http().post(posts + '/' + id + '/actions'), actor).send({
      action: step,
      revisionId: Number(post.revisionId),
      version: post.version,
      reason,
    });

  it('protects studio access and scopes instructor lists', async () => {
    await http().get(posts).expect(403);
    await auth(http().get(posts), student).expect(403);
    await auth(http().get('/blog/admin/stats'), instructor).expect(403);
    const { id } = await create('Bài riêng của giảng viên', instructor);
    await auth(http().get(posts + '/' + id), other).expect(404);
    await auth(http().put(posts + '/' + id), other)
      .send(saveBody(await work(id, instructor), 'Lỗi'))
      .expect(404);
    const list = await auth(http().get(posts), other).expect(200);
    expect(list.body.data.items).toEqual([]);
  });

  it('permanently deletes a never-published draft and its revisions for its author or an admin', async () => {
    for (const actor of [instructor, admin]) {
      const { id } = await create('Draft to delete', instructor);
      const remove = (user: number) =>
        auth(http().post(posts + '/' + id + '/actions'), user).send({
          action: 'deleteDraft',
        });

      await remove(other).expect(404);
      await remove(student).expect(403);
      await remove(actor).expect(200);
      await remove(actor).expect(404);
      await auth(http().get(posts + '/' + id), admin).expect(404);
      expect(
        await db.query('SELECT id FROM blog_posts WHERE id=$1', [id]),
      ).toEqual([]);
      expect(
        await db.query('SELECT id FROM blog_revisions WHERE post_id=$1', [id]),
      ).toEqual([]);
    }
  });

  it('requires submission and a rejection reason, then allows revision while keeping the old article public', async () => {
    const { id, slug } = await create('Draft one', instructor);
    await http().get(article(slug)).expect(404);
    await auth(http().put(posts + '/' + id), instructor)
      .send(saveBody(await work(id, instructor), 'First publication'))
      .expect(200);
    let current = await work(id, instructor);
    await action(id, instructor, current, 'publish').expect(403);
    await action(id, admin, current, 'publish').expect(409);
    await action(id, instructor, current, 'submit').expect(200);
    current = await work(id, instructor);
    await action(id, admin, current, 'deleteDraft').expect(409);
    await auth(http().put(posts + '/' + id), instructor)
      .send(saveBody(current, 'Edit pending'))
      .expect(409);
    await action(id, admin, current, 'reject', '  ').expect(400);
    await action(id, admin, current, 'reject', 'Bổ sung ví dụ').expect(200);
    const notices = await auth(
      http().get('/blog/studio/inbox'),
      instructor,
    ).expect(200);
    expect(notices.body.data).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          body: 'Bổ sung ví dụ',
          type: 'blog.rejected',
        }),
      ]),
    );
    await auth(http().put(posts + '/' + id), instructor)
      .send(saveBody(await work(id, instructor), 'First publication'))
      .expect(200);
    await action(id, instructor, await work(id, instructor), 'submit').expect(
      200,
    );
    await action(id, admin, await work(id, admin), 'publish').expect(200);
    await action(id, instructor, await work(id, instructor), 'draft').expect(
      200,
    );
    await action(id, admin, await work(id, admin), 'deleteDraft').expect(409);
    await auth(http().put(posts + '/' + id), instructor)
      .send(saveBody(await work(id, instructor), 'Second publication'))
      .expect(200);
    await action(id, instructor, await work(id, instructor), 'submit').expect(
      200,
    );
    const old = await http().get(article(slug)).expect(200);
    expect(old.body.data.title).toBe('First publication');
    await action(id, admin, await work(id, admin), 'publish').expect(200);
    const published = await http().get(article(slug)).expect(200);
    expect(published.body.data.title).toBe('Second publication');
    expect((await work(id, admin)).revisions).toHaveLength(2);
  });

  it('publishes admin posts directly and supports search, classifications, courses, featured, stats and archive', async () => {
    const cat = await auth(http().post('/blog/admin/terms/category'), admin)
      .send({ name: 'Kỹ năng đọc' })
      .expect(201);
    const tag = await auth(http().post('/blog/admin/terms/tag'), admin)
      .send({ name: 'Reading' })
      .expect(201);
    const { id, slug } = await create('Practice Reading', admin);
    const state = await work(id, admin);
    const body = {
      ...saveBody(state, 'Practice Reading'),
      categoryId: cat.body.data.id,
      tagIds: [tag.body.data.id],
    };
    await auth(http().put(posts + '/' + id), admin)
      .send({ ...body, courseIds: [91] })
      .expect(400);
    await auth(http().put(posts + '/' + id), admin)
      .send({ ...body, courseIds: [90] })
      .expect(200);
    await action(id, admin, await work(id, admin), 'publish').expect(200);
    await action(id, admin, await work(id, admin), 'feature').expect(200);
    await auth(
      http().delete('/blog/admin/terms/tag/' + tag.body.data.id),
      admin,
    ).expect(409);
    const list = await http()
      .get('/blog/posts')
      .query({
        q: 'Practice',
        category: 'ky-nang-doc',
        tag: 'reading',
        limit: 1,
      })
      .expect(200);
    expect(list.body.data.total).toBe(1);
    const featured = await http().get('/blog/featured').expect(200);
    expect(featured.body.data).toEqual(
      expect.arrayContaining([expect.objectContaining({ slug })]),
    );
    expect(
      (await http().get(article(slug)).expect(200)).body.data.relatedCourses[0]
        .slug,
    ).toBe('english');
    const views = await Promise.all([
      http().post(article(slug) + '/view'),
      http().post(article(slug) + '/view'),
    ]);
    expect(views.every((row) => row.status === 200)).toBe(true);
    expect(views.filter((row) => row.body.data.counted)).toHaveLength(1);
    expect(
      (await auth(http().get('/blog/admin/stats'), admin).expect(200)).body.data
        .views,
    ).toBe('1');
    await action(id, admin, await work(id, admin), 'archive').expect(200);
    await http().get(article(slug)).expect(404);
    await action(id, admin, await work(id, admin), 'restore').expect(200);
    await http().get(article(slug)).expect(200);
    await action(id, admin, await work(id, admin), 'delete').expect(200);
    await http().get(article(slug)).expect(404);
  });

  it('opens a blank draft and uses the first saved title to build its public slug', async () => {
    const created = await auth(http().post(posts), instructor)
      .send({})
      .expect(201);
    const id = created.body.data.id as number;
    const initial = await work(id, instructor);
    expect(initial.title).toBe('');
    await action(id, instructor, initial, 'submit').expect(400);
    await auth(http().put(posts + '/' + id), instructor)
      .send(saveBody(initial, 'Đọc tiếng Anh'))
      .expect(200);
    const edited = await work(id, instructor);
    expect(edited.slug).toMatch(/^doc-tieng-anh-/);
    expect(edited.title).toBe('Đọc tiếng Anh');
    await action(id, instructor, edited, 'submit').expect(200);
    await action(id, admin, await work(id, admin), 'publish').expect(200);
    expect(
      (await http().get(article(edited.slug)).expect(200)).body.data.title,
    ).toBe('Đọc tiếng Anh');
  });

  it('rejects concurrent stale autosaves without overwriting the accepted version', async () => {
    const { id } = await create('Concurrent draft', instructor);
    const first = saveBody(await work(id, instructor), 'First autosave');
    const results = await Promise.all([
      auth(http().put(posts + '/' + id), instructor).send(first),
      auth(http().put(posts + '/' + id), instructor).send({
        ...first,
        title: 'Another tab',
      }),
    ]);
    expect(results.map((row) => row.status).sort()).toEqual([200, 409]);
    expect((await work(id, instructor)).version).toBe(first.version + 1);
  });

  it('rejects unsafe content before persistence', async () => {
    const { id } = await create('Unsafe draft', instructor);
    const draft = await work(id, instructor);
    await auth(http().put(posts + '/' + id), instructor)
      .send({
        ...saveBody(draft, 'Unsafe draft'),
        content: {
          type: 'doc',
          content: [{ type: 'image', attrs: { src: 'javascript:alert(1)' } }],
        },
      })
      .expect(400);
    expect((await work(id, instructor)).version).toBe(draft.version);
  });
});
