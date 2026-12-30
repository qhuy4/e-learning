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
import { BlogStatsRepository } from './infrastructure/blog-stats.repository';
import { BlogWriteRepository } from './infrastructure/blog-write.repository';
import { NotificationsGateway } from '@/modules/notifications/presentation/notifications.gateway';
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
    await db.query(
      readFileSync(
        'src/database/migrate/034_blog_admin_edit_history.sql',
        'utf8',
      ),
    );
    await db.query(
      readFileSync(
        'src/database/migrate/034_blog_admin_edit_history.sql',
        'utf8',
      ),
    );
    const module = await Test.createTestingModule({
      imports: [CqrsModule.forRoot()],
      controllers: [
        BlogAdminController,
        BlogStudioController,
        PublicBlogController,
      ],
      providers: [
        BlogReadRepository,
        BlogStatsRepository,
        BlogWriteRepository,
        BlogCommandHandler,
        BlogQueryHandler,
        { provide: DataSource, useValue: db },
        {
          provide: ConfigService,
          useValue: new ConfigService({ JWT_SECRET: 'blog-test' }),
        },
        { provide: BlogMediaService, useValue: {} },
        // BlogWriteRepository đẩy realtime qua gateway sau commit; test không
        // cần WebSocket thật nên mock pushToUser rỗng.
        { provide: NotificationsGateway, useValue: { pushToUser: () => {} } },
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

  it('audits Admin edits to an instructor post once per save and keeps editorial data private', async () => {
    const title = 'Tracked instructor post';
    const { id, slug } = await create(title, instructor);
    const edit = (user: number, data: Record<string, unknown>) =>
      auth(http().put(posts + '/' + id), user).send(data);
    await edit(instructor, saveBody(await work(id, instructor), title)).expect(
      200,
    );
    await action(id, instructor, await work(id, instructor), 'submit').expect(
      200,
    );

    const pending = await work(id, admin);
    expect(pending.requiresEditReason).toBe(true);
    expect((await work(id, instructor)).requiresEditReason).toBe(false);
    const firstBody = {
      ...saveBody(pending, title),
      excerpt: 'Updated by the editor',
    };
    await edit(admin, firstBody).expect(400);
    await edit(admin, { ...firstBody, editReason: '   ' }).expect(400);
    await edit(instructor, firstBody).expect(409);
    expect((await work(id, admin)).adminEdits).toEqual([]);

    const reason = 'Làm rõ nội dung mở đầu';
    const attempts = await Promise.all([
      edit(admin, { ...firstBody, editReason: `  ${reason}  ` }),
      edit(admin, { ...firstBody, editReason: `  ${reason}  ` }),
    ]);
    expect(attempts.map((row) => row.status).sort()).toEqual([200, 409]);
    const accepted = attempts.find((row) => row.status === 200)!.body.data;
    expect(accepted.adminEdit).toMatchObject({
      editorId: String(admin),
      editorName: 'Admin',
      reason,
      revision: 1,
      version: accepted.version,
      changedFields: ['excerpt'],
    });

    const noop = await edit(admin, {
      ...firstBody,
      version: accepted.version,
      editReason: reason,
    }).expect(200);
    expect(noop.body.data).toEqual({ version: accepted.version });
    const ownerView = await work(id, instructor);
    expect(ownerView.author).toEqual({ id: instructor, name: 'Instructor' });
    expect(ownerView.status).toBe('PENDING_REVIEW');
    expect(ownerView.adminEdits).toEqual([accepted.adminEdit]);
    expect((await work(id, admin)).adminEdits).toEqual(ownerView.adminEdits);
    await auth(http().get(posts + '/' + id), other).expect(404);
    for (const user of [admin, instructor]) {
      const list = await auth(
        http().get(posts).query({ q: title }),
        user,
      ).expect(200);
      const latest = list.body.data.items[0].latestAdminEdit;
      expect(latest.editorName).toBe('Admin');
      expect(Date.parse(latest.editedAt)).toBe(
        Date.parse(accepted.adminEdit.editedAt),
      );
    }

    const inbox = '/blog/studio/inbox';
    const notesFor = async (user: number) =>
      (await auth(http().get(inbox), user).expect(200)).body.data.filter(
        (note) => note.type === 'blog.edited' && note.data.postId === id,
      );
    const notices = await notesFor(instructor);
    expect(notices).toHaveLength(1);
    expect(notices[0]).toMatchObject({
      actionUrl: '/blog/' + id,
      isRead: false,
      data: { editId: accepted.adminEdit.id },
    });
    expect(notices[0].body).toContain(reason);
    expect(await notesFor(other)).toEqual([]);
    await auth(
      http().patch(inbox + '/' + notices[0].id + '/read'),
      other,
    ).expect(404);
    await auth(
      http().patch(inbox + '/' + notices[0].id + '/read'),
      instructor,
    ).expect(200);
    expect((await notesFor(instructor))[0].isRead).toBe(true);
    expect((await work(id, instructor)).adminEdits).toEqual([
      accepted.adminEdit,
    ]);

    await action(id, admin, await work(id, admin), 'publish').expect(200);
    const published = (await http().get(article(slug)).expect(200)).body.data;
    expect(published).toMatchObject({
      author: { id: instructor, name: 'Instructor' },
      excerpt: firstBody.excerpt,
    });
    expect(published.updatedAt).toBe(published.publishedAt);
    expect(published).not.toHaveProperty('latestAdminEdit');
    expect(published).not.toHaveProperty('adminEdits');
    await action(id, admin, await work(id, admin), 'draft').expect(200);
    const revisedTitle = 'Tracked instructor post revised';
    await edit(admin, {
      ...saveBody(await work(id, admin), revisedTitle),
      editReason: 'Cập nhật ví dụ',
    }).expect(200);
    const stillPublished = (await http().get(article(slug)).expect(200)).body
      .data;
    expect(stillPublished.title).toBe(title);
    expect(stillPublished.updatedAt).toBe(published.updatedAt);

    await action(id, admin, await work(id, admin), 'publish').expect(200);
    const revised = (await http().get(article(slug)).expect(200)).body.data;
    expect(revised.title).toBe(revisedTitle);
    expect(revised.author).toEqual(published.author);
    expect(revised.publishedAt).toBe(published.publishedAt);
    expect(Date.parse(revised.updatedAt)).toBeGreaterThan(
      Date.parse(published.updatedAt),
    );
    await action(id, admin, await work(id, admin), 'feature').expect(200);
    expect(
      (await http().get(article(slug)).expect(200)).body.data.updatedAt,
    ).toBe(revised.updatedAt);
    const history = (await work(id, instructor)).adminEdits;
    expect(history.map(({ revision, reason }) => [revision, reason])).toEqual([
      [2, 'Cập nhật ví dụ'],
      [1, 'Làm rõ nội dung mở đầu'],
    ]);
    expect(await notesFor(instructor)).toHaveLength(2);
  });

  it('rolls back the Admin edit and history if the author notification cannot be stored', async () => {
    const title = 'Draft with a failed notification';
    const { id } = await create(title, instructor);
    const initial = await work(id, admin);
    await db.query(`ALTER TABLE notifications ADD CONSTRAINT test_no_blog_edits CHECK (type <> 'blog.edited') NOT VALID`);
    try {
      await auth(http().put(posts + '/' + id), admin)
        .send({ ...saveBody(initial, title), editReason: 'Bổ sung nội dung' })
        .expect(500);
    } finally {
      await db.query('ALTER TABLE notifications DROP CONSTRAINT test_no_blog_edits');
    }
    const after = await work(id, admin);
    expect(after.version).toBe(initial.version);
    expect(after.excerpt).toBe(initial.excerpt);
    expect(after.adminEdits).toEqual([]);
  });

  it('reports current statuses and dated Blog activity within the authenticated scope', async () => {
    const stats = '/blog/studio/stats';
    const inJuly = { range: 'custom', from: '2025-07-05', to: '2025-07-07' };
    const insert = async (
      author: number,
      title: string,
      created: string,
      published: string | null,
      views: number,
      visibility?: 'archived' | 'deleted',
    ) =>
      db.transaction(async (manager) => {
        const [{ id }] = await manager.query(
          `INSERT INTO blog_posts(author_id,slug,created_at,published_at,views,archived_at,deleted_at)
         VALUES($1,$2,$3,$4,99,CASE WHEN $5='archived' THEN now() END,CASE WHEN $5='deleted' THEN now() END)
         RETURNING id`,
          [author, title, created, published, visibility ?? null],
        );
        const [revision] = await manager.query(
          `INSERT INTO blog_revisions(post_id,revision,title,status,editor_role) VALUES($1,1,$2,$3,2) RETURNING id`,
          [id, title, published ? 'PUBLISHED' : 'DRAFT'],
        );
        await manager.query(
          'UPDATE blog_posts SET working_revision_id=$2,published_revision_id=$3 WHERE id=$1',
          [id, revision.id, published ? revision.id : null],
        );
        await manager.query(
          `INSERT INTO blog_post_views(post_id,visitor_hash,viewed_on)
         SELECT $1,lpad(n::text,64,'0'),'2025-07-05'::date FROM generate_series(1,$2::int) AS n`,
          [id, views],
        );
        return String(id);
      });

    const featured = await insert(
      instructor,
      'stats-before-midnight',
      '2025-07-04T16:59:59Z',
      '2025-07-04T17:00:00Z',
      2,
    );
    await insert(
      instructor,
      'stats-at-midnight',
      '2025-07-04T17:00:00Z',
      null,
      0,
    );
    const archived = await insert(
      instructor,
      'stats-archived',
      '2025-07-06T02:00:00Z',
      '2025-07-07T16:59:59Z',
      1,
      'archived',
    );
    await insert(
      instructor,
      'stats-deleted',
      '2025-07-05T02:00:00Z',
      '2025-07-06T04:00:00Z',
      12,
      'deleted',
    );
    await db.query(
      `INSERT INTO blog_post_views(post_id,visitor_hash,viewed_on) VALUES ($1,repeat('a',64),'2025-07-08')`,
      [featured],
    );
    for (const views of [3, 4, 5, 6, 7, 8]) {
      await insert(
        other,
        `stats-other-${views}`,
        '2025-07-05T02:00:00Z',
        '2025-07-06T04:00:00Z',
        views,
      );
    }

    const mine = (
      await auth(
        http()
          .get(stats)
          .query({ ...inJuly, authorId: other }),
        instructor,
      ).expect(200)
    ).body.data;
    expect(mine.views).toBe('3');
    expect(mine.topPosts.map(({ id }) => id)).toEqual([featured, archived]);
    expect(mine.activity).toEqual([
      { date: '2025-07-05', endDate: '2025-07-05', created: 1, published: 1 },
      { date: '2025-07-06', endDate: '2025-07-06', created: 1, published: 0 },
      { date: '2025-07-07', endDate: '2025-07-07', created: 0, published: 1 },
    ]);
    expect(mine.statuses).toContainEqual({ status: 'ARCHIVED', total: 1 });

    const empty = (
      await auth(
        http()
          .get(stats)
          .query({ ...inJuly, from: '2025-07-01', to: '2025-07-01' }),
        instructor,
      ).expect(200)
    ).body.data;
    expect(empty.statuses).toEqual(mine.statuses);
    expect(empty.posts).toBe(mine.posts);
    expect(empty.views).toBe('0');
    expect(empty.topPosts).toEqual([]);
    expect(empty.activity).toEqual([
      { date: '2025-07-01', endDate: '2025-07-01', created: 0, published: 0 },
    ]);

    const all = (await auth(http().get(stats).query(inJuly), admin).expect(200))
      .body.data;
    expect(all.posts).toBeGreaterThan(mine.posts);
    expect(all.views).toBe('36');
    expect(all.topPosts.map(({ views }) => views)).toEqual([
      '8',
      '7',
      '6',
      '5',
      '4',
    ]);
    expect(
      all.activity.map(({ created, published }) => [created, published]),
    ).toEqual([
      [7, 1],
      [1, 6],
      [0, 1],
    ]);
    const defaults = (await auth(http().get(stats), instructor).expect(200))
      .body.data;
    expect(defaults.activity).toHaveLength(30);

    const monthly = (
      await auth(
        http()
          .get(stats)
          .query({ ...inJuly, from: '2024-12-30', to: '2025-07-06' }),
        instructor,
      ).expect(200)
    ).body.data;
    expect(monthly.period.granularity).toBe('month');
    expect(monthly.activity[0]).toEqual({
      date: '2024-12-30',
      endDate: '2024-12-31',
      created: 0,
      published: 0,
    });
    expect(monthly.activity.at(-1)).toEqual({
      date: '2025-07-01',
      endDate: '2025-07-06',
      created: 3,
      published: 1,
    });
    await auth(
      http()
        .get(stats)
        .query({ ...inJuly, to: '2025-07-04' }),
      instructor,
    ).expect(400);
    await auth(http().get(stats).query({ range: 'all' }), instructor).expect(
      400,
    );
    await auth(http().get(stats), student).expect(403);
  });
});
