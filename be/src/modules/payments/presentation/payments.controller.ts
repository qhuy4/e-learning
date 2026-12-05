import {
  Body,
  Controller,
  Get,
  Headers,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { CommandBus, QueryBus } from '@nestjs/cqrs';
import { JwtAuthGuard } from '@/common/guards/jwt-auth.guard';
import { RolesGuard } from '@/common/guards/roles.guard';
import { Roles } from '@/common/decorators/roles.decorator';
import { Role } from '@/common/enum/role.enum';
import { CurrentUser } from '@/common/decorators/current-user.decorator';
import { PaginationDto } from '@/common/pagination/pagination.dto';

import { ProcessPaymentCommand } from '@/modules/payments/application/command/process-payment.command';
import { CancelPaymentCommand } from '@/modules/payments/application/command/cancel-payment.command';
import { RefundPaymentCommand } from '@/modules/payments/application/command/refund-payment.command';
import { RetryPaymentCommand } from '@/modules/payments/application/command/retry-payment.command';

import { GetPaymentByIdQuery } from '@/modules/payments/application/query/get-payment-by-id.query';
import { GetPaymentByOrderIdQuery } from '@/modules/payments/application/query/get-payment-by-order-id.query';
import { GetPaymentsQuery } from '@/modules/payments/application/query/get-payments.query';

import { CreatePaymentDto } from '@/modules/payments/presentation/dto/create-payment.dto';
import { RefundPaymentDto } from '@/modules/payments/presentation/dto/payment-action.dto';

@Controller('payments')
@UseGuards(JwtAuthGuard)
export class PaymentsController {
  constructor(
    private readonly commandBus: CommandBus,
    private readonly queryBus: QueryBus,
  ) {}

  @Post()
  processPayment(@CurrentUser('id') userId: number, @Body() dto: CreatePaymentDto, @Headers('idempotency-key') key?: string) {
    return this.commandBus.execute(
      new ProcessPaymentCommand({
        orderId: dto.orderId,
        userId,
        idempotencyKey: key,
        gateway: dto.gateway,
        description: dto.description,
      }),
    );
  }

  @Get()
  @UseGuards(RolesGuard)
  @Roles(Role.ADMIN)
  findAll(
    @Query() query: PaginationDto,
    @Query('orderId') orderId?: number,
    @Query('status') status?: string,
    @Query('gateway') gateway?: string,
  ) {
    return this.queryBus.execute(
      new GetPaymentsQuery({
        page: query.page,
        limit: query.limit,
        orderId,
        status: status ? Number(status) : undefined,
        gateway,
      }),
    );
  }

  @Get(':id')
  @UseGuards(RolesGuard)
  @Roles(Role.ADMIN)
  findOne(@Param('id', ParseIntPipe) id: number) {
    return this.queryBus.execute(new GetPaymentByIdQuery(id));
  }

  @Get('order/:orderId')
  @UseGuards(RolesGuard)
  @Roles(Role.ADMIN)
  findByOrderId(@Param('orderId', ParseIntPipe) orderId: number) {
    return this.queryBus.execute(new GetPaymentByOrderIdQuery(orderId));
  }

  @Patch(':id/cancel')
  @UseGuards(RolesGuard)
  @Roles(Role.ADMIN)
  cancel(@Param('id', ParseIntPipe) id: number) {
    return this.commandBus.execute(new CancelPaymentCommand(id));
  }

  @Post(':id/refund')
  @UseGuards(RolesGuard)
  @Roles(Role.ADMIN)
  refund(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: RefundPaymentDto,
  ) {
    return this.commandBus.execute(
      new RefundPaymentCommand({ id, reason: dto.reason }),
    );
  }

  @Post(':id/retry')
  @UseGuards(RolesGuard)
  @Roles(Role.ADMIN)
  retry(
    @Param('id', ParseIntPipe) id: number,
    @Body('gateway') gateway?: string,
  ) {
    return this.commandBus.execute(
      new RetryPaymentCommand({
        paymentId: id,
        gateway: gateway as any,
      }),
    );
  }
}
