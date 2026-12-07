import {
  Body,
  Controller,
  Param,
  ParseIntPipe,
  Post,
  UseGuards,
} from '@nestjs/common';
import { CommandBus } from '@nestjs/cqrs';
import { IsNotEmpty, IsString, MaxLength, MinLength } from 'class-validator';

import { JwtAuthGuard } from '@/common/guards/jwt-auth.guard';
import { CurrentUser } from '@/common/decorators/current-user.decorator';
import { CreateReviewReportCommand } from '@/modules/review-reports/application/command/create-review-report.command';

export class CreateReviewReportDto {
  @IsString()
  @IsNotEmpty()
  @MinLength(5)
  @MaxLength(500)
  reason: string;
}

@Controller('reviews')
@UseGuards(JwtAuthGuard)
export class StudentReviewReportsController {
  constructor(private readonly commandBus: CommandBus) {}

  /**
   * Học viên báo cáo một đánh giá vi phạm (spam, ngôn từ phản cảm...).
   * Report sẽ vào hàng chờ duyệt của admin: GET /admin/review-reports
   */
  @Post(':id/report')
  async report(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser('id') userId: number,
    @Body() dto: CreateReviewReportDto,
  ) {
    const report = await this.commandBus.execute(
      new CreateReviewReportCommand({
        reviewId: id,
        reporterId: Number(userId),
        reason: dto.reason,
      }),
    );

    return {
      id: Number(report.id),
      reviewId: Number(report.reviewId),
      status: Number(report.status),
      reason: report.reason,
      createdAt: report.createdAt,
    };
  }
}
