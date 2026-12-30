import { BadRequestException, ConflictException, ForbiddenException, Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Brackets, EntityManager, Repository } from 'typeorm';
import { payoutBalance } from '../../application/instructor-revenue.sql';
import { PaymentMethod } from '../../domain/enum/payment-method.enum';
import { PayoutStatus } from '../../domain/enum/payout-status.enum';
import { InstructorPayoutOrmEntity } from '@/modules/instructor-payouts/infrastructure/entity/instructor-payout.orm-entity';
import { RevenueSplitOrmEntity } from '@/modules/instructor-payouts/infrastructure/entity/revenue-split.orm-entity';
import { IInstructorPayoutRepository } from '@/modules/instructor-payouts/domain/repository/instructor-payout.repository';
import { InstructorPayoutMapper } from '@/modules/instructor-payouts/infrastructure/mapper/instructor-payout.mapper';

interface Balance {
  net: string;
  gross: string;
  fee: string;
  periodStart: string;
  periodEnd: string;
}

@Injectable()
export class InstructorPayoutRepository implements IInstructorPayoutRepository {
  constructor(
    @InjectRepository(InstructorPayoutOrmEntity)
    private readonly repository: Repository<InstructorPayoutOrmEntity>,
    @InjectRepository(RevenueSplitOrmEntity)
    private readonly revenueSplitRepository: Repository<RevenueSplitOrmEntity>,
  ) {}

  async findAll(options: {
    page: number;
    limit: number;
    instructorId?: number;
    keyword?: string;
    status?: number;
    sortBy?: string;
    sortOrder?: 'asc' | 'desc';
  }) {
    const { page, limit, instructorId, keyword, status, sortBy, sortOrder } = options;

    const query = this.repository
      .createQueryBuilder('p')
      .leftJoinAndSelect('p.payoutAccount', 'payoutAccount')
      .leftJoinAndSelect('payoutAccount.instructorProfile', 'owner')
      .leftJoinAndSelect('owner.user', 'instructor');

    if (instructorId) {
      query.andWhere('owner.user_id = :instructorId', { instructorId });
    }

    if (status !== undefined) {
      query.andWhere('p.status = :status', { status });
    }

    if (keyword) {
      query.andWhere(new Brackets((where) => {
        where
          .where('instructor.name ILIKE :keyword')
          .orWhere('instructor.email ILIKE :keyword')
          .orWhere('p.transaction_ref ILIKE :keyword');
      }), { keyword: `%${keyword.replace(/[\\%_]/g, '\\$&')}%` });
    }

    const sortableColumns: Record<string, string> = {
      totalInstructorAmount: 'p.total_instructor_amount',
      status: 'p.status',
      periodStart: 'p.period_start',
      createdAt: 'p.created_at',
    };

    const sortKey = sortBy && sortableColumns[sortBy] ? sortableColumns[sortBy] : 'p.created_at';
    const sortDirection: 'ASC' | 'DESC' = sortOrder?.toUpperCase() === 'ASC' ? 'ASC' : 'DESC';

    query
      .orderBy(sortKey, sortDirection)
      .skip((page - 1) * limit)
      .take(limit);

    const [entities, total] = await query.getManyAndCount();

    const data = entities.map((entity) => InstructorPayoutMapper.toDomain(entity));

    return {
      data,
      meta: { page, limit, total, totalPages: Math.ceil(total / limit) },
    };
  }

  async findById(id: number) {
    const entity = await this.repository.findOne({
      where: { id: id.toString() },
      relations: { payoutAccount: { instructorProfile: { user: true } } },
    });
    if (!entity) return null;
    return InstructorPayoutMapper.toDomain(entity);
  }

  private async lockAccount(manager: EntityManager, accountId: number) {
    const [owner] = await manager.query(
      `SELECT ip.user_id, a.is_active FROM instructor_payout_accounts a
       JOIN instructor_profiles ip ON ip.id = a.instructor_profile_id
       WHERE a.id = $1 FOR UPDATE OF ip, a`,
      [accountId],
    );
    if (!owner) throw new ForbiddenException('Không tìm thấy tài khoản nhận tiền.');
    return owner;
  }

