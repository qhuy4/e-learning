import {
  IsArray,
  IsIn,
  IsInt,
  IsNumber,
  IsOptional,
  IsString,
  Min,
} from 'class-validator';
import { Transform, Type } from 'class-transformer';

export class CourseMetadataDto {
  @IsOptional()
  @Transform(({ value }) =>
    value === '' || value == null ? undefined : Number(value),
  )
  @IsInt()
  @Min(1)
  level?: number;

  @IsOptional()
  @Transform(({ value }) =>
    value === '' || value == null ? undefined : Number(value),
  )
  @IsNumber()
  @Min(0)
  price?: number;

  @IsOptional()
  @Transform(({ value }) => {
    if (Array.isArray(value)) return value;
    if (typeof value === 'string') {
      try {
        const parsed = JSON.parse(value);
        return Array.isArray(parsed) ? parsed : [parsed];
      } catch {
        return value ? [value] : [];
      }
    }
    return [];
  })
  @IsArray()
  @Type(() => String)
  categories?: string[];

  @IsOptional()
  @Transform(({ value }) => {
    if (Array.isArray(value)) return value;
    if (typeof value !== 'string') return [];
    try {
      const parsed: unknown = JSON.parse(value);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return value ? value.split(',').map((item) => item.trim()) : [];
    }
  })
  @IsArray()
  @IsString({ each: true })
  @IsIn(
    [
      'grammar',
      'vocabulary',
      'speaking',
      'listening',
      'writing',
      'pronunciation',
      'reading',
    ],
    { each: true },
  )
  skillCodes?: string[];

  @IsOptional()
  @Transform(({ value }) => {
    if (Array.isArray(value))
      return value
        .map((v: unknown) => (typeof v === 'string' ? v.trim() : v))
        .filter((v: unknown) => v !== '');
    if (typeof value !== 'string') return value;
    try {
      const parsed: unknown = JSON.parse(value);
      return Array.isArray(parsed)
        ? parsed
            .map((v: unknown) => (typeof v === 'string' ? v.trim() : v))
            .filter((v: unknown) => v !== '')
        : parsed;
    } catch {
      return value;
    }
  })
  @IsArray()
  @IsString({ each: true })
  benefits?: string[];
}
