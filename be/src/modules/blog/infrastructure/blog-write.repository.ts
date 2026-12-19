import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { DataSource, EntityManager } from 'typeorm';
import { randomUUID } from 'node:crypto';
import { Role } from '@/common/enum/role.enum';
import { BlogActionDto, SaveBlogDto, TermKind } from '../application/blog.dto';
import { safeBlogUrl, validateBlogContent } from '../domain/blog-content';
import { blogPostSlug, blogSlug } from '../domain/blog-slug';
import { NotificationsGateway } from '@/modules/notifications/presentation/notifications.gateway';

/** Payload realtime khớp RealtimeNotificationPayload phía FE. */
interface BlogRealtimeNotice {
  id: string;
  userId: number;
  type: string;
  title: string;
  body: string;
  data: Record<string, unknown>;
  actionUrl: string;
  entityType: string;
  entityId: number;
  createdAt: Date | string;
  isRead: boolean;
}

export interface BlogActor {
  id: number;
  role: Role;
}

interface WorkRow {
  id: string;
  slug: string;
  author_id: string;
  author_role: Role;
  archived_at: Date | null;
  published_revision_id: string | null;
  working_revision_id: string;
  version: number;
  status: string;
  title: string;
  plain_text: string;
  revision: number;
  editor_role: Role;
}

const EDIT_COMPARISONS = `array_remove(ARRAY[
  CASE WHEN title IS DISTINCT FROM $2::text THEN 'title' END,
  CASE WHEN excerpt IS DISTINCT FROM $3::text THEN 'excerpt' END,
  CASE WHEN cover_url IS DISTINCT FROM $4::text THEN 'coverUrl' END,
  CASE WHEN seo_title IS DISTINCT FROM $5::text OR seo_description IS DISTINCT FROM $6::text THEN 'seo' END,
  CASE WHEN content IS DISTINCT FROM $7::jsonb THEN 'content' END,
  CASE WHEN category_id IS DISTINCT FROM $9::bigint THEN 'category' END,
  CASE WHEN tag_ids IS DISTINCT FROM $10::bigint[] THEN 'tags' END,
  CASE WHEN course_ids IS DISTINCT FROM $11::bigint[] THEN 'courses' END
],NULL)`;

const NOTICE_TITLES = {
  approved: 'Bài Blog đã được duyệt',
  rejected: 'Bài Blog cần chỉnh sửa',
  edited: 'Admin đã chỉnh sửa bài viết',
};

@Injectable()
export class BlogWriteRepository {
  constructor(
    private readonly db: DataSource,
    private readonly gateway: NotificationsGateway,
  ) {}

  /** Đẩy realtime SAU khi transaction commit (không nằm trong transaction). */
  private pushRealtime(notices: BlogRealtimeNotice[]) {
    for (const n of notices) {
      try {
        this.gateway.pushToUser(n.userId, {
          event: 'notification.created',
          payload: {
            id: n.id,
            type: n.type,
            title: n.title,
            body: n.body,
            data: n.data,
            actionUrl: n.actionUrl,
            entityType: n.entityType,
            entityId: n.entityId,
            createdAt: n.createdAt,
            isRead: n.isRead,
          },
        });
      } catch {
        // realtime chỉ là side-effect, không được làm hỏng luồng chính
      }
    }
  }

  create(actor: BlogActor, rawTitle = '') {
    const title = rawTitle?.trim() ?? '';
    return this.db.transaction(async (manager) => {
      const [post] = await manager.query(
        'INSERT INTO blog_posts(author_id,slug) VALUES($1,$2) RETURNING id,slug',
        [actor.id, blogPostSlug(title)],
      );
      const [revision] = await manager.query(
        'INSERT INTO blog_revisions(post_id,revision,title,editor_role) VALUES($1,1,$2,$3) RETURNING id',
        [post.id, title, actor.role],
      );
      await manager.query(
        'UPDATE blog_posts SET working_revision_id=$2 WHERE id=$1',
        [post.id, revision.id],
      );
      return { id: Number(post.id), slug: post.slug };
    });
  }

