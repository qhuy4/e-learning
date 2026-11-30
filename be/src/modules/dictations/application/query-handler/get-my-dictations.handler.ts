import { QueryHandler, IQueryHandler } from '@nestjs/cqrs';
import { GetMyDictationsQuery } from '../query/get-my-dictations.query';
import { Inject } from '@nestjs/common';
import { IDictationRepository, DICTATION_REPOSITORY } from '../../domain/repository/dictation.repository';
import { IDictationSentenceRepository, DICTATION_SENTENCE_REPOSITORY } from '../../domain/repository/dictation-sentence.repository';

@QueryHandler(GetMyDictationsQuery)
export class GetMyDictationsHandler implements IQueryHandler<GetMyDictationsQuery> {
  constructor(
    @Inject(DICTATION_REPOSITORY) private dictRepo: IDictationRepository,
    @Inject(DICTATION_SENTENCE_REPOSITORY) private sentenceRepo: IDictationSentenceRepository,
  ) {}

  async execute(query: GetMyDictationsQuery) {
    const dictations = await this.dictRepo.findByCreator(Number(query.userId));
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
