import { Injectable, NotFoundException } from '@nestjs/common';
import { DataSource } from 'typeorm';
import { Role } from '@/common/enum/role.enum';
import { BlogListDto, TermKind } from '../application/blog.dto';
import { BlogActor } from './blog-write.repository';
import { CourseStatus } from '@/modules/courses/domain/enum/course-status.enum';

const PUBLIC =
  "p.deleted_at IS NULL AND p.archived_at IS NULL AND r.status='PUBLISHED'";
const STATUS =
  "CASE WHEN p.archived_at IS NOT NULL THEN 'ARCHIVED' ELSE r.status END";
const SUMMARY = `
  p.id::text,p.slug,p.featured,p.views::text,p.published_at AS "publishedAt",
  r.title,r.excerpt,r.cover_url AS "coverUrl",
  GREATEST(1,CEIL(cardinality(regexp_split_to_array(NULLIF(r.plain_text,''),'\\s+'))/220.0))::int AS "readingMinutes",
  jsonb_build_object('id',u.id,'name',u.name) AS author,
  CASE WHEN ct.id IS NOT NULL THEN jsonb_build_object('id',ct.id,'name',ct.name,'slug',ct.slug) END AS category,
  COALESCE((SELECT jsonb_agg(jsonb_build_object('id',t.id,'name',t.name,'slug',t.slug) ORDER BY t.name)
    FROM blog_terms t WHERE t.id=ANY(r.tag_ids)),'[]'::jsonb) AS tags`;
const PUBLIC_SUMMARY = `${SUMMARY},COALESCE(r.reviewed_at,p.published_at) AS "updatedAt"`;
const STUDIO_SUMMARY = `${SUMMARY},p.updated_at AS "updatedAt"`;
const LATEST_ADMIN_EDIT = `(SELECT jsonb_build_object('editorName',e.editor_name,'editedAt',e.created_at)
  FROM blog_admin_edits e WHERE e.post_id=p.id ORDER BY e.id DESC LIMIT 1) AS "latestAdminEdit"`;
const JOINS =
  ' JOIN users u ON u.id=p.author_id LEFT JOIN blog_terms ct ON ct.id=r.category_id ';

@Injectable()
export class BlogReadRepository {
  constructor(private readonly db: DataSource) {}

  async list(filters: BlogListDto, actor?: BlogActor) {
    const params: unknown[] = [];
    const add = (value: unknown) => '$' + params.push(value);
    const where = [actor ? 'p.deleted_at IS NULL' : PUBLIC];
    const from =
      'FROM blog_posts p JOIN blog_revisions r ON r.id=p.' +
      (actor ? 'working_revision_id' : 'published_revision_id') +
      JOINS;
    if (actor && actor.role !== Role.ADMIN)
      where.push('p.author_id=' + add(actor.id));
    if (actor && filters.status) where.push(STATUS + '=' + add(filters.status));
    if (filters.category) where.push('ct.slug=' + add(filters.category));
    if (filters.tag)
      where.push(
        'EXISTS(SELECT 1 FROM blog_terms t WHERE t.id=ANY(r.tag_ids) AND t.slug=' +
          add(filters.tag) +
          ')',
      );
    if (filters.q?.trim()) {
      const query = add(filters.q.trim());
      where.push(`(strpos(lower(r.title),lower(${query}))>0 OR strpos(lower(r.excerpt),lower(${query}))>0
        OR strpos(lower(r.plain_text),lower(${query}))>0)`);
    }
    const condition = from + ' WHERE ' + where.join(' AND ');
    const page = filters.page ?? 1;
    const limit = filters.limit ?? 12;
    const select = actor
      ? `${STUDIO_SUMMARY},${LATEST_ADMIN_EDIT},${STATUS} AS status,r.revision,r.rejection_reason AS "rejectionReason",
      (p.published_revision_id IS NOT NULL AND p.archived_at IS NULL) AS "isPublic"`
      : PUBLIC_SUMMARY;
    const order = actor
      ? 'p.updated_at DESC,p.id DESC'
      : 'p.published_at DESC,p.id DESC';
    const [items, [count]] = await Promise.all([
      this.db.query(
        `SELECT ${select} ${condition} ORDER BY ${order} LIMIT $${params.length + 1} OFFSET $${params.length + 2}`,
        [...params, limit, (page - 1) * limit],
      ),
      this.db.query('SELECT count(*)::int AS total ' + condition, params),
    ]);
    return { items, page, limit, total: count.total };
  }