  async save(actor: BlogActor, id: number, dto: SaveBlogDto) {
    const { content, text } = validateBlogContent(dto.content);
    const coverUrl = dto.coverUrl ? safeBlogUrl(dto.coverUrl) : null;
    const title = dto.title.trim();
    const realtime: BlogRealtimeNotice[] = [];
    const result = await this.db.transaction(async (manager) => {
      const work = await this.lockWork(manager, actor, id);
      this.expectVersion(work, dto);
      const auditEdit =
        actor.role === Role.ADMIN && work.author_role === Role.INSTRUCTOR;
      const editable =
        ['DRAFT', 'REJECTED'].includes(work.status) ||
        (auditEdit && work.status === 'PENDING_REVIEW');
      if (work.archived_at || !editable) {
        throw new ConflictException(
          'Bài viết đang ở trạng thái không thể chỉnh sửa.',
        );
      }
      const reason = dto.editReason?.trim();
      if (auditEdit && !reason) {
        throw new BadRequestException(
          'Nhập lý do chỉnh sửa bài viết của giảng viên.',
        );
      }
      const tagIds = [...new Set(dto.tagIds)];
      const courseIds = [...new Set(dto.courseIds)];
      await this.validateReferences(
        manager,
        dto.categoryId ?? null,
        tagIds,
        courseIds,
      );
      const [next] = await manager.query(
        `WITH changes AS (
           SELECT id,CASE WHEN $13::boolean THEN ${EDIT_COMPARISONS} END AS fields
           FROM blog_revisions WHERE id=$1
         ), saved AS (
           UPDATE blog_revisions AS r SET title=$2,excerpt=$3,cover_url=$4,seo_title=$5,
             seo_description=$6,content=$7::jsonb,plain_text=$8,category_id=$9,tag_ids=$10,
             course_ids=$11,editor_role=$12,version=r.version+1,updated_at=now()
           FROM changes WHERE r.id=changes.id AND (NOT $13::boolean OR cardinality(changes.fields)>0)
           RETURNING r.version,changes.fields
         ) SELECT version,fields FROM saved`,
        [
          work.working_revision_id,
          title,
          dto.excerpt.trim(),
          coverUrl,
          dto.seoTitle.trim(),
          dto.seoDescription.trim(),
          JSON.stringify(content),
          text,
          dto.categoryId ?? null,
          tagIds,
          courseIds,
          actor.role,
          auditEdit,
        ],
      );
      if (!next) return { version: work.version };
      await manager.query(
        'UPDATE blog_posts SET slug=$2,updated_at=now() WHERE id=$1',
        [
          id,
          !work.published_revision_id && !work.title && title
            ? blogPostSlug(title)
            : work.slug,
        ],
      );
      if (!auditEdit) return { version: next.version };

      const [adminEdit] = await manager.query(
        `INSERT INTO blog_admin_edits (post_id,revision_id,revision_version,editor_id,editor_name,reason,changed_fields)
         SELECT $1,$2,$3,u.id,u.name,$5,$6 FROM users u WHERE u.id=$4
         RETURNING id::text,editor_id::text AS "editorId",editor_name AS "editorName",reason,
           changed_fields AS "changedFields",created_at AS "editedAt",revision_version AS version`,
        [
          id,
          work.working_revision_id,
          next.version,
          actor.id,
          reason,
          next.fields,
        ],
      );
      if (!adminEdit) throw new ForbiddenException();
      await this.notify(
        manager,
        work,
        'edited',
        `${adminEdit.editorName} đã chỉnh sửa bài “${title || 'Bài chưa đặt tên'}”.\n${reason}`,
        { editId: adminEdit.id },
        realtime,
      );
      return {
        version: next.version,
        adminEdit: { ...adminEdit, revision: work.revision },
      };
    });
    this.pushRealtime(realtime);
    return result;
  }

