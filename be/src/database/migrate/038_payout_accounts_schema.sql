-- 038: Đồng bộ bảng instructor_payout_accounts với ORM entity (bug N4).
--
-- Bảng này trước đây chỉ được tạo bằng TypeORM synchronize trên máy dev,
-- không có migration nào tạo nó. Khi entity thêm cột cas_grant_id (tính
-- năng verify tài khoản nhận tiền), DB (dev lẫn production) không có cột
-- -> GET /instructor/payouts/accounts crash 500
-- "column PayoutAccountOrmEntity.cas_grant_id does not exist".
-- Migration này idempotent: tạo bảng nếu thiếu (production sạch), và bổ
-- sung từng cột còn thiếu nếu bảng đã tồn tại.

CREATE TABLE IF NOT EXISTS instructor_payout_accounts (
    id BIGSERIAL PRIMARY KEY,
    instructor_profile_id BIGINT NOT NULL,
    account_type VARCHAR NOT NULL,
    account_holder_name VARCHAR(150) NOT NULL,
    account_number VARCHAR,
    bank_name VARCHAR,
    bank_branch VARCHAR,
    routing_code VARCHAR,
    paypal_email VARCHAR,
    external_ref VARCHAR,
    cas_grant_id VARCHAR,
    currency CHAR(3) NOT NULL DEFAULT 'VND',
    is_primary BOOLEAN NOT NULL DEFAULT FALSE,
    is_verified BOOLEAN NOT NULL DEFAULT FALSE,
    verified_at TIMESTAMP,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMP,
    updated_at TIMESTAMP
);

ALTER TABLE instructor_payout_accounts
    ADD COLUMN IF NOT EXISTS account_type        VARCHAR,
    ADD COLUMN IF NOT EXISTS account_holder_name VARCHAR(150),
    ADD COLUMN IF NOT EXISTS account_number      VARCHAR,
    ADD COLUMN IF NOT EXISTS bank_name           VARCHAR,
    ADD COLUMN IF NOT EXISTS bank_branch         VARCHAR,
    ADD COLUMN IF NOT EXISTS routing_code        VARCHAR,
    ADD COLUMN IF NOT EXISTS paypal_email        VARCHAR,
    ADD COLUMN IF NOT EXISTS external_ref        VARCHAR,
    ADD COLUMN IF NOT EXISTS cas_grant_id        VARCHAR,
    ADD COLUMN IF NOT EXISTS currency            CHAR(3) NOT NULL DEFAULT 'VND',
    ADD COLUMN IF NOT EXISTS is_primary          BOOLEAN NOT NULL DEFAULT FALSE,
    ADD COLUMN IF NOT EXISTS is_verified         BOOLEAN NOT NULL DEFAULT FALSE,
    ADD COLUMN IF NOT EXISTS verified_at         TIMESTAMP,
    ADD COLUMN IF NOT EXISTS is_active           BOOLEAN NOT NULL DEFAULT TRUE;

CREATE INDEX IF NOT EXISTS idx_instructor_payout_accounts_profile
    ON instructor_payout_accounts (instructor_profile_id);
