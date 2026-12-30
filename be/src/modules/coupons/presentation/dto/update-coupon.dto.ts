import {
  IsString,
  IsNumber,
  IsOptional,
} from 'class-validator';

import { CouponTermsDto } from './coupon-terms.dto';

export class UpdateCouponDto extends CouponTermsDto {
  @IsOptional()
  @IsString()
  code?: string;

  @IsOptional()
  @IsString()
  discountType?: string;

  @IsOptional()
  @IsNumber()
  discountValue?: number;

}
