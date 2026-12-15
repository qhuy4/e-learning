import { QueryHandler, IQueryHandler } from '@nestjs/cqrs';
import { GetAllDictationsQuery } from '../query/get-all-dictations.query';
import { Inject } from '@nestjs/common';
import { IDictationRepository, DICTATION_REPOSITORY } from '../../domain/repository/dictation.repository';
import { IDictationSentenceRepository, DICTATION_SENTENCE_REPOSITORY } from '../../domain/repository/dictation-sentence.repository';

@QueryHandler(GetAllDictationsQuery)
export class GetAllDictationsHandler implements IQueryHandler<GetAllDictationsQuery> {
  constructor(
    @Inject(DICTATION_REPOSITORY) private dictRepo: IDictationRepository,
    @Inject(DICTATION_SENTENCE_REPOSITORY) private sentenceRepo: IDictationSentenceRepository,
  ) {}

  async execute() {
    const dictations = await this.dictRepo.findAll();
    return Promise.all(
      dictations.map(async (d: any) => {
        const sentences = await this.sentenceRepo.findByDictationId(Number(d.id));
        return {
          ...d,
          sentenceCount: sentences.length,
          sentences: sentences.sort((a, b) => a.position - b.position),
        };
      })
    );
  }
}