  featured() {
    return this.db
      .query(`SELECT ${PUBLIC_SUMMARY} FROM blog_posts p JOIN blog_revisions r ON r.id=p.published_revision_id
      ${JOINS} WHERE ${PUBLIC} AND p.featured ORDER BY p.published_at DESC,p.id DESC LIMIT 4`);
  }

  async article(slug: string) {
    const [article] = await this.db.query(
      `SELECT ${PUBLIC_SUMMARY},r.content,r.seo_title AS "seoTitle",r.seo_description AS "seoDescription",
        r.category_id AS "categoryId",r.tag_ids AS "tagIds",r.course_ids AS "courseIds"
       FROM blog_posts p JOIN blog_revisions r ON r.id=p.published_revision_id ${JOINS}
       WHERE ${PUBLIC} AND p.slug=$1`,
      [slug],
    );
    if (!article)
      throw new NotFoundException('Bài viết này không còn công khai.');
    const { categoryId, tagIds, courseIds, ...fields } = article;
    const [relatedPosts, relatedCourses] = await Promise.all([
      this.db.query(
        `SELECT ${PUBLIC_SUMMARY} FROM blog_posts p JOIN blog_revisions r ON r.id=p.published_revision_id ${JOINS}
         WHERE ${PUBLIC} AND p.id<>$1 AND (r.category_id=$2 OR r.tag_ids && $3::bigint[])
         ORDER BY (r.category_id=$2) DESC NULLS LAST,p.published_at DESC,p.id DESC LIMIT 3`,
        [article.id, categoryId, tagIds],
      ),
      this.courses(undefined, courseIds),
    ]);
    return { ...fields, relatedPosts, relatedCourses };
  }

  async work(actor: BlogActor, id: number) {
    const [post] = await this.db.query(
      `SELECT ${STUDIO_SUMMARY},${LATEST_ADMIN_EDIT},${STATUS} AS status,r.id::text AS "revisionId",r.revision,r.version,r.content,
        r.seo_title AS "seoTitle",r.seo_description AS "seoDescription",r.category_id::text AS "categoryId",
        r.tag_ids AS "tagIds",r.course_ids AS "courseIds",r.rejection_reason AS "rejectionReason",
        ($2 AND u.role=${Role.INSTRUCTOR}) AS "requiresEditReason",
        (r.editor_role=1 OR r.status='PENDING_REVIEW') AS "canPublish",
        (p.published_revision_id IS NOT NULL AND p.archived_at IS NULL) AS "isPublic"
       FROM blog_posts p JOIN blog_revisions r ON r.id=p.working_revision_id ${JOINS}
       WHERE p.id=$1 AND p.deleted_at IS NULL AND ($2 OR p.author_id=$3)`,
      [id, actor.role === Role.ADMIN, actor.id],
    );
    if (!post) throw new NotFoundException('Không tìm thấy bài viết.');
    const [revisions, adminEdits, relatedCourses] = await Promise.all([
      this.db.query(
        `SELECT id::text,revision,status,title,rejection_reason AS "rejectionReason",submitted_at AS "submittedAt",
        reviewed_at AS "reviewedAt",updated_at AS "updatedAt"
       FROM blog_revisions WHERE post_id=$1 ORDER BY revision DESC`,
        [id],
      ),
      this.db.query(
        `SELECT e.id::text,e.editor_id::text AS "editorId",e.editor_name AS "editorName",e.reason,
        e.changed_fields AS "changedFields",e.created_at AS "editedAt",e.revision_version AS version,r.revision
       FROM blog_admin_edits e JOIN blog_revisions r ON r.id=e.revision_id
       WHERE e.post_id=$1 ORDER BY e.id DESC`,
        [id],
      ),
      this.courses(undefined, post.courseIds),
    ]);
    return {
      ...post,
      revisions,
      adminEdits,
      relatedCourses,
    };
  }