  async action(actor: BlogActor, id: number, dto: BlogActionDto) {
    const realtime: BlogRealtimeNotice[] = [];
    const result = await this.db.transaction(async (manager) => {
      const work = await this.lockWork(manager, actor, id);
      const admin = actor.role === Role.ADMIN;
      if (
        ['publish', 'reject', 'feature', 'unfeature'].includes(dto.action) &&
        !admin
      )
        throw new ForbiddenException();
      if (dto.action === 'deleteDraft') {
        if (
          work.status !== 'DRAFT' ||
          work.published_revision_id ||
          work.archived_at
        ) {
          throw new ConflictException(
            'Chỉ có thể xóa vĩnh viễn bản nháp chưa từng xuất bản.',
          );
        }
        await manager.query('DELETE FROM blog_posts WHERE id=$1', [id]);
        return { id };
      }
      if (dto.action === 'delete') {
        if (
          !admin &&
          (work.published_revision_id || work.status === 'PENDING_REVIEW')
        )
          throw new ForbiddenException();
        await manager.query(
          'UPDATE blog_posts SET deleted_at=now(),updated_at=now() WHERE id=$1',
          [id],
        );
        return { id };
      }
      if (dto.action === 'restore') {
        if (!work.archived_at)
          throw new ConflictException('Bài viết chưa được lưu trữ.');
        await manager.query(
          'UPDATE blog_posts SET archived_at=NULL,updated_at=now() WHERE id=$1',
          [id],
        );
        return { id };
      }
      if (work.archived_at)
        throw new ConflictException('Khôi phục bài viết trước khi thao tác.');
      if (dto.action === 'archive') {
        if (work.status === 'PENDING_REVIEW')
          throw new ConflictException('Bài đang chờ duyệt.');
        await manager.query(
          'UPDATE blog_posts SET archived_at=now(),featured=false,updated_at=now() WHERE id=$1',
          [id],
        );
        return { id };
      }
      if (dto.action === 'feature' || dto.action === 'unfeature') {
        if (!work.published_revision_id)
          throw new ConflictException('Bài phải được xuất bản trước.');
        await manager.query(
          'UPDATE blog_posts SET featured=$2,updated_at=now() WHERE id=$1',
          [id, dto.action === 'feature'],
        );
        return { id };
      }

      this.expectVersion(work, dto);
      switch (dto.action) {
        case 'draft': {
          if (work.status !== 'PUBLISHED')
            throw new ConflictException('Đã có phiên bản đang xử lý.');
          const [revision] = await manager.query(
            `INSERT INTO blog_revisions (post_id,revision,title,excerpt,cover_url,seo_title,seo_description,
                 content,plain_text,category_id,tag_ids,course_ids,editor_role)
             SELECT post_id,revision+1,title,excerpt,cover_url,seo_title,seo_description,
                 content,plain_text,category_id,tag_ids,course_ids,$2 FROM blog_revisions WHERE id=$1
             RETURNING id`,
            [work.working_revision_id, actor.role],
          );
          await manager.query(
            'UPDATE blog_posts SET working_revision_id=$2,updated_at=now() WHERE id=$1',
            [id, revision.id],
          );
          break;
        }
        case 'submit':
          if (admin || !['DRAFT', 'REJECTED'].includes(work.status))
            throw new ConflictException('Phiên bản này không thể gửi duyệt.');
          this.requireContent(work);
          await manager.query(
            `UPDATE blog_revisions SET status='PENDING_REVIEW',submitted_at=now(),rejection_reason=NULL,reviewed_at=NULL,
               reviewed_by=NULL,version=version+1,updated_at=now() WHERE id=$1`,
            [work.working_revision_id],
          );
          break;
        case 'publish':
          if (!['DRAFT', 'REJECTED', 'PENDING_REVIEW'].includes(work.status))
            throw new ConflictException('Phiên bản đã xuất bản.');
          if (
            work.status !== 'PENDING_REVIEW' &&
            work.editor_role !== Role.ADMIN
          ) {
            throw new ConflictException(
              'Giảng viên phải gửi phiên bản này để quản trị viên duyệt.',
            );
          }
          this.requireContent(work);
          await manager.query(
            `UPDATE blog_revisions SET status='PUBLISHED',reviewed_at=now(),reviewed_by=$2,rejection_reason=NULL,
               version=version+1,updated_at=now() WHERE id=$1`,
            [work.working_revision_id, actor.id],
          );
          await manager.query(
            `UPDATE blog_posts SET published_revision_id=$2,published_at=COALESCE(published_at,now()),updated_at=now() WHERE id=$1`,
            [id, work.working_revision_id],
          );
          if (work.status === 'PENDING_REVIEW')
            await this.notify(manager, work, 'approved', undefined, undefined, realtime);
          break;
        case 'reject': {
          if (work.status !== 'PENDING_REVIEW')
            throw new ConflictException('Bài chưa được gửi duyệt.');
          const reason = dto.reason?.trim();
          if (!reason) throw new BadRequestException('Nhập lý do từ chối.');
          await manager.query(
            `UPDATE blog_revisions SET status='REJECTED',rejection_reason=$2,reviewed_at=now(),
               reviewed_by=$3,version=version+1,updated_at=now() WHERE id=$1`,
            [work.working_revision_id, reason, actor.id],
          );
          await this.notify(manager, work, 'rejected', reason, undefined, realtime);
          break;
        }
      }
      await manager.query(
        'UPDATE blog_posts SET updated_at=now() WHERE id=$1',
        [id],
      );
      return { id };
    });
    this.pushRealtime(realtime);
    return result;
  }

