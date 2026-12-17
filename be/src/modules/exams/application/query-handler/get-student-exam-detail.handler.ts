import { loadExamSections } from './load-exam-sections';
import { QueryHandler, IQueryHandler } from '@nestjs/cqrs';
import { Inject, NotFoundException, BadRequestException } from '@nestjs/common';
import { GetStudentExamDetailQuery } from '../query/get-student-exam-detail.query';
import {
  IExamRepository,
  EXAM_REPOSITORY,
} from '../../domain/repository/exam.repository';
import {
  IExamSectionRepository,
  EXAM_SECTION_REPOSITORY,
} from '../../domain/repository/exam-section.repository';
import {
  IExamGroupMaterialRepository,
  EXAM_GROUP_MATERIAL_REPOSITORY,
} from '../../domain/repository/exam-group-material.repository';
import {
  IExamQuestionRepository,
  EXAM_QUESTION_REPOSITORY,
} from '../../domain/repository/exam-question.repository';
import {
  IExamOptionRepository,
  EXAM_OPTION_REPOSITORY,
} from '../../domain/repository/exam-option.repository';
import {
  IExamQuestionGroupRepository,
  EXAM_QUESTION_GROUP_REPOSITORY,
} from '../../domain/repository/exam-question-group.repository';
import { ExamStatus } from '../../domain/enums/exam-status.enum';

@QueryHandler(GetStudentExamDetailQuery)
export class GetStudentExamDetailHandler implements IQueryHandler<GetStudentExamDetailQuery> {
  constructor(
    @Inject(EXAM_REPOSITORY)
    private readonly examRepo: IExamRepository,
    @Inject(EXAM_SECTION_REPOSITORY)
    private readonly examSectionRepo: IExamSectionRepository,
    @Inject(EXAM_GROUP_MATERIAL_REPOSITORY)
    private readonly groupMaterialRepo: IExamGroupMaterialRepository,
    @Inject(EXAM_QUESTION_REPOSITORY)
    private readonly examQuestionRepo: IExamQuestionRepository,
    @Inject(EXAM_OPTION_REPOSITORY)
    private readonly examOptionRepo: IExamOptionRepository,
    @Inject(EXAM_QUESTION_GROUP_REPOSITORY)
    private readonly groupRepo: IExamQuestionGroupRepository,
  ) {}

  async execute(query: GetStudentExamDetailQuery) {
    // findByIdWithTypeName → response includes examTypeName + examFormatName
    // (loại đề / định dạng đề) so the FE detail page can display them.
    const exam = await this.examRepo.findByIdWithTypeName(query.id);
    if (!exam) {
      throw new NotFoundException('Exam not found');
    }
    if (exam.status !== ExamStatus.PUBLISHED) {
      throw new BadRequestException('Exam is not published');
    }

    const sectionsWithDetails = await loadExamSections(query.id, {
      examSectionRepo: this.examSectionRepo,
      groupMaterialRepo: this.groupMaterialRepo,
      examQuestionRepo: this.examQuestionRepo,
      examOptionRepo: this.examOptionRepo,
      groupRepo: this.groupRepo,
    });
    return { ...exam, sections: sectionsWithDetails };
  }
}