  private async available(
    manager: EntityManager,
    userId: number,
    start?: string,
    end?: string,
    excludeId?: number,
  ): Promise<Balance> {
    const [total] = await manager.query(payoutBalance, [userId, null, null, excludeId ?? null]);
    const [selected] = start && end
      ? await manager.query(payoutBalance, [userId, start, end, excludeId ?? null])
      : [total];
    if (!selected && excludeId == null) {
      throw new BadRequestException('Bạn chưa có doanh thu khả dụng sau hoa hồng trong kỳ này.');
    }
    if (!total || !selected || Number(selected.net) > Number(total.net)) {
      throw new ConflictException('Không đủ số dư sau hoa hồng trong kỳ này. Vui lòng kiểm tra các yêu cầu rút tiền trước đó.');
    }
    return selected;
  }

  async create(data: {
    instructorId: number;
    payoutAccountId: number;
    periodStart?: string;
    periodEnd?: string;
  }) {
    return this.repository.manager.transaction(async (manager) => {
      const owner = await this.lockAccount(manager, data.payoutAccountId);
      if (Number(owner.user_id) !== Number(data.instructorId) || !owner.is_active) {
        throw new ForbiddenException('Tài khoản nhận tiền không hợp lệ cho giảng viên này.');
      }
      const balance = await this.available(manager, data.instructorId, data.periodStart, data.periodEnd);
      const repository = manager.getRepository(InstructorPayoutOrmEntity);
      const entity = repository.create({
        instructorId: String(data.instructorId),
        payoutAccountId: String(data.payoutAccountId),
        periodStart: data.periodStart ?? balance.periodStart,
        periodEnd: data.periodEnd ?? balance.periodEnd,
        totalGross: balance.gross,
        totalPlatformFee: balance.fee,
        totalInstructorAmount: balance.net,
        currency: 'VND',
        status: PayoutStatus.PENDING,
        paymentMethod: PaymentMethod.BANK_TRANSFER,
      });
      return InstructorPayoutMapper.toDomain(await repository.save(entity));
    });
  }

  async updateStatus(id: number, data: {
    status: number;
    transactionRef?: string;
    paidAt?: Date;
    note?: string;
  }) {
    return this.repository.manager.transaction(async (manager) => {
      const repository = manager.getRepository(InstructorPayoutOrmEntity);
      const payout = await repository.findOne({
        where: { id: String(id) },
        lock: { mode: 'pessimistic_write' },
      });
      if (!payout) return null;
      if (payout.status === PayoutStatus.PAID || payout.status === PayoutStatus.REJECTED) {
        throw new ConflictException('Yêu cầu rút tiền đã được xử lý.');
      }
      const owner = await this.lockAccount(manager, Number(payout.payoutAccountId));
      if (data.status !== PayoutStatus.REJECTED) {
        const balance = await this.available(
          manager, Number(owner.user_id), payout.periodStart, payout.periodEnd, id,
        );
        if (Number(payout.totalInstructorAmount) > Number(balance.net) ||
            Number(payout.totalGross) > Number(balance.gross) ||
            Number(payout.totalPlatformFee) > Number(balance.fee) ||
            Math.round(Number(payout.totalInstructorAmount) * 100) +
              Math.round(Number(payout.totalPlatformFee) * 100) !== Math.round(Number(payout.totalGross) * 100)) {
          throw new ConflictException('Số tiền yêu cầu vượt quá thu nhập hợp lệ sau hoa hồng. Vui lòng đối soát lại.');
        }
      }
      await repository.update(String(id), {
        status: data.status,
        ...(data.transactionRef !== undefined && { transactionRef: data.transactionRef }),
        ...(data.paidAt !== undefined && { paidAt: data.paidAt }),
        ...(data.note !== undefined && { note: data.note }),
      });
      const updated = await repository.findOneOrFail({
        where: { id: String(id) },
        relations: { payoutAccount: { instructorProfile: { user: true } } },
      });
      return InstructorPayoutMapper.toDomain(updated);
    });
  }

  async findPayoutSplits(payoutId: number) {
    const payout = await this.repository.findOne({
      where: { id: payoutId.toString() },
    });
    if (!payout) return [];

    const entities = await this.revenueSplitRepository
      .createQueryBuilder('rs')
      .leftJoinAndSelect('rs.course', 'course')
      .where('rs.instructor_id = :instructorId', { instructorId: payout.instructorId })
      .andWhere('rs.payout_status = :status', { status: 'included_in_payout' })
      .getMany();

    return entities;
  }
}
