import type { IExamSectionRepository } from '../../domain/repository/exam-section.repository';
import type { IExamGroupMaterialRepository } from '../../domain/repository/exam-group-material.repository';
import type { IExamQuestionRepository } from '../../domain/repository/exam-question.repository';
import type { IExamOptionRepository } from '../../domain/repository/exam-option.repository';
import type { IExamQuestionGroupRepository } from '../../domain/repository/exam-question-group.repository';

interface ExamSectionRepositories {
  examSectionRepo: IExamSectionRepository;
  groupMaterialRepo: IExamGroupMaterialRepository;
  examQuestionRepo: IExamQuestionRepository;
  examOptionRepo: IExamOptionRepository;
  groupRepo: IExamQuestionGroupRepository;
}

export async function loadExamSections(
  examId: number,
  {
    examSectionRepo,
    groupMaterialRepo,
    examQuestionRepo,
    examOptionRepo,
    groupRepo,
  }: ExamSectionRepositories,
) {
  const sections = await examSectionRepo.findByExamId(examId);

  const sectionsWithDetails = await Promise.all(
    sections.map(async (section) => {
      const groups = await groupRepo.findBySectionId(section.id!);
      const directQuestions = await examQuestionRepo.findBySectionId(
        section.id!,
      );

      const directQuestionsWithOptions = await Promise.all(
        directQuestions.map(async (question) => {
          const options = await examOptionRepo.findByQuestionId(question.id!);
          return { ...question, options };
        }),
      );

      const groupsWithDetails = await Promise.all(
        groups.map(async (group) => {
          const materials = await groupMaterialRepo.findByGroupId(group.id!);
          const questions = await examQuestionRepo.findByGroupId(group.id!);
          const questionsWithOptions = await Promise.all(
            questions.map(async (question) => {
              const options = await examOptionRepo.findByQuestionId(
                question.id!,
              );
              return { ...question, options };
            }),
          );
          return {
            ...group,
            materials,
            questions: questionsWithOptions,
          };
        }),
      );

      return {
        ...section,
        questions: directQuestionsWithOptions,
        groups: groupsWithDetails,
      };
    }),
  );

  return sectionsWithDetails;
}