  async saveTerm(kind: TermKind, name: string, id?: number) {
    const clean = name.trim();
    const slug = blogSlug(clean);
    if (!slug) throw new BadRequestException('Tên phải chứa chữ hoặc số.');
    try {
      if (!id) {
        const [term] = await this.db.query(
          'INSERT INTO blog_terms(kind,name,slug) VALUES($1,$2,$3) RETURNING id',
          [kind, clean, slug],
        );
        return { id: Number(term.id) };
      }
      const [term] = await this.db.query(
        `WITH edited AS (UPDATE blog_terms SET name=$3,slug=$4 WHERE id=$1 AND kind=$2 RETURNING id) SELECT id FROM edited`,
        [id, kind, clean, slug],
      );
      if (!term) throw new NotFoundException('Không tìm thấy phân loại.');
      return { id: Number(term.id) };
    } catch (error) {
      if (error?.code === '23505')
        throw new ConflictException('Tên phân loại đã tồn tại.');
      throw error;
    }
  }

  deleteTerm(kind: TermKind, id: number) {
    return this.db.transaction(async (manager) => {
      const [term] = await manager.query(
        'SELECT id FROM blog_terms WHERE id=$1 AND kind=$2 FOR UPDATE',
        [id, kind],
      );
      if (!term) throw new NotFoundException('Không tìm thấy phân loại.');
      const [used] = await manager.query(
        'SELECT 1 FROM blog_revisions WHERE category_id=$1 OR $1=ANY(tag_ids) LIMIT 1',
        [id],
      );
      if (used)
        throw new ConflictException(
          'Phân loại đang được dùng trong một phiên bản bài viết.',
        );
      await manager.query('DELETE FROM blog_terms WHERE id=$1', [id]);
      return { id };
    });
  }

  private async validateReferences(
    manager: EntityManager,
    categoryId: number | null,
    tagIds: number[],
    courseIds: number[],
  ) {
    const terms: { id: string; kind: string }[] = await manager.query(
      'SELECT id,kind FROM blog_terms WHERE id=ANY($1::bigint[]) ORDER BY id FOR KEY SHARE',
      [[...(categoryId ? [categoryId] : []), ...tagIds]],
    );
    if (
      (categoryId &&
        !terms.some(
          (t) => Number(t.id) === categoryId && t.kind === 'category',
        )) ||
      tagIds.some(
        (id) => !terms.some((t) => Number(t.id) === id && t.kind === 'tag'),
      )
    ) {
      throw new BadRequestException('Danh mục hoặc thẻ không hợp lệ.');
    }
    if (courseIds.length) {
      const courses = await manager.query(
        'SELECT id FROM courses WHERE id=ANY($1::bigint[]) AND status=5 AND deleted_at IS NULL',
        [courseIds],
      );
      if (courses.length !== courseIds.length)
        throw new BadRequestException('Chỉ chọn khóa học đang công khai.');
    }
  }

