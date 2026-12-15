import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  ParseEnumPipe,
  ParseIntPipe,
  ParseUUIDPipe,
  Patch,
  Post,
  Put,
  Query,
  Req,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { CommandBus, QueryBus } from '@nestjs/cqrs';
import { FileInterceptor } from '@nestjs/platform-express';
import { createHmac } from 'node:crypto';
import type { Request } from 'express';
import { CurrentUser } from '@/common/decorators/current-user.decorator';
import { Roles } from '@/common/decorators/roles.decorator';
import { Role } from '@/common/enum/role.enum';
import { JwtAuthGuard } from '@/common/guards/jwt-auth.guard';
import { RolesGuard } from '@/common/guards/roles.guard';
import {
  BlogActionDto,
  BlogListDto,
  BlogTermDto,
  CreateBlogDto,
  SaveBlogDto,
  TermKind,
} from '../application/blog.dto';
import { BlogCommand, BlogQuery } from '../application/blog.handlers';
import { BlogStatsFilters } from '../application/blog-stats-range';
import type { BlogActor } from '../infrastructure/blog-write.repository';
import { BLOG_IMAGE_LIMIT, BlogMediaService } from './blog-media.service';

const Kinds = { Category: 'category', Tag: 'tag' } as const;
const kindPipe = new ParseEnumPipe(Kinds);

@Controller('blog')
export class PublicBlogController {
  constructor(
    private readonly queries: QueryBus,
    private readonly commands: CommandBus,
    private readonly config: ConfigService,
  ) {}
  @Get('posts')
  list(@Query() filters: BlogListDto) {
    return this.queries.execute(new BlogQuery({ type: 'list', filters }));
  }
  @Get('featured')
  featured() {
    return this.queries.execute(new BlogQuery({ type: 'featured' }));
  }
  @Get('terms')
  terms() {
    return this.queries.execute(new BlogQuery({ type: 'terms' }));
  }
  @Get('posts/:slug')
  article(@Param('slug') slug: string) {
    return this.queries.execute(new BlogQuery({ type: 'article', slug }));
  }
  @Post('posts/:slug/view')
  @HttpCode(200)
  view(@Param('slug') slug: string, @Req() req: Request) {
    const secret = this.config.getOrThrow<string>('JWT_SECRET');
    const day = new Date().toISOString().slice(0, 10);
    const visitorHash = createHmac('sha256', secret)
      .update('blog-views:' + day)
      .update(JSON.stringify([req.ip, req.get('user-agent')?.slice(0, 300)]))
      .digest('hex');
    return this.commands.execute(
      new BlogCommand({ type: 'view', slug, visitorHash }),
    );
  }
}

@Controller('blog/studio')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(Role.ADMIN, Role.INSTRUCTOR)
export class BlogStudioController {
  constructor(
    private readonly queries: QueryBus,
    private readonly commands: CommandBus,
    private readonly media: BlogMediaService,
  ) {}
  @Get('stats')
  stats(@CurrentUser() actor: BlogActor, @Query() filters: BlogStatsFilters) {
    return this.queries.execute(
      new BlogQuery({ type: 'studioStats', actor, filters }),
    );
  }
  @Get('posts')
  list(@CurrentUser() actor: BlogActor, @Query() filters: BlogListDto) {
    return this.queries.execute(
      new BlogQuery({ type: 'list', actor, filters }),
    );
  }
  @Post('posts')
  create(@CurrentUser() actor: BlogActor, @Body() dto: CreateBlogDto) {
    return this.commands.execute(
      new BlogCommand({ type: 'create', actor, title: dto.title }),
    );
  }
  @Get('posts/:id')
  detail(
    @CurrentUser() actor: BlogActor,
    @Param('id', ParseIntPipe) id: number,
  ) {
    return this.queries.execute(new BlogQuery({ type: 'work', actor, id }));
  }
  @Put('posts/:id')
  save(
    @CurrentUser() actor: BlogActor,
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: SaveBlogDto,
  ) {
    return this.commands.execute(
      new BlogCommand({ type: 'save', actor, id, dto }),
    );
  }
  @Post('posts/:id/actions')
  @HttpCode(200)
  action(
    @CurrentUser() actor: BlogActor,
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: BlogActionDto,
  ) {
    return this.commands.execute(
      new BlogCommand({ type: 'action', actor, id, dto }),
    );
  }
  @Get('courses')
  courses(@Query('q') query?: string) {
    return this.queries.execute(
      new BlogQuery({
        type: 'courses',
        query: typeof query === 'string' ? query.slice(0, 120) : '',
      }),
    );
  }
  @Get('inbox')
  inbox(@CurrentUser() actor: BlogActor) {
    return this.queries.execute(new BlogQuery({ type: 'inbox', actor }));
  }
  @Patch('inbox/:id/read')
  readNotice(
    @CurrentUser() actor: BlogActor,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.commands.execute(
      new BlogCommand({ type: 'readNotice', actor, id }),
    );
  }
  @Post('media')
  @UseInterceptors(
    FileInterceptor('file', {
      limits: { fileSize: BLOG_IMAGE_LIMIT, files: 1, fields: 0 },
    }),
  )
  upload(@UploadedFile() file: Express.Multer.File) {
    return this.media.upload(file);
  }
}

@Controller('blog/admin')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(Role.ADMIN)
export class BlogAdminController {
  constructor(
    private readonly queries: QueryBus,
    private readonly commands: CommandBus,
  ) {}
  @Get('stats')
  stats() {
    return this.queries.execute(new BlogQuery({ type: 'stats' }));
  }
  @Get('terms')
  terms() {
    return this.queries.execute(new BlogQuery({ type: 'adminTerms' }));
  }
  @Post('terms/:kind')
  createTerm(
    @Param('kind', kindPipe) kind: TermKind,
    @Body() dto: BlogTermDto,
  ) {
    return this.commands.execute(
      new BlogCommand({ type: 'saveTerm', kind, name: dto.name }),
    );
  }
  @Patch('terms/:kind/:id')
  editTerm(
    @Param('kind', kindPipe) kind: TermKind,
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: BlogTermDto,
  ) {
    return this.commands.execute(
      new BlogCommand({ type: 'saveTerm', kind, id, name: dto.name }),
    );
  }
  @Delete('terms/:kind/:id')
  deleteTerm(
    @Param('kind', kindPipe) kind: TermKind,
    @Param('id', ParseIntPipe) id: number,
  ) {
    return this.commands.execute(
      new BlogCommand({ type: 'deleteTerm', kind, id }),
    );
  }
}
