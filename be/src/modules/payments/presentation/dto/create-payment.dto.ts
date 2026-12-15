import { IsEnum, IsInt, IsNumber, IsOptional, IsString, Min } from 'class-validator';
import { Type } from 'class-transformer';
import { PaymentGateway } from '@/modules/payments/domain/enum/payment-gateway.enum';

export class CreatePaymentDto {
  @IsInt()
  @Min(1)
  @Type(() => Number)
  orderId: number;

  @IsEnum(PaymentGateway)
  gateway: PaymentGateway;

  @IsNumber()
  @IsOptional()
  @Min(0)
  @Type(() => Number)
  amount?: number;

  @IsString()
  @IsOptional()
  currency?: string;

  @IsString()
  @IsOptional()
  description?: string;
}
