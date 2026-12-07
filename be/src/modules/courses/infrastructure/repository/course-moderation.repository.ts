import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { DataSource, EntityManager } from 'typeorm';
import { CourseStatus } from '../../domain/enum/course-status.enum';

const ancestors = `WITH RECURSIVE ancestors AS (
  SELECT id, parent_id FROM courses WHERE id = $1
  UNION
  SELECT c.id, c.parent_id FROM courses c JOIN ancestors a ON c.id = a.parent_id
)`;

@Injectable()
export class CourseModerationRepository {
  constructor(private readonly db: DataSource) {}

  private async lockVersionFamily(manager: EntityManager, id: string) {
    const [root] = await manager.query(
      `${ancestors} SELECT id FROM ancestors WHERE parent_id IS NULL`,
      [id],
    );
    if (!root) throw new NotFoundException('Không tìm thấy phiên bản gốc.');
    await manager.query('SELECT id FROM courses WHERE id=$1 FOR UPDATE', [
      root.id,
    ]);
    return String(root.id);
  }

  private async otherPublishedVersion(
    manager: EntityManager,
    root: string,
    id: string,
    allowAncestors = false,
  ) {
    const [row] = await manager.query(
      `${ancestors}, family AS (
        SELECT id, status, deleted_at FROM courses WHERE id = $2
        UNION
        SELECT c.id, c.status, c.deleted_at FROM courses c JOIN family f ON c.parent_id = f.id
      )
      SELECT id FROM family WHERE id <> $1 AND deleted_at IS NULL AND status = $3
      AND (NOT $4::boolean OR id NOT IN (SELECT id FROM ancestors)) LIMIT 1`,
      [id, root, CourseStatus.PUBLISHED, allowAncestors],
    );
    return Boolean(row);
  }

  publish(id: string, reviewerId: number) {
    return this.db.transaction(async (manager) => {
      const root = await this.lockVersionFamily(manager, id);
      if (await this.otherPublishedVersion(manager, root, id, true)) {
        throw new ConflictException(
          'Đã có phiên bản khác đang xuất bản. Hãy xét duyệt từ phiên bản mới nhất.',
        );
      }
      const rows = await manager.query(
        `WITH changed AS (
          UPDATE courses SET status=$2, published_at=now(), updated_at=now(),
            reviewed_at=now(), reviewed_by=$3, reject_reason=NULL
          WHERE id=$1 AND deleted_at IS NULL AND status IN ($4, $5)
          RETURNING id
        ) SELECT id FROM changed`,
        [
          id,
          CourseStatus.PUBLISHED,
          reviewerId || null,
          CourseStatus.PENDING_REVIEW,
          CourseStatus.APPROVED,
        ],
      );
      if (!rows.length)
        throw new ConflictException(
          'Chỉ có thể xuất bản khóa học đang chờ duyệt hoặc đã duyệt.',
        );
      await manager.query(
        `${ancestors} UPDATE courses SET status=$2, updated_at=now()
        WHERE id IN (SELECT id FROM ancestors WHERE id <> $1)
          AND deleted_at IS NULL AND status <> $3`,
        [id, CourseStatus.ARCHIVED, CourseStatus.SUSPENDED],
      );
    });
  }

  change(
    id: string,
    actorId: number,
    action: 'suspended' | 'restored',
    reason: string,
  ) {
    return this.db.transaction(async (manager) => {
      const root = await this.lockVersionFamily(manager, id);
      const suspending = action === 'suspended';
      if (
        !suspending &&
        (await this.otherPublishedVersion(manager, root, id))
      ) {
        throw new ConflictException(
          'Không thể gỡ đình chỉ vì đã có phiên bản khác đang xuất bản.',
        );
      }
      const expected = suspending
        ? CourseStatus.PUBLISHED
        : CourseStatus.SUSPENDED;
      const next = suspending ? CourseStatus.SUSPENDED : CourseStatus.PUBLISHED;
      const changed = await manager.query(
        `WITH changed AS (
          UPDATE courses SET status=$2, updated_at=now()
          WHERE id=$1 AND deleted_at IS NULL AND status=$3 RETURNING id, instructor_id, title
        ) SELECT id, instructor_id, title FROM changed`,
        [id, next, expected],
      );
      if (!changed.length) {
        throw new ConflictException(
          suspending
            ? 'Chỉ có thể đình chỉ khóa học đang xuất bản.'
            : 'Khóa học hiện không bị đình chỉ.',
        );
      }
      await manager.query(
        'INSERT INTO course_moderation_events(course_id, actor_id, action, reason) VALUES ($1,$2,$3,$4)',
        [id, actorId, action, reason],
      );
      return { id, status: next, instructorId: Number(changed[0].instructor_id), title: changed[0].title as string };
    });
  }

  async details(id: string, status: number, includeHistory = false) {
    const [previous] = await this.db.query(
      `${ancestors}
       SELECT c.id::text, c.title, c.version, e.reason
       FROM ancestors a JOIN courses c ON c.id = a.id
       LEFT JOIN LATERAL (SELECT reason FROM course_moderation_events
         WHERE course_id=c.id AND action='suspended' ORDER BY id DESC LIMIT 1) e ON true
       WHERE c.id <> $1 AND c.status = $2 AND c.deleted_at IS NULL
       ORDER BY c.version DESC, c.id DESC LIMIT 1`,
      [id, CourseStatus.SUSPENDED],
    );
    const history =
      includeHistory || status === CourseStatus.SUSPENDED
        ? await this.db.query(
            `SELECT e.id::text, e.action, e.reason, e.created_at AS "createdAt", u.name AS "actorName"
         FROM course_moderation_events e LEFT JOIN users u ON u.id=e.actor_id
         WHERE e.course_id=$1 ORDER BY e.id DESC ${includeHistory ? '' : 'LIMIT 1'}`,
            [id],
          )
        : [];
    let canRestore = false;
    if (includeHistory && status === CourseStatus.SUSPENDED) {
      const [root] = await this.db.query(
        `${ancestors} SELECT id FROM ancestors WHERE parent_id IS NULL`,
        [id],
      );
      canRestore =
        Boolean(root) &&
        !(await this.otherPublishedVersion(this.db.manager, root.id, id));
    }
    return {
      suspensionReason:
        status === CourseStatus.SUSPENDED ? (history[0]?.reason ?? null) : null,
      suspendedAncestor: previous ?? null,
      moderationHistory: includeHistory ? history : [],
      canRestore,
    };
  }
}
