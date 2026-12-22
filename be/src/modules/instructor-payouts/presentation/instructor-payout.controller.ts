import {
  Controller,
  Get,
  Post,
  Patch,
  Delete,
  Param,
  Query,
  Body,
  ParseIntPipe,
  UseGuards,
  ForbiddenException,
  BadRequestException,
  HttpStatus,
} from '@nestjs/common';
import { Inject } from '@nestjs/common';
import { CommandBus } from '@nestjs/cqrs';
import { CreatePayoutCommand } from '@/modules/instructor-payouts/application/command/create-payout.command';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { AppException } from '@/common/exception/app.exception';
import { ErrorCode } from '@/common/enum/error-code.enum';
import { JwtAuthGuard } from '@/common/guards/jwt-auth.guard';
import { CurrentUser } from '@/common/decorators/current-user.decorator';
import { InstructorProfileTypeOrmEntity } from '@/modules/instructors/infrastructure/entity/instructor-profile.orm.entity';
import {
  IPayoutAccountRepository,
  PAYOUT_ACCOUNT_REPOSITORY,
} from '@/modules/instructor-payouts/domain/repository/payout-account.repository';
import { PayoutAccountOrmEntity } from '@/modules/instructor-payouts/infrastructure/entity/payout-account.orm-entity';
import {
  IInstructorPayoutRepository,
  INSTRUCTOR_PAYOUT_REPOSITORY,
} from '@/modules/instructor-payouts/domain/repository/instructor-payout.repository';
import {
  IRevenueSplitRepository,
  REVENUE_SPLIT_REPOSITORY,
} from '@/modules/instructor-payouts/domain/repository/revenue-split.repository';
import { CreateInstructorPayoutAccountDto } from '@/modules/instructor-payouts/presentation/dto/create-instructor-payout-account.dto';
import { UpdatePayoutAccountDto } from '@/modules/instructor-payouts/presentation/dto/update-payout-account.dto';
import {
  resolvePeriodRange,
  toVNDateOnly,
} from '@/modules/instructor-payouts/application/utils/payout-period.util';

@Controller('instructor/payouts')
@UseGuards(JwtAuthGuard)
export class InstructorPayoutController {
  constructor(
    @InjectRepository(InstructorProfileTypeOrmEntity)
    private readonly instructorProfileRepo: Repository<InstructorProfileTypeOrmEntity>,
    @Inject(PAYOUT_ACCOUNT_REPOSITORY)
    private readonly payoutAccountRepo: IPayoutAccountRepository,
    @Inject(INSTRUCTOR_PAYOUT_REPOSITORY)
    private readonly payoutRepo: IInstructorPayoutRepository,
    @Inject(REVENUE_SPLIT_REPOSITORY)
    private readonly revenueSplitRepo: IRevenueSplitRepository,
    private readonly commandBus: CommandBus,
  ) {}

  private async resolveInstructorProfileId(userId: number): Promise<number> {
    const profile = await this.instructorProfileRepo.findOne({
      where: { userId },
      select: { id: true },
    });
    if (!profile) {
      throw new AppException(ErrorCode.INSTRUCTOR_PROFILE_NOT_FOUND, HttpStatus.NOT_FOUND);
    }
    return profile.id;
  }

  private async validateAccountOwnership(accountId: number, instructorProfileId: number) {
    const account = await this.payoutAccountRepo.findById(accountId);
    if (!account) {
      throw new AppException(ErrorCode.PAYOUT_ACCOUNT_NOT_FOUND, HttpStatus.NOT_FOUND);
    }
    if (account.instructorProfileId !== instructorProfileId) {
      throw new ForbiddenException('You do not have access to this payout account');
    }
    return account;
  }

  private async validatePayoutOwnership(payoutId: number, instructorUserId: number) {
    const payout = await this.payoutRepo.findById(payoutId);
    if (!payout) {
      throw new AppException(ErrorCode.PAYOUT_NOT_FOUND, HttpStatus.NOT_FOUND);
    }
    // instructor_payouts.instructor_id lưu user id (không phải instructor_profiles.id).
    if (payout.instructorId !== instructorUserId) {
      throw new ForbiddenException('You do not have access to this payout');
    }
    return payout;
  }

  @Get('accounts')
  async listAccounts(@CurrentUser('id') userId: number) {
    const instructorProfileId = await this.resolveInstructorProfileId(userId);
    return this.payoutAccountRepo.findByInstructorProfileId(instructorProfileId);
  }

  @Post('accounts')
  async createAccount(
    @CurrentUser('id') userId: number,
    @Body() dto: CreateInstructorPayoutAccountDto,
  ) {
    const instructorProfileId = await this.resolveInstructorProfileId(userId);
    return this.payoutAccountRepo.create({
      instructorProfileId: instructorProfileId.toString(),
      accountType: dto.accountType,
      accountHolderName: dto.accountHolderName,
      accountNumber: dto.accountNumber ?? null,
      bankName: dto.bankName ?? null,
      bankBranch: dto.bankBranch ?? null,
      routingCode: dto.routingCode ?? null,
      paypalEmail: dto.paypalEmail ?? null,
      currency: dto.currency ?? 'VND',
      isPrimary: dto.isPrimary ?? false,
      isVerified: false,
      isActive: true,
    });
  }

