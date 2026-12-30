import { BookingPaymentStatus } from '@/modules/bookings/domain/enum/booking-payment-status.enum';
import { BookingStatusEnum } from '@/modules/bookings/domain/enum/booking-status.enum';
import { OrderStatus } from '@/modules/orders/domain/enum/order-status.enum';
import { PaymentStatus } from '@/modules/payments/domain/enum/payment-status.enum';
import { PayoutStatus } from '../domain/enum/payout-status.enum';
import { RevenueSplitPayoutStatus } from '../domain/enum/revenue-split-payout-status.enum';

// A gateway refund can be recorded before the order changes status.
export const paidOrder = `o.status::text = '${OrderStatus.PAID}'
  AND NOT EXISTS (
    SELECT 1 FROM payments refunded
    WHERE refunded.order_id = o.id AND refunded.status::text = '${PaymentStatus.REFUNDED}'
  )`;

export const paidCourseSales = `
  SELECT oi.id, oi.course_id, oi.instructor_id, oi.final_price AS gross,
         COALESCE(o.paid_at, o.created_at) AS sold_at,
         split.instructor_amount, split.id AS split_id
  FROM order_items oi
  JOIN orders o ON o.id = oi.order_id
  LEFT JOIN LATERAL (
    SELECT rs.id, rs.instructor_amount FROM revenue_splits rs
    WHERE rs.order_item_id = oi.id AND rs.instructor_id = oi.instructor_id
    ORDER BY rs.id DESC LIMIT 1
  ) split ON true
  WHERE oi.instructor_id = $1 AND ${paidOrder}`;

export const validRevenueSplit = `(
  EXISTS (
    SELECT 1 FROM order_items oi JOIN orders o ON o.id = oi.order_id
    WHERE oi.id = rs.order_item_id AND oi.instructor_id = rs.instructor_id
      AND ${paidOrder}
  ) OR EXISTS (
    SELECT 1 FROM bookings b WHERE b.id = rs.booking_id AND b.instructor_id = rs.instructor_id
      AND b.payment_status = ${BookingPaymentStatus.PAID} AND b.status = ${BookingStatusEnum.CONFIRMED}
  )
)`;

// $1 is the user ID. $2/$3 restrict the period, $4 excludes a request under review.
// Legacy payouts have no split IDs. Deduct their saved amounts as a whole,
// including overlapping periods, without inventing links to individual sales.
export const payoutBalance = `
  WITH earnings AS (
    SELECT rs.gross_amount AS gross, rs.platform_fee_amount AS fee,
           rs.instructor_amount AS net, sale.day,
           rs.payout_status = '${RevenueSplitPayoutStatus.PENDING}' AS pending
    FROM revenue_splits rs
    CROSS JOIN LATERAL (
      SELECT (rs.created_at::timestamptz AT TIME ZONE 'Asia/Ho_Chi_Minh')::date AS day
    ) sale
    WHERE rs.instructor_id = $1 AND ${validRevenueSplit}
      AND rs.created_at IS NOT NULL
      AND rs.instructor_amount > 0 AND rs.platform_fee_amount >= 0
      AND rs.gross_amount = rs.instructor_amount + rs.platform_fee_amount
      AND rs.instructor_share_pct BETWEEN 0 AND 100
      AND rs.platform_fee_pct + rs.instructor_share_pct = 100
      AND rs.instructor_amount = CASE WHEN rs.booking_id IS NOT NULL
        THEN rs.gross_amount - ROUND(rs.gross_amount * rs.platform_fee_pct / 100)
        ELSE ROUND(rs.gross_amount * rs.instructor_share_pct / 100, 2) END
      AND rs.payout_status IN ('${RevenueSplitPayoutStatus.PENDING}', '${RevenueSplitPayoutStatus.INCLUDED_IN_PAYOUT}', '${RevenueSplitPayoutStatus.PAID}')
      AND ($2::date IS NULL OR sale.day >= $2::date)
      AND ($3::date IS NULL OR sale.day <= $3::date)
  ), commitments AS (
    SELECT p.total_gross AS gross, p.total_platform_fee AS fee, p.total_instructor_amount AS net
    FROM instructor_payouts p
    LEFT JOIN instructor_payout_accounts a ON a.id = p.payout_account_id
    LEFT JOIN instructor_profiles ip ON ip.id = a.instructor_profile_id
    WHERE COALESCE(ip.user_id, p.instructor_id) = $1
      AND p.status IN (${PayoutStatus.PENDING}, ${PayoutStatus.APPROVED}, ${PayoutStatus.PAID})
      AND ($4::bigint IS NULL OR p.id <> $4)
      AND ($2::date IS NULL OR p.period_end >= $2::date)
      AND ($3::date IS NULL OR p.period_start <= $3::date)
  ), balance AS (
    SELECT COALESCE(SUM(gross), 0) - (SELECT COALESCE(SUM(gross), 0) FROM commitments) AS gross,
           COALESCE(SUM(fee), 0) - (SELECT COALESCE(SUM(fee), 0) FROM commitments) AS fee,
           COALESCE(SUM(net), 0) - (SELECT COALESCE(SUM(net), 0) FROM commitments) AS net,
           COALESCE(SUM(net) FILTER (WHERE pending), 0) AS pending,
           MIN(day) AS first_day, MAX(day) AS last_day
    FROM earnings
  )
  SELECT gross, fee, net, first_day::text AS "periodStart", last_day::text AS "periodEnd"
  FROM balance WHERE net > 0 AND net <= pending AND fee >= 0 AND gross = net + fee`;
