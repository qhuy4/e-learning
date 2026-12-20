import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, Brackets, In } from 'typeorm';
import { randomUUID } from 'node:crypto';
import { NotificationOrmEntity } from '@/modules/notifications/infrastructure/entity/notification.orm-entity';

export interface CreateNotificationInput {
  userId: number;
  type: string;
  title?: string | null;
  body?: string | null;
  data?: Record<string, unknown> | null;
  actionUrl?: string | null;
  entityType?: string | null;
  entityId?: number | string | null;
}

@Injectable()
export class NotificationRepository {
  constructor(
    @InjectRepository(NotificationOrmEntity)
    private readonly repository: Repository<NotificationOrmEntity>,
  ) {}

  // ---------- ADMIN (cross-user) ----------

  async findAll(options: {
    page: number;
    limit: number;
    type?: string;
    isRead?: boolean;
    keyword?: string;
    recipientIds?: number[];
  }) {
    const { page, limit, type, isRead, keyword, recipientIds } = options;

    const qb = this.repository
      .createQueryBuilder('n')
      .leftJoinAndSelect('n.user', 'user');

    if (recipientIds) {
      qb.andWhere('n.notifiable_id IN (:...recipientIds)', { recipientIds });
    }

    if (type) {
      qb.andWhere('n.type = :type', { type });
    }

    if (isRead !== undefined) {
      qb.andWhere('n.is_read = :isRead', { isRead });
    }

    if (keyword) {
      qb.andWhere(
        new Brackets((qb) => {
          qb.where('n.title ILIKE :keyword', { keyword: `%${keyword}%` })
            .orWhere('n.body ILIKE :keyword', { keyword: `%${keyword}%` })
            .orWhere('n.type ILIKE :keyword', { keyword: `%${keyword}%` });
        }),
      );
    }

    qb.orderBy('n.created_at', 'DESC')
      .skip((page - 1) * limit)
      .take(limit);

    const [entities, total] = await qb.getManyAndCount();

    const data = entities.map((e) => this.toDto(e, { withEmail: false }));

    return {
      data,
      meta: { page, limit, total, totalPages: Math.ceil(total / limit) },
    };
  }

  // ---------- USER-SCOPED (instructor / student) ----------

  async findForUser(
    userId: number,
    options: {
      page: number;
      limit: number;
      type?: string;
      isRead?: boolean;
      keyword?: string;
    },
  ) {
    const { page, limit, type, isRead, keyword } = options;

    const qb = this.repository
      .createQueryBuilder('n')
      .leftJoinAndSelect('n.user', 'user')
      .where('n.notifiable_id = :userId', { userId });

    if (type) {
      qb.andWhere('n.type = :type', { type });
    }

    if (isRead !== undefined) {
      qb.andWhere('n.is_read = :isRead', { isRead });
    }

    if (keyword) {
      qb.andWhere(
        new Brackets((qb) => {
          qb.where('n.title ILIKE :keyword', { keyword: `%${keyword}%` })
            .orWhere('n.body ILIKE :keyword', { keyword: `%${keyword}%` });
        }),
      );
    }

    qb.orderBy('n.created_at', 'DESC')
      .skip((page - 1) * limit)
      .take(limit);

    const [entities, total] = await qb.getManyAndCount();

    return {
      data: entities.map((e) => this.toDto(e, { withEmail: false })),
      meta: { page, limit, total, totalPages: Math.ceil(total / limit) },
    };
  }

  async findByIdForUser(id: string, userId: number) {
    const entity = await this.repository.findOne({
      where: { id, notifiableId: String(userId) },
      relations: { user: true },
    });
    return entity ? this.toDto(entity, { withEmail: true }) : null;
  }

  async markAsReadForUser(id: string, userId: number) {
    const entity = await this.repository.findOne({
      where: { id, notifiableId: String(userId) },
    });
    if (!entity || entity.isRead) return entity ? { id: entity.id, isRead: entity.isRead, readAt: entity.readAt } : null;
    entity.isRead = true;
    entity.readAt = new Date();
    await this.repository.save(entity);
    return { id: entity.id, isRead: entity.isRead, readAt: entity.readAt };
  }

  async markAllAsReadForUser(userId: number) {
    const result = await this.repository
      .createQueryBuilder()
      .update(NotificationOrmEntity)
      .set({ isRead: true, readAt: new Date() })
      .where('notifiable_id = :userId', { userId })
      .andWhere('is_read = :isRead', { isRead: false })
      .execute();
    return { success: true, affected: result.affected ?? 0 };
  }

  async unreadCountForUser(userId: number) {
    const count = await this.repository.count({
      where: { notifiableId: String(userId), isRead: false },
    });
    return { count };
  }

  async removeForUser(id: string, userId: number) {
    const entity = await this.repository.findOne({
      where: { id, notifiableId: String(userId) },
    });
    if (!entity) return null;
    await this.repository.remove(entity);
    return { id };
  }

  // ---------- SHARED (admin + user) ----------

