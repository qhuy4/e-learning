import { ArrayNotEmpty, IsArray, IsInt, IsOptional, Min, ValidateNested } from 'class-validator';
import { Type } from 'class-transformer';

class CreateOrderItemDto {
  @IsInt()
  @Min(1)
  @Type(() => Number)
  courseId: number;
}

export class CreateOrderDto {
  @IsInt()
  @Min(1)
  @Type(() => Number)
  @IsOptional()
  couponId?: number;

  @IsArray()
  @ArrayNotEmpty()
  @ValidateNested({ each: true })
  @Type(() => CreateOrderItemDto)
  items: CreateOrderItemDto[];
}
