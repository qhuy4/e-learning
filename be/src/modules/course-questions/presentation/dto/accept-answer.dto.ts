import { IsBoolean, IsOptional } from 'class-validator';

export class AcceptAnswerDto {
  /** true = chấp nhận, false = bỏ chấp nhận. Mặc định true. */
  @IsOptional()
  @IsBoolean()
  accepted?: boolean;
}
