import {
  IsString,
  IsNumber,
  IsOptional,
} from 'class-validator';

import { CouponTermsDto } from './coupon-terms.dto';

export class CreateCouponDto extends CouponTermsDto {
  @IsString()
  code: string;

  @IsString()
  discountType: string;

  @IsNumber()
  discountValue: number;

  @IsOptional()
  @IsString()
  couponOwnerType?: string;
}
