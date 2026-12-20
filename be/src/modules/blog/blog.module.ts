import { Module } from '@nestjs/common';
import { CqrsModule } from '@nestjs/cqrs';
import { StorageModule } from '@/common/storage/storage.module';
import { AuthModule } from '@/modules/auth/auth.module';
import { NotificationsModule } from '@/modules/notifications/notifications.module';
import {
  BlogCommandHandler,
  BlogQueryHandler,
} from './application/blog.handlers';
import { BlogWriteRepository } from './infrastructure/blog-write.repository';
import { BlogReadRepository } from './infrastructure/blog-read.repository';
import { BlogStatsRepository } from './infrastructure/blog-stats.repository';
import {
  BlogAdminController,
  BlogStudioController,
  PublicBlogController,
} from './presentation/blog.controller';
import { BlogMediaService } from './presentation/blog-media.service';

@Module({
  imports: [CqrsModule, AuthModule, StorageModule, NotificationsModule],
  controllers: [
    PublicBlogController,
    BlogStudioController,
    BlogAdminController,
  ],
  providers: [
    BlogCommandHandler,
    BlogQueryHandler,
    BlogWriteRepository,
    BlogReadRepository,
    BlogStatsRepository,
    BlogMediaService,
  ],
})
export class BlogModule {}
