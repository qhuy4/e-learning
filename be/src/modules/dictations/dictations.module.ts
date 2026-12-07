import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { CqrsModule } from '@nestjs/cqrs';
import { DictationOrmEntity } from './infrastructure/entity/dictation.orm-entity';
import { DictationSentenceOrmEntity } from './infrastructure/entity/dictation-sentence.orm-entity';

import { StudentDictationController } from './presentation/controllers/student-dictation.controller';
import { AdminDictationController } from './presentation/controllers/admin-dictation.controller';

import { DictationRepository } from './infrastructure/repository/dictation.repository';
import { DictationSentenceRepository } from './infrastructure/repository/dictation-sentence.repository';

import { CreateDictationHandler } from './application/command-handler/create-dictation.handler';
import { UpdateDictationHandler } from './application/command-handler/update-dictation.handler';
import { DeleteDictationHandler } from './application/command-handler/delete-dictation.handler';

import { GetDictationByIdHandler } from './application/query-handler/get-dictation-by-id.handler';
import { GetAllDictationsHandler } from './application/query-handler/get-all-dictations.handler';

import { DICTATION_REPOSITORY } from './domain/repository/dictation.repository';
import { DICTATION_SENTENCE_REPOSITORY } from './domain/repository/dictation-sentence.repository';

import { StorageModule } from '@/common/storage/storage.module';

/**
 * Nghe chép chính tả là kho luyện tập dùng chung (miễn phí cho học viên),
 * nên chỉ quản trị được soạn/sửa/xóa. Giảng viên không tạo bài nghe.
 */
@Module({
  imports: [
    CqrsModule,
    StorageModule,
    TypeOrmModule.forFeature([DictationOrmEntity, DictationSentenceOrmEntity]),
  ],
  controllers: [StudentDictationController, AdminDictationController],
  providers: [
    { provide: DICTATION_REPOSITORY, useClass: DictationRepository },
    { provide: DICTATION_SENTENCE_REPOSITORY, useClass: DictationSentenceRepository },
    CreateDictationHandler,
    UpdateDictationHandler,
    DeleteDictationHandler,
    GetDictationByIdHandler,
    GetAllDictationsHandler,
  ],
})
export class DictationsModule {}
