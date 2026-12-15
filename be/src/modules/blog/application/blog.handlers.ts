import {
  CommandHandler,
  ICommandHandler,
  IQueryHandler,
  QueryHandler,
} from '@nestjs/cqrs';
import { BlogActionDto, BlogListDto, SaveBlogDto, TermKind } from './blog.dto';
import {
  BlogActor,
  BlogWriteRepository,
} from '../infrastructure/blog-write.repository';
import { BlogReadRepository } from '../infrastructure/blog-read.repository';
import { BlogStatsRepository } from '../infrastructure/blog-stats.repository';
import type { BlogStatsFilters } from './blog-stats-range';

type Mutation =
  | { type: 'create'; actor: BlogActor; title?: string }
  | { type: 'save'; actor: BlogActor; id: number; dto: SaveBlogDto }
  | { type: 'action'; actor: BlogActor; id: number; dto: BlogActionDto }
  | { type: 'saveTerm'; kind: TermKind; id?: number; name: string }
  | { type: 'deleteTerm'; kind: TermKind; id: number }
  | { type: 'view'; slug: string; visitorHash: string }
  | { type: 'readNotice'; actor: BlogActor; id: string };

export class BlogCommand {
  constructor(readonly input: Mutation) {}
}

@CommandHandler(BlogCommand)
export class BlogCommandHandler implements ICommandHandler<BlogCommand> {
  constructor(
    private readonly writes: BlogWriteRepository,
    private readonly reads: BlogReadRepository,
  ) {}
  execute({ input }: BlogCommand) {
    switch (input.type) {
      case 'create':
        return this.writes.create(input.actor, input.title);
      case 'save':
        return this.writes.save(input.actor, input.id, input.dto);
      case 'action':
        return this.writes.action(input.actor, input.id, input.dto);
      case 'saveTerm':
        return this.writes.saveTerm(input.kind, input.name, input.id);
      case 'deleteTerm':
        return this.writes.deleteTerm(input.kind, input.id);
      case 'view':
        return this.reads.view(input.slug, input.visitorHash);
      case 'readNotice':
        return this.writes.readNotice(input.actor, input.id);
    }
  }
}

type Selection =
  | { type: 'list'; filters: BlogListDto; actor?: BlogActor }
  | { type: 'featured' | 'stats' | 'adminTerms' }
  | { type: 'studioStats'; actor: BlogActor; filters: BlogStatsFilters }
  | { type: 'article'; slug: string }
  | { type: 'work'; actor: BlogActor; id: number }
  | { type: 'inbox'; actor: BlogActor }
  | { type: 'terms'; kind?: TermKind }
  | { type: 'courses'; query: string };

export class BlogQuery {
  constructor(readonly input: Selection) {}
}

@QueryHandler(BlogQuery)
export class BlogQueryHandler implements IQueryHandler<BlogQuery> {
  constructor(
    private readonly reads: BlogReadRepository,
    private readonly statistics: BlogStatsRepository,
  ) {}
  execute({ input }: BlogQuery) {
    switch (input.type) {
      case 'list':
        return this.reads.list(input.filters, input.actor);
      case 'featured':
        return this.reads.featured();
      case 'article':
        return this.reads.article(input.slug);
      case 'work':
        return this.reads.work(input.actor, input.id);
      case 'terms':
        return this.reads.terms(input.kind);
      case 'adminTerms':
        return this.reads.adminTerms();
      case 'stats':
        return this.reads.stats();
      case 'studioStats':
        return this.statistics.report(input.actor, input.filters);
      case 'courses':
        return this.reads.courses(input.query);
      case 'inbox':
        return this.reads.inbox(input.actor);
    }
  }
}
