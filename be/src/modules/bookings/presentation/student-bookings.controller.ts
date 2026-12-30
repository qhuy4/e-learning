import {
  Body,
  Controller,
  Get,
  Headers,
  BadRequestException,
  Param,
  ParseIntPipe,
  Post,
  Query,
  Req,
  Res,
  UseGuards,
} from '@nestjs/common';
import { QueryBus } from '@nestjs/cqrs';
import { Request, Response } from 'express';
import { JwtAuthGuard } from '@/common/guards/jwt-auth.guard';
import { CurrentUser } from '@/common/decorators/current-user.decorator';
import { GetBookingsQuery } from '@/modules/bookings/application/query/get-bookings.query';
import { CreateBookingCheckoutDto } from '@/modules/bookings/presentation/dto/create-booking-checkout.dto';
import { BookingCheckoutService } from '@/modules/bookings/application/booking-checkout.service';

@Controller('bookings')
@UseGuards(JwtAuthGuard)
export class StudentBookingsController {
  constructor(
    private readonly queryBus: QueryBus,
    private readonly checkoutService: BookingCheckoutService,
  ) {}

  @Post('checkout/:instructorId')
  async checkout(
    @CurrentUser('id') studentId: number,
    @Param('instructorId', ParseIntPipe) instructorId: number,
    @Body() dto: CreateBookingCheckoutDto,
    @Headers('idempotency-key') idempotencyKey?: string,
  ) {
    return this.checkoutService.createCheckout({
      studentId,
      instructorId,
      ...dto,
      idempotencyKey,
    });
  }

  @Get('checkout/:instructorId/status')
  getCheckoutStatus(
    @CurrentUser('id') studentId: number,
    @Param('instructorId', ParseIntPipe) instructorId: number,
    @Headers('idempotency-key') idempotencyKey?: string,
  ) {
    if (!idempotencyKey || idempotencyKey.length > 128) return null;
    return this.checkoutService.getCheckoutStatus(studentId, instructorId, idempotencyKey);
  }

  @Get(':id/payment-status')
  getPaymentStatus(
    @CurrentUser('id') studentId: number,
    @Param('id', ParseIntPipe) bookingId: number,
  ) {
    return this.checkoutService.getPaymentStatus(studentId, bookingId);
  }

  @Get()
  findAll(
    @CurrentUser('id') studentId: number,
    @Query('page') page?: string,
    @Query('limit') limit?: string,
    @Query('status') status?: string,
    @Query('bookingDate') bookingDate?: string,
  ) {
    return this.queryBus.execute(
      new GetBookingsQuery(
        page ? parseInt(page, 10) : 1,
        limit ? parseInt(limit, 10) : 10,
        undefined,
        undefined,
        studentId,
        status !== undefined && status !== ''
          ? parseInt(status, 10)
          : undefined,
        bookingDate,
      ),
    );
  }
}

@Controller('bookings/payment')
export class BookingPaymentCallbackController {
  constructor(private readonly checkoutService: BookingCheckoutService) {}

  @Get('vnpay')
  async handleVnpayCallback(@Req() req: Request, @Res() res: Response) {
    if (Object.values(req.query).some((value) => typeof value !== 'string')) {
      throw new BadRequestException('Không thể xác thực kết quả thanh toán.');
    }
    const bookingId = await this.checkoutService.processVnpayReturn(
      req.query as Record<string, string>,
    );
    if (!bookingId)
      throw new BadRequestException('Không thể xác thực kết quả thanh toán.');
    const params = new URLSearchParams({
      type: 'booking',
      bookingId: String(bookingId),
    });

    return res.redirect(
      `${process.env.CLIENT_URL ?? 'http://localhost:5173'}/payment/result?${params.toString()}`,
    );
  }
}
