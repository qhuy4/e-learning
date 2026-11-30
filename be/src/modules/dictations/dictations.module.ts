import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { CqrsModule } from '@nestjs/cqrs';
import { DictationOrmEntity } from './infrastructure/entity/dictation.orm-entity';
import { LessonDictationOrmEntity } from './infrastructure/entity/lesson-dictation.orm-entity';
import { DictationSentenceOrmEntity } from './infrastructure/entity/dictation-sentence.orm-entity';

import { TeacherDictationController } from './presentation/controllers/teacher-dictation.controller';
import { StudentDictationController } from './presentation/controllers/student-dictation.controller';
import { AdminDictationController } from './presentation/controllers/admin-dictation.controller';

import { DictationRepository } from './infrastructure/repository/dictation.repository';
import { LessonDictationRepository } from './infrastructure/repository/lesson-dictation.repository';
import { DictationSentenceRepository } from './infrastructure/repository/dictation-sentence.repository';

import { CreateDictationHandler } from './application/command-handler/create-dictation.handler';
import { UpdateDictationHandler } from './application/command-handler/update-dictation.handler';
import { DeleteDictationHandler } from './application/command-handler/delete-dictation.handler';
import { AttachDictationHandler } from './application/command-handler/attach-dictation.handler';
import { DetachDictationHandler } from './application/command-handler/detach-dictation.handler';

import { GetDictationByIdHandler } from './application/query-handler/get-dictation-by-id.handler';
import { GetLessonDictationsHandler } from './application/query-handler/get-lesson-dictations.handler';
import { GetMyDictationsHandler } from './application/query-handler/get-my-dictations.handler';
import { GetAllDictationsHandler } from './application/query-handler/get-all-dictations.handler';

import { DICTATION_REPOSITORY } from './domain/repository/dictation.repository';
import { LESSON_DICTATION_REPOSITORY } from './domain/repository/lesson-dictation.repository';
import { DICTATION_SENTENCE_REPOSITORY } from './domain/repository/dictation-sentence.repository';

import { StorageModule } from '@/common/storage/storage.module';

@Module({
  imports: [
    CqrsModule,
    StorageModule,
    TypeOrmModule.forFeature([
      DictationOrmEntity,
      LessonDictationOrmEntity,
      DictationSentenceOrmEntity
    ])
  ],
  controllers: [
    TeacherDictationController,
    StudentDictationController,
    AdminDictationController
  ],
  providers: [
    { provide: DICTATION_REPOSITORY, useClass: DictationRepository },
    { provide: LESSON_DICTATION_REPOSITORY, useClass: LessonDictationRepository },
    { provide: DICTATION_SENTENCE_REPOSITORY, useClass: DictationSentenceRepository },
    CreateDictationHandler,
    UpdateDictationHandler,
    DeleteDictationHandler,
    AttachDictationHandler,
    DetachDictationHandler,
    GetDictationByIdHandler,
    GetLessonDictationsHandler,
    GetMyDictationsHandler,
    GetAllDictationsHandler
  ]
})
export class DictationsModule {}
