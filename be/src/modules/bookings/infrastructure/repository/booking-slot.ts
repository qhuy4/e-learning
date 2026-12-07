import { ConflictException } from '@nestjs/common';
import { EntityManager } from 'typeorm';
import { BookingPaymentStatus } from '../../domain/enum/booking-payment-status.enum';

export async function lockBookingDay(
  manager: EntityManager,
  instructorId: number,
  date: string,
) {
  await manager.query('SELECT pg_advisory_xact_lock(hashtextextended($1, 0))', [
    `booking-slot:${instructorId}:${date}`,
  ]);
}

export async function lockBookingForManualChange(
  manager: EntityManager,
  id: number,
) {
  await manager.query('SELECT id FROM bookings WHERE id=$1 FOR UPDATE', [id]);
  const [pending] = await manager.query(
    'SELECT id FROM booking_payments WHERE booking_id=$1 AND status=$2 AND reconcile_after IS NOT NULL',
    [id, BookingPaymentStatus.PENDING],
  );
  if (pending)
    throw new ConflictException('Lịch hẹn đang chờ đối soát thanh toán VNPay.');
}
