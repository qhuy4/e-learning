import { requireSuspendedCourseAccess } from '@/modules/courses/application/require-course-visibility';
import { DataSource } from 'typeorm';
import { JwtOptionalAuthGuard } from '@/common/guards/jwt-optional.guard';
import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  Inject,
  Param,
  Post,
  Query,
  Req,
  UploadedFiles,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { CommandBus, QueryBus } from '@nestjs/cqrs';
import { FilesInterceptor } from '@nestjs/platform-express';
import { randomUUID } from 'crypto';
import { extname } from 'path';
import { Type } from 'class-transformer';
import { IsNotEmpty, IsNumber, IsOptional, IsString, Max, Min } from 'class-validator';

import { JwtAuthGuard } from '@/common/guards/jwt-auth.guard';
import { CurrentUser } from '@/common/decorators/current-user.decorator';
import {
  FILE_STORAGE,
  FileStorage,
} from '@/common/storage/domain/interface/file-storage.interface';

import { CreateReviewCommand } from '@/modules/reviews/application/command/create-review.command';
import { DeleteReviewCommand } from '@/modules/reviews/application/command/delete-review.command';
import { GetCourseReviewsQuery } from '@/modules/reviews/application/query/get-course-reviews.query';
import { CheckReviewEligibilityQuery } from '@/modules/reviews/application/query/check-review-eligibility.query';
import { ReviewDtoMapper } from '@/modules/reviews/presentation/mappers/review-dto.mapper';
import { ReviewOrmEntity } from '@/modules/reviews/infrastructure/entity/review.orm-entity';

export class CreateReviewDto {
  @Type(() => Number)
  @IsNumber()
  @Min(1)
  @Max(5)
  @IsNotEmpty()
  rating: number;

  @IsOptional()
  @IsString()
  comment?: string;

  @IsOptional()
  existingImageUrls?: string | string[];
}

@Controller('reviews')
export class StudentReviewsController {
  constructor(
    private readonly commandBus: CommandBus,
    private readonly queryBus: QueryBus,
    private readonly db: DataSource,
    @Inject(FILE_STORAGE)
    private readonly fileStorage: FileStorage,
  ) {}

  @UseGuards(JwtAuthGuard)
  @Get('course/:courseId/eligibility')
  async checkEligibility(
    @CurrentUser('id') userId: number,
    @Param('courseId') courseId: string,
  ) {
    return this.queryBus.execute<
      CheckReviewEligibilityQuery,
      {
        isEnrolled: boolean;
        canReview: boolean;
        hasReviewed: boolean;
        userReview: ReturnType<typeof ReviewDtoMapper.toDto>;
      }
    >(
      new CheckReviewEligibilityQuery(String(userId), courseId),
    );
  }

  /**
   * 1 SINGLE CONSOLIDATED API: Creates or updates review AND uploads attached image files in 1 request!
   */
  @UseGuards(JwtAuthGuard)
  @Post('course/:courseId')
  @UseInterceptors(FilesInterceptor('images', 5))
  async createOrUpdateReview(
    @CurrentUser('id') userId: number,
    @Param('courseId') courseId: string,
    @Body() dto: CreateReviewDto,
    @Req()
    req: {
      body?: {
        rating?: unknown;
        existingImageUrls?: string | string[];
        comment?: string;
      };
    },
    @UploadedFiles() files?: Express.Multer.File[],
  ) {
    // Robust rating extraction (from dto or req.body in case of multipart form data)
    const rawRating = dto.rating ?? req?.body?.rating;
    const parsedRating = Number(rawRating);

    if (isNaN(parsedRating) || parsedRating < 1 || parsedRating > 5) {
      throw new BadRequestException('Số sao đánh giá phải từ 1 đến 5');
    }

    const imageUrls: string[] = [];

    // Parse existing image URLs if provided (for review editing)
    const rawExisting = dto.existingImageUrls ?? req?.body?.existingImageUrls;
    if (rawExisting) {
      if (Array.isArray(rawExisting)) {
        imageUrls.push(...rawExisting);
      } else {
        imageUrls.push(rawExisting);
      }
    }

    // Upload newly attached image files directly to Cloud R2 Storage
    if (files && files.length > 0) {
      for (const file of files) {
        const ext = extname(file.originalname).toLowerCase() || '.png';
        const key = `reviews/${userId}/${Date.now()}-${randomUUID()}${ext}`;

        await this.fileStorage.upload({
          key,
          body: file.buffer,
          contentType: file.mimetype,
        });

        const publicUrl = this.fileStorage.getPublicUrl(key);
        if (publicUrl) {
          imageUrls.push(publicUrl);
        }
      }
    }

    const commentText = dto.comment ?? req?.body?.comment ?? undefined;

    const result = await this.commandBus.execute<
      CreateReviewCommand,
      ReviewOrmEntity | null
    >(
      new CreateReviewCommand(
        String(userId),
        courseId,
        parsedRating,
        commentText,
        imageUrls,
      ),
    );

    return ReviewDtoMapper.toDto(result);
  }

  @Get('course/:courseId')
  @UseGuards(JwtOptionalAuthGuard)
  async getCourseReviews(
    @CurrentUser('id') userId: number | undefined,
    @Param('courseId') courseId: string,
    @Query('page') page?: string,
    @Query('limit') limit?: string,
    @Query('rating') rating?: string,
    @Query('sortOrder') sortOrder?: 'asc' | 'desc',
    @Query('hasImage') hasImage?: string,
  ) {
    await requireSuspendedCourseAccess(this.db, courseId, userId);
    return this.queryBus.execute<
      GetCourseReviewsQuery,
      {
        data: ReturnType<typeof ReviewDtoMapper.toDtoList>;
        stats: {
          averageRating: number;
          totalReviews: number;
          starCounts: Record<number, number>;
        };
        meta: {
          page: number;
          limit: number;
          total: number;
          totalPages: number;
        };
      }
    >(
      new GetCourseReviewsQuery(
        courseId,
        page ? Number(page) : 1,
        limit ? Number(limit) : 10,
        rating ? Number(rating) : undefined,
        sortOrder ?? 'desc',
        hasImage === 'true' || hasImage === '1',
      ),
    );
  }

  @UseGuards(JwtAuthGuard)
  @Delete(':id')
  async deleteReview(
    @CurrentUser('id') userId: number,
    @Param('id') id: string,
  ) {
    return this.commandBus.execute<DeleteReviewCommand, { success: boolean }>(
      new DeleteReviewCommand(id, String(userId)),
    );
  }
}