  async findById(id: string) {
    const entity = await this.repository.findOne({
      where: { id },
      relations: { user: true },
    });
    // Chi tiết cho admin: không lộ email người nhận (B4 - giảm bề mặt PII).
    return entity ? this.toDto(entity, { withEmail: false }) : null;
  }

  async markAsRead(id: string) {
    const entity = await this.repository.findOne({ where: { id } });
    if (!entity) return null;
    if (!entity.isRead) {
      entity.isRead = true;
      entity.readAt = new Date();
      await this.repository.save(entity);
    }
    return { id: entity.id, isRead: entity.isRead, readAt: entity.readAt };
  }

  async markAllAsRead(recipientIds: number[]) {
    // BẮT buộc phạm vi theo danh sách user. Nếu để trống thì KHÔNG update gì,
    // tránh tình huống đánh dấu đã đọc cho toàn bộ hệ thống (B1).
    if (!recipientIds.length) return { success: true, affected: 0 };
    const result = await this.repository
      .createQueryBuilder()
      .update(NotificationOrmEntity)
      .set({ isRead: true, readAt: new Date() })
      .where('is_read = :isRead', { isRead: false })
      .andWhere('notifiable_id IN (:...recipientIds)', { recipientIds })
      .execute();
    return { success: true, affected: result.affected ?? 0 };
  }

  async remove(id: string) {
    const entity = await this.repository.findOne({ where: { id } });
    if (!entity) return null;
    await this.repository.remove(entity);
    return { id };
  }

  async countUnread(recipientIds?: number[]) {
    if (!recipientIds) {
      const count = await this.repository.count({ where: { isRead: false } });
      return { count };
    }
    const count = await this.repository.count({
      where: { isRead: false, notifiableId: In(recipientIds.map(String)) },
    });
    return { count };
  }

  // ---------- WRITE ----------

  async create(input: CreateNotificationInput): Promise<NotificationOrmEntity> {
    const now = new Date();
    const entity = this.repository.create({
      id: randomUUID(),
      type: input.type,
      title: input.title ?? null,
      body: input.body ?? null,
      data: (input.data as object) ?? null,
      notifiableType: 'user',
      notifiableId: String(input.userId),
      isRead: false,
      actionUrl: input.actionUrl ?? null,
      entityType: input.entityType ?? null,
      entityId:
        input.entityId === undefined || input.entityId === null
          ? null
          : String(input.entityId),
      // Set tường minh để không phụ thuộc DEFAULT của DB
      // (created_at rất quan trọng: sort list + chống reminder lặp).
      createdAt: now,
      updatedAt: now,
    });
    return this.repository.save(entity);
  }

  async createMany(
    inputs: CreateNotificationInput[],
  ): Promise<NotificationOrmEntity[]> {
    if (!inputs.length) return [];
    const now = new Date();
    const entities = inputs.map((input) =>
      this.repository.create({
        id: randomUUID(),
        type: input.type,
        title: input.title ?? null,
        body: input.body ?? null,
        data: (input.data as object) ?? null,
        notifiableType: 'user',
        notifiableId: String(input.userId),
        isRead: false,
        actionUrl: input.actionUrl ?? null,
        entityType: input.entityType ?? null,
        entityId:
          input.entityId === undefined || input.entityId === null
            ? null
            : String(input.entityId),
        createdAt: now,
        updatedAt: now,
      }),
    );
    return this.repository.save(entities);
  }

  // ---------- HELPERS ----------

  /**
   * Kiểm tra đã tồn tại notification cùng loại cho 1 entity chưa
   * (dùng để chống gửi reminder lặp lại bởi cron).
   */
  async existsForEntity(
    type: string,
    entityType: string,
    entityId: number | string,
    userId?: number,
    withinDays?: number,
  ): Promise<boolean> {
    const qb = this.repository
      .createQueryBuilder('n')
      .where('n.type = :type', { type })
      .andWhere('n.entity_type = :entityType', { entityType })
      .andWhere('n.entity_id = :entityId', { entityId: String(entityId) });

    if (userId) {
      qb.andWhere('n.notifiable_id = :userId', { userId: String(userId) });
    }

    if (withinDays) {
      qb.andWhere('n.created_at >= :from', {
        from: new Date(Date.now() - withinDays * 24 * 60 * 60 * 1000),
      });
    }

    return (await qb.getCount()) > 0;
  }

  private toDto(
    e: NotificationOrmEntity,
    opts: { withEmail: boolean },
  ) {
    return {
      id: e.id,
      type: e.type,
      title: e.title,
      body: e.body,
      data: e.data,
      notifiableType: e.notifiableType,
      notifiableId: Number(e.notifiableId),
      isRead: e.isRead,
      readAt: e.readAt,
      actionUrl: e.actionUrl,
      entityType: e.entityType,
      entityId: e.entityId ? Number(e.entityId) : null,
      createdAt: e.createdAt,
      updatedAt: e.updatedAt,
      user: e.user
        ? {
            id: Number(e.user.id),
            name: e.user.name,
            ...(opts.withEmail ? { email: e.user.email } : {}),
          }
        : undefined,
    };
  }
}
