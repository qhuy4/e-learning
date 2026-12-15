import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsIn,
  IsInt,
  IsObject,
  IsOptional,
  IsString,
  Length,
  Max,
  MaxLength,
  Min,
} from 'class-validator';

export const BLOG_STATUSES = [
  'DRAFT',
  'PENDING_REVIEW',
  'REJECTED',
  'PUBLISHED',
  'ARCHIVED',
] as const;
export type BlogStatus = (typeof BLOG_STATUSES)[number];
export const TERM_KINDS = ['category', 'tag'] as const;
export type TermKind = (typeof TERM_KINDS)[number];

export class CreateBlogDto {
  @IsOptional() @IsString() @MaxLength(200) title?: string;
}

export class SaveBlogDto {
  @IsString() @MaxLength(200) title: string;
  @IsInt() @Min(1) revisionId: number;
  @IsInt() @Min(1) version: number;
  @IsString() @MaxLength(400) excerpt: string;
  @IsOptional() @IsString() @MaxLength(2048) coverUrl?: string | null;
  @IsString() @MaxLength(120) seoTitle: string;
  @IsString() @MaxLength(240) seoDescription: string;
  @IsOptional() @IsInt() @Min(1) categoryId?: number | null;
  @IsArray()
  @ArrayMaxSize(15)
  @IsInt({ each: true })
  @Min(1, { each: true })
  tagIds: number[];
  @IsArray()
  @ArrayMaxSize(8)
  @IsInt({ each: true })
  @Min(1, { each: true })
  courseIds: number[];
  @IsObject() content: Record<string, unknown>;
  @IsOptional() @IsString() @MaxLength(1000) editReason?: string;
}

export const BLOG_ACTIONS = [
  'draft',
  'submit',
  'publish',
  'reject',
  'archive',
  'restore',
  'feature',
  'unfeature',
  'deleteDraft',
  'delete',
] as const;
export type BlogAction = (typeof BLOG_ACTIONS)[number];

export class BlogActionDto {
  @IsIn(BLOG_ACTIONS) action: BlogAction;
  @IsOptional() @IsInt() @Min(1) revisionId?: number;
  @IsOptional() @IsInt() @Min(1) version?: number;
  @IsOptional() @IsString() @MaxLength(1000) reason?: string;
}

export class BlogListDto {
  @Type(() => Number) @IsInt() @Min(1) @Max(100000) @IsOptional() page = 1;
  @Type(() => Number) @IsInt() @Min(1) @Max(50) @IsOptional() limit = 12;
  @IsString() @MaxLength(120) @IsOptional() q?: string;
  @IsString() @MaxLength(120) @IsOptional() category?: string;
  @IsString() @MaxLength(120) @IsOptional() tag?: string;
  @IsIn(BLOG_STATUSES) @IsOptional() status?: BlogStatus;
}

export class BlogTermDto {
  @IsString() @Length(1, 100) name: string;
}
