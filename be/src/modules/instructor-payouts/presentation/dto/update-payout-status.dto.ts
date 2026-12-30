import { IsIn, IsOptional, IsString, IsDateString } from 'class-validator';
import { PayoutStatus } from '../../domain/enum/payout-status.enum';

export class UpdatePayoutStatusDto {
  @IsIn(Object.values(PayoutStatus))
  status: number;

  @IsOptional()
  @IsString()
  transactionRef?: string;

  @IsOptional()
  @IsDateString()
  paidAt?: string;

  @IsOptional()
  @IsString()
  note?: string;
}
