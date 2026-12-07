BEGIN;

ALTER TABLE checkout_requests DROP CONSTRAINT IF EXISTS checkout_requests_operation_check;
ALTER TABLE checkout_requests ADD CONSTRAINT checkout_requests_operation_check
  CHECK (operation IN ('order', 'payment', 'booking'));

ALTER TABLE booking_payments
  ADD COLUMN IF NOT EXISTS checkout_url text,
  ADD COLUMN IF NOT EXISTS checkout_expires_at timestamptz,
  ADD COLUMN IF NOT EXISTS vnpay_reference varchar(100),
  ADD COLUMN IF NOT EXISTS vnpay_created_date char(14),
  ADD COLUMN IF NOT EXISTS reconcile_after timestamptz;

CREATE UNIQUE INDEX IF NOT EXISTS uq_booking_payments_reference
  ON booking_payments(vnpay_reference) WHERE vnpay_reference IS NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS uq_booking_payments_vnpay_settled
  ON booking_payments(transaction_id)
  WHERE gateway='VNPAY' AND status=2 AND vnpay_reference IS NOT NULL AND transaction_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_booking_payments_reconcile_due
  ON booking_payments(reconcile_after, id) WHERE reconcile_after IS NOT NULL;

-- Legacy payment references remain valid and use the original VNPay creation time.
WITH legacy AS (
  SELECT p.id, to_timestamp(split_part(p.transaction_id, '_', 3)::double precision / 1000) AS issued_at
  FROM booking_payments p JOIN bookings b ON b.id=p.booking_id
  WHERE p.gateway='VNPAY' AND p.status=1 AND b.status=1 AND p.vnpay_created_date IS NULL
    AND p.transaction_id ~ '^VNP_[1-9][0-9]*_[0-9]{13}$'
)
UPDATE booking_payments p SET
  vnpay_created_date=to_char(l.issued_at AT TIME ZONE 'Asia/Ho_Chi_Minh','YYYYMMDDHH24MISS'),
  checkout_expires_at=l.issued_at+INTERVAL '15 minutes',
  reconcile_after=NOW()
FROM legacy l WHERE p.id=l.id;

UPDATE bookings b SET payment_reference=p.id::text
FROM booking_payments p
WHERE p.booking_id=b.id AND p.reconcile_after IS NOT NULL AND b.payment_reference IS NULL;

COMMIT;
