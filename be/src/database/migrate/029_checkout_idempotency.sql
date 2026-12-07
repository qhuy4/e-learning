BEGIN;

CREATE TABLE IF NOT EXISTS checkout_requests (
  operation text NOT NULL CHECK (operation IN ('order', 'payment')),
  user_id bigint NOT NULL REFERENCES users(id),
  request_key varchar(128) NOT NULL,
  fingerprint char(64) NOT NULL,
  response jsonb,
  PRIMARY KEY (operation, user_id, request_key)
);

ALTER TABLE payments
  ADD COLUMN IF NOT EXISTS checkout_url text,
  ADD COLUMN IF NOT EXISTS checkout_expires_at timestamptz,
  ADD COLUMN IF NOT EXISTS vnpay_reference varchar(100),
  ADD COLUMN IF NOT EXISTS vnpay_created_date char(14),
  ADD COLUMN IF NOT EXISTS reconcile_after timestamptz;

CREATE UNIQUE INDEX IF NOT EXISTS uq_payments_vnpay_reference
  ON payments(vnpay_reference) WHERE vnpay_reference IS NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS uq_payments_vnpay_settled_transaction
  ON payments(transaction_id)
  WHERE gateway = 'VNPAY' AND status IN ('3', '6') AND transaction_id IS NOT NULL
    AND vnpay_reference IS NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS uq_payments_vnpay_settled_order
  ON payments(order_id) WHERE gateway = 'VNPAY' AND status IN ('3', '6')
    AND vnpay_reference IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_payments_reconcile_due
  ON payments(reconcile_after, id) WHERE reconcile_after IS NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS uq_revenue_splits_order_item_id ON revenue_splits(order_item_id);
CREATE UNIQUE INDEX IF NOT EXISTS enrollments_user_id_course_id_unique ON enrollments(user_id, course_id);

-- Previous checkout encoded the URL issuance time in its temporary transaction ID.
-- Keep the old order-ID reference and reconcile the latest pending attempt only.
WITH legacy AS (
  SELECT DISTINCT ON (p.order_id) p.id, p.vnpay_created_date, p.transaction_id
  FROM payments p JOIN orders o ON o.id=p.order_id
  WHERE p.gateway='VNPAY' AND p.status IN ('1','2') AND o.status='1'
    AND p.vnpay_reference IS NULL AND p.transaction_id ~ '^VNP_[1-9][0-9]*_[0-9]{13}$'
  ORDER BY p.order_id, p.id DESC
), dates AS (
  SELECT id, to_timestamp(split_part(transaction_id, '_', 3)::double precision / 1000) AS issued_at
  FROM legacy WHERE vnpay_created_date IS NULL
)
UPDATE payments p
SET vnpay_created_date=to_char(d.issued_at AT TIME ZONE 'Asia/Ho_Chi_Minh','YYYYMMDDHH24MISS'),
    checkout_expires_at=d.issued_at+INTERVAL '15 minutes',
    reconcile_after=NOW()
FROM dates d WHERE p.id=d.id;

COMMIT;