  async readNotice(actor: BlogActor, id: string) {
    const [notice] = await this.db.query(
      `WITH marked AS (
         UPDATE notifications SET is_read=true,read_at=COALESCE(read_at,now()),updated_at=now()
         WHERE id=$1 AND notifiable_id=$2 AND entity_type='blog' RETURNING id
       ) SELECT id FROM marked`,
      [id, actor.id],
    );
    if (!notice) throw new NotFoundException('Không tìm thấy thông báo.');
    return { id: notice.id };
  }

  private async lockWork(
    manager: EntityManager,
    actor: BlogActor,
    id: number,
  ): Promise<WorkRow> {
    const [work] = await manager.query(
      `SELECT p.id,p.slug,p.author_id,u.role AS author_role,p.archived_at,p.published_revision_id,p.working_revision_id
       FROM blog_posts p JOIN users u ON u.id=p.author_id WHERE p.id=$1 AND p.deleted_at IS NULL FOR UPDATE OF p`,
      [id],
    );
    if (
      !work ||
      (actor.role !== Role.ADMIN && Number(work.author_id) !== Number(actor.id))
    )
      throw new NotFoundException('Không tìm thấy bài viết.');
    // Read the current revision after the post lock is granted.
    const [revision] = await manager.query(
      'SELECT version,status,title,plain_text,revision,editor_role FROM blog_revisions WHERE id=$1',
      [work.working_revision_id],
    );
    return { ...work, ...revision };
  }

  private expectVersion(
    work: WorkRow,
    value: { revisionId?: number; version?: number },
  ) {
    if (
      Number(work.working_revision_id) !== value.revisionId ||
      work.version !== value.version
    ) {
      throw new ConflictException(
        'Bài đã thay đổi. Tải lại để đồng bộ phiên bản.',
      );
    }
  }

  private requireContent(work: WorkRow) {
    if (!work.title.trim() || !work.plain_text.trim())
      throw new BadRequestException(
        'Cần có tiêu đề và nội dung trước khi gửi hoặc xuất bản.',
      );
  }

  private async notify(
    manager: EntityManager,
    work: WorkRow,
    decision: keyof typeof NOTICE_TITLES,
    body = work.title,
    extra?: { editId: string },
    realtime?: BlogRealtimeNotice[],
  ) {
    const id = randomUUID();
    const data = {
      postId: Number(work.id),
      revision: work.revision,
      ...extra,
    };
    // INSERT vẫn nằm trong transaction (giữ atomic với luồng blog), nhưng
    // RETURNING created_at để payload realtime khớp bản ghi thực tế.
    const [row] = await manager.query(
      `INSERT INTO notifications(id,type,title,body,data,notifiable_type,notifiable_id,action_url,entity_type,entity_id,created_at,updated_at)
       VALUES($1,$2,$3,$4,$5::json,'user',$6,$7,'blog',$8,now(),now()) RETURNING created_at`,
      [
        id,
        'blog.' + decision,
        NOTICE_TITLES[decision],
        body,
        JSON.stringify(data),
        work.author_id,
        '/blog/' + work.id,
        work.id,
      ],
    );
    if (realtime) {
      realtime.push({
        id,
        userId: Number(work.author_id),
        type: 'blog.' + decision,
        title: NOTICE_TITLES[decision],
        body,
        data,
        actionUrl: '/blog/' + work.id,
        entityType: 'blog',
        entityId: Number(work.id),
        createdAt: row?.created_at ?? new Date(),
        isRead: false,
      });
    }
  }
}