  @Patch('accounts/:id')
  async updateAccount(
    @CurrentUser('id') userId: number,
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdatePayoutAccountDto,
  ) {
    const instructorProfileId = await this.resolveInstructorProfileId(userId);
    await this.validateAccountOwnership(id, instructorProfileId);

    const updateData: Partial<PayoutAccountOrmEntity> = {};
    if (dto.accountType !== undefined) updateData.accountType = dto.accountType;
    if (dto.accountHolderName !== undefined) updateData.accountHolderName = dto.accountHolderName;
    if (dto.accountNumber !== undefined) updateData.accountNumber = dto.accountNumber;
    if (dto.bankName !== undefined) updateData.bankName = dto.bankName;
    if (dto.bankBranch !== undefined) updateData.bankBranch = dto.bankBranch;
    if (dto.routingCode !== undefined) updateData.routingCode = dto.routingCode;
    if (dto.paypalEmail !== undefined) updateData.paypalEmail = dto.paypalEmail;
    if (dto.currency !== undefined) updateData.currency = dto.currency;
    if (dto.isPrimary !== undefined) updateData.isPrimary = dto.isPrimary;
    if (dto.isActive !== undefined) updateData.isActive = dto.isActive;

    const bankIdentityChanged =
      dto.accountNumber !== undefined ||
      dto.bankName !== undefined ||
      dto.accountHolderName !== undefined;

    if (bankIdentityChanged) {
      updateData.isVerified = false;
      updateData.verifiedAt = null;
    }

    return this.payoutAccountRepo.update(id, updateData);
  }

  @Delete('accounts/:id')
  async deleteAccount(
    @CurrentUser('id') userId: number,
    @Param('id', ParseIntPipe) id: number,
  ) {
    const instructorProfileId = await this.resolveInstructorProfileId(userId);
    await this.validateAccountOwnership(id, instructorProfileId);
    await this.payoutAccountRepo.delete(id);
    return null;
  }

  @Get()
  async listPayouts(
    @CurrentUser('id') userId: number,
    @Query('page') page?: string,
    @Query('limit') limit?: string,
    @Query('status') status?: string,
  ) {
    const result = await this.payoutRepo.findAll({
      page: page ? parseInt(page, 10) : 1,
      limit: limit ? parseInt(limit, 10) : 10,
      instructorId: userId,
      status: status !== undefined ? parseInt(status, 10) : undefined,
    });
    return { data: result.data, meta: result.meta };
  }

  @Get(':id')
  async getPayout(
    @CurrentUser('id') userId: number,
    @Param('id', ParseIntPipe) id: number,
  ) {
    return this.validatePayoutOwnership(id, userId);
  }

  @Post('request')
  async requestWithdrawal(
    @CurrentUser('id') userId: number,
    @Body() body: { payoutAccountId: number; periodStart?: string; periodEnd?: string },
  ) {
    // N4: payoutAccountId thiếu/sai kiểu trước đây lọt xuống repository rồi
    // crash 500 "undefined.toString()". Chặn ngay ở tầng presentation.
    const accountId = Number(body?.payoutAccountId);
    if (!Number.isInteger(accountId) || accountId <= 0) {
      throw new AppException(
        ErrorCode.PAYOUT_ACCOUNT_REQUIRED,
        HttpStatus.BAD_REQUEST,
      );
    }
    const instructorProfileId = await this.resolveInstructorProfileId(userId);
    await this.validateAccountOwnership(accountId, instructorProfileId);

    const { data: splits } = await this.revenueSplitRepo.findAll({
      page: 1,
      limit: 10000,
      instructorId: userId,
      payoutStatus: 'pending',
    });

    let periodSplits = splits;
    // createdAt là Date (đã map từ ORM), không phải string. Chuẩn hoá theo múi giờ VN
    // và tự tìm ngày sớm nhất / muộn nhất thay vì dựa vào thứ tự repository (mặc định DESC).
    const createdTimes = splits
      .map((split) =>
        split.createdAt ? new Date(split.createdAt).getTime() : NaN,
      )
      .filter((time) => Number.isFinite(time));
    const earliestSplit = createdTimes.length
      ? new Date(Math.min(...createdTimes))
      : undefined;
    const latestSplit = createdTimes.length
      ? new Date(Math.max(...createdTimes))
      : undefined;
    const today = toVNDateOnly(new Date())!;

    const periodStart =
      body.periodStart || toVNDateOnly(earliestSplit) || today;
    const periodEnd = body.periodEnd || toVNDateOnly(latestSplit) || today;

    if (body.periodStart && body.periodEnd) {
      const { start, end } = resolvePeriodRange(
        body.periodStart,
        body.periodEnd,
      );
      periodSplits = splits.filter((split) => {
        const created = new Date(split.createdAt!);
        return created >= start && created <= end;
      });
    }

    if (periodSplits.length === 0) {
      throw new BadRequestException(
        'Bạn chưa có doanh thu đã ghi nhận đang chờ rút trong khoảng thời gian này.',
      );
    }

    // Đi qua CreatePayoutCommand để phát PayoutCreatedEvent
    // -> admin nhận thông báo "Yêu cầu rút tiền mới".
    // instructor_id của payout/revenue_splits là user id; tài khoản nhận tiền dùng profile id.
    return this.commandBus.execute(
      new CreatePayoutCommand({
        instructorId: userId,
        payoutAccountId: body.payoutAccountId,
        periodStart,
        periodEnd,
      }),
    );
  }
}