  async view(slug: string, visitorHash: string) {
    const [result] = await this.db.query(
      `WITH post AS (
          SELECT p.id FROM blog_posts p JOIN blog_revisions r ON r.id=p.published_revision_id WHERE ${PUBLIC} AND p.slug=$1
        ), inserted AS (
          INSERT INTO blog_post_views(post_id,visitor_hash,viewed_on)
          SELECT id,$2,(CURRENT_TIMESTAMP AT TIME ZONE 'UTC')::date FROM post ON CONFLICT DO NOTHING RETURNING post_id
        ), counted AS (
          UPDATE blog_posts SET views=views+1 FROM inserted WHERE id=inserted.post_id RETURNING views
        ) SELECT views::text FROM counted`,
      [slug, visitorHash],
    );
    return { counted: !!result, views: result?.views };
  }

  terms(kind?: TermKind) {
    return this.db.query(
      'SELECT id::text,kind,name,slug FROM blog_terms WHERE ($1::text IS NULL OR kind=$1) ORDER BY kind,name,id',
      [kind ?? null],
    );
  }

  adminTerms() {
    return this.db.query(`
      WITH category_usage AS (
        SELECT r.category_id, count(*)::int AS total
        FROM blog_posts p JOIN blog_revisions r ON r.id=p.working_revision_id
        WHERE p.deleted_at IS NULL AND r.category_id IS NOT NULL
        GROUP BY r.category_id
      )
      SELECT t.id::text,t.kind,t.name,t.slug,COALESCE(c.total,0) AS "postCount"
      FROM blog_terms t LEFT JOIN category_usage c ON c.category_id=t.id
      ORDER BY t.kind,t.name,t.id
    `);
  }

  courses(query?: string, ids?: string[]) {
    if (!query && !ids?.length) return Promise.resolve([]);
    if (ids) {
      return this.db.query(
        `SELECT id::text,title,slug,thumbnail FROM courses WHERE deleted_at IS NULL AND status=$1
          AND id=ANY($2::bigint[]) ORDER BY array_position($2::bigint[],id)`,
        [CourseStatus.PUBLISHED, ids],
      );
    }
    return this.db.query(
      `SELECT id::text,title,slug,thumbnail FROM courses WHERE deleted_at IS NULL AND status=$1
       AND strpos(lower(title),lower($2))>0 ORDER BY title,id LIMIT 12`,
      [CourseStatus.PUBLISHED, query?.trim()],
    );
  }

  async stats() {
    const [[totals], statuses, views] = await Promise.all([
      this.db.query(`SELECT count(*)::int AS posts,
        count(*) FILTER(WHERE published_revision_id IS NOT NULL AND archived_at IS NULL)::int AS published,
        count(*) FILTER(WHERE featured AND archived_at IS NULL)::int AS featured,
        COALESCE(sum(views),0)::text AS views FROM blog_posts WHERE deleted_at IS NULL`),
      this.db.query(`SELECT ${STATUS} AS status,count(*)::int AS total
        FROM blog_posts p JOIN blog_revisions r ON r.id=p.working_revision_id WHERE p.deleted_at IS NULL GROUP BY 1`),
      this.db.query(`SELECT d.day::date::text AS date, count(p.id)::int AS views
        FROM generate_series((CURRENT_TIMESTAMP AT TIME ZONE 'UTC')::date-13,
          (CURRENT_TIMESTAMP AT TIME ZONE 'UTC')::date,INTERVAL '1 day') d(day)
        LEFT JOIN blog_post_views v ON v.viewed_on=d.day::date
        LEFT JOIN blog_posts p ON p.id=v.post_id AND p.deleted_at IS NULL GROUP BY d.day ORDER BY d.day`),
    ]);
    return { ...totals, statuses, dailyViews: views };
  }

  inbox(actor: BlogActor) {
    return this.db.query(
      `SELECT id,type,title,body,data,action_url AS "actionUrl",is_read AS "isRead",created_at AS "createdAt"
      FROM notifications WHERE notifiable_id=$1 AND entity_type='blog' ORDER BY created_at DESC LIMIT 30`,
      [actor.id],
    );
  }
}
