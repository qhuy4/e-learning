import { DataSource } from 'typeorm';
import { Logger } from '@nestjs/common';
import { renameLegacyInstructorTables } from './rename-legacy-instructor-tables';

export async function initDatabaseTables(dataSource: DataSource) {
  const logger = new Logger('InitDatabase');
  try {
    await renameLegacyInstructorTables(dataSource);

    // Wishlist đã bị gỡ khỏi sản phẩm; xóa bảng con trước để không vướng khóa ngoại.
    await dataSource.query(`
      DROP TABLE IF EXISTS wishlist_items;
      DROP TABLE IF EXISTS wishlists;
    `);

    // 1. Tạo bảng instructor_profiles nếu chưa có
    await dataSource.query(`
      CREATE TABLE IF NOT EXISTS instructor_profiles (
        id BIGSERIAL PRIMARY KEY,
        user_id BIGINT NOT NULL,
        headline VARCHAR(200),
        bio TEXT,
        website_url TEXT,
        social_links JSON,
        revenue_share_pct NUMERIC(5,2) DEFAULT 70,
        total_earned NUMERIC(14,2) DEFAULT 0,
        pending_payout NUMERIC(14,2) DEFAULT 0,
        approval_status SMALLINT DEFAULT 1,
        approved_at TIMESTAMP,
        total_students INT DEFAULT 0,
        avg_rating NUMERIC(3,2) DEFAULT 0,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      );
      CREATE INDEX IF NOT EXISTS idx_instructor_profiles_user_id ON instructor_profiles(user_id);
      CREATE UNIQUE INDEX IF NOT EXISTS uq_instructor_profiles_user_id ON instructor_profiles(user_id);
      ALTER TABLE instructor_profiles ADD COLUMN IF NOT EXISTS review_reason TEXT;
      ALTER TABLE instructor_profiles ADD COLUMN IF NOT EXISTS hourly_rate NUMERIC(12, 2) NOT NULL DEFAULT 0;
      ALTER TABLE instructor_profiles DROP CONSTRAINT IF EXISTS chk_instructor_profiles_hourly_rate;
      ALTER TABLE instructor_profiles ADD CONSTRAINT chk_instructor_profiles_hourly_rate
        CHECK (hourly_rate >= 0 AND hourly_rate <= 1000000);
    `);

    // 3. Tạo bảng instructor_certificates nếu chưa có
    await dataSource.query(`
      CREATE TABLE IF NOT EXISTS instructor_certificates (
        id BIGSERIAL PRIMARY KEY,
        user_id BIGINT NOT NULL,
        certificate_name VARCHAR(255) NOT NULL,
        issuer VARCHAR(255),
        file_path VARCHAR(500) NOT NULL,
        issued_at DATE,
        expires_at DATE,
        certificate_status SMALLINT DEFAULT 1,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      );
      CREATE INDEX IF NOT EXISTS idx_instructor_certificates_user_id ON instructor_certificates(user_id);
      ALTER TABLE instructor_certificates ADD COLUMN IF NOT EXISTS file_key VARCHAR(500);
      ALTER TABLE instructor_certificates ADD COLUMN IF NOT EXISTS file_name VARCHAR(255);
      ALTER TABLE instructor_certificates ADD COLUMN IF NOT EXISTS mime_type VARCHAR(100);
      ALTER TABLE instructor_certificates ADD COLUMN IF NOT EXISTS file_size BIGINT;
      ALTER TABLE instructor_certificates ADD COLUMN IF NOT EXISTS tags JSONB;
      ALTER TABLE instructor_certificates ADD COLUMN IF NOT EXISTS reviewed_by BIGINT;
      ALTER TABLE instructor_certificates ADD COLUMN IF NOT EXISTS reviewed_at TIMESTAMP;
      ALTER TABLE instructor_certificates ADD COLUMN IF NOT EXISTS reject_reason TEXT;
      ALTER TABLE instructor_certificates ADD COLUMN IF NOT EXISTS updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP;
      ALTER TABLE instructor_certificates ADD COLUMN IF NOT EXISTS deleted_at TIMESTAMP;
      -- created_at/updated_at của bảng này đã tồn tại từ trước (không còn
      -- chạy lại CREATE) nên DEFAULT trong CREATE không áp dụng → thêm tường
      -- minh + backfill row cũ (NULL → extractor sinh observed_at = epoch).
      ALTER TABLE instructor_certificates ALTER COLUMN created_at SET DEFAULT CURRENT_TIMESTAMP;
      ALTER TABLE instructor_certificates ALTER COLUMN updated_at SET DEFAULT CURRENT_TIMESTAMP;
      UPDATE instructor_certificates
      SET created_at = COALESCE(issued_at::timestamp, reviewed_at, NOW())
      WHERE created_at IS NULL;
      CREATE INDEX IF NOT EXISTS idx_instructor_certificates_tags ON instructor_certificates USING GIN (tags);
    `);

    // 4.1 Instructor application workflow
    await dataSource.query(`
      CREATE TABLE IF NOT EXISTS instructor_applications (
        id BIGSERIAL PRIMARY KEY,
        email VARCHAR(255) NOT NULL,
        full_name VARCHAR(255),
        headline VARCHAR(200),
        bio TEXT,
        website_url TEXT,
        social_links JSON,
        status VARCHAR(32) NOT NULL DEFAULT 'PENDING_SUBMISSION',
        review_reason TEXT,
        reviewed_by BIGINT,
        reviewed_at TIMESTAMPTZ,
        user_id BIGINT,
        submitted_at TIMESTAMPTZ,
        activated_at TIMESTAMPTZ,
        requires_password BOOLEAN NOT NULL DEFAULT FALSE,
        version INT NOT NULL DEFAULT 1,
        created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
        CONSTRAINT chk_instructor_application_status CHECK (
          status IN ('PENDING_SUBMISSION', 'PENDING_INFORMATION', 'PENDING_REVIEW', 'APPROVED', 'REJECTED')
        )
      );
      CREATE UNIQUE INDEX IF NOT EXISTS uq_instructor_applications_email_lower
        ON instructor_applications (LOWER(email));
      CREATE INDEX IF NOT EXISTS idx_instructor_applications_status ON instructor_applications(status);
      CREATE INDEX IF NOT EXISTS idx_instructor_applications_user_id ON instructor_applications(user_id);
      ALTER TABLE instructor_applications
        ALTER COLUMN status SET DEFAULT 'PENDING_SUBMISSION';
      ALTER TABLE instructor_applications
        DROP CONSTRAINT IF EXISTS chk_instructor_application_status;
      UPDATE instructor_applications
        SET status = 'PENDING_SUBMISSION'
        WHERE status = 'PENDING_INFORMATION' AND submitted_at IS NULL;
      ALTER TABLE instructor_applications
        ADD CONSTRAINT chk_instructor_application_status CHECK (
          status IN ('PENDING_SUBMISSION', 'PENDING_INFORMATION', 'PENDING_REVIEW', 'APPROVED', 'REJECTED')
        );

      CREATE TABLE IF NOT EXISTS instructor_application_tokens (
        id BIGSERIAL PRIMARY KEY,
        application_id BIGINT NOT NULL REFERENCES instructor_applications(id) ON DELETE CASCADE,
        user_id BIGINT,
        purpose VARCHAR(20) NOT NULL,
        token_hash VARCHAR(64) NOT NULL UNIQUE,
        expires_at TIMESTAMPTZ NOT NULL,
        used_at TIMESTAMPTZ,
        revoked_at TIMESTAMPTZ,
        created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
        CONSTRAINT chk_instructor_application_token_purpose CHECK (purpose IN ('APPLICATION', 'ACTIVATION'))
      );
      CREATE INDEX IF NOT EXISTS idx_instructor_application_tokens_application_id ON instructor_application_tokens(application_id);
      CREATE INDEX IF NOT EXISTS idx_instructor_application_tokens_purpose ON instructor_application_tokens(purpose);

      CREATE TABLE IF NOT EXISTS instructor_application_certificates (
        id BIGSERIAL PRIMARY KEY,
        application_id BIGINT NOT NULL REFERENCES instructor_applications(id) ON DELETE CASCADE,
        certificate_name VARCHAR(255) NOT NULL,
        issuer VARCHAR(255),
        issued_at DATE,
        expires_at DATE,
        file_key VARCHAR(500),
        legacy_file_path VARCHAR(500),
        file_name VARCHAR(255),
        mime_type VARCHAR(100),
        file_size BIGINT,
        status VARCHAR(20) NOT NULL DEFAULT 'PENDING',
        tags JSONB,
        reviewed_by BIGINT,
        reviewed_at TIMESTAMPTZ,
        reject_reason TEXT,
        ocr_status VARCHAR(20) NOT NULL DEFAULT 'pending',
        ocr_raw_text TEXT,
        ocr_extracted_data JSONB,
        created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
        CONSTRAINT chk_instructor_application_certificate_status CHECK (status IN ('PENDING', 'APPROVED', 'REJECTED'))
      );
      CREATE INDEX IF NOT EXISTS idx_instructor_application_certificates_application_id
        ON instructor_application_certificates(application_id);
      CREATE INDEX IF NOT EXISTS idx_instructor_application_certificates_tags
        ON instructor_application_certificates USING GIN (tags);
      ALTER TABLE instructor_application_certificates ADD COLUMN IF NOT EXISTS ocr_status VARCHAR(20) NOT NULL DEFAULT 'pending';
      ALTER TABLE instructor_application_certificates ADD COLUMN IF NOT EXISTS ocr_raw_text TEXT;
      ALTER TABLE instructor_application_certificates ADD COLUMN IF NOT EXISTS ocr_extracted_data JSONB;

      CREATE TABLE IF NOT EXISTS email_outbox (
        id BIGSERIAL PRIMARY KEY,
        to_email VARCHAR(255) NOT NULL,
        template VARCHAR(50) NOT NULL,
        payload JSONB NOT NULL DEFAULT '{}'::jsonb,
        status VARCHAR(20) NOT NULL DEFAULT 'PENDING',
        attempts INT NOT NULL DEFAULT 0,
        next_attempt_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
        locked_at TIMESTAMPTZ,
        last_error TEXT,
        sent_at TIMESTAMPTZ,
        created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
        CONSTRAINT chk_email_outbox_status CHECK (status IN ('PENDING', 'PROCESSING', 'SENT', 'FAILED'))
      );
      CREATE INDEX IF NOT EXISTS idx_email_outbox_status_next_attempt
        ON email_outbox(status, next_attempt_at);
      ALTER TABLE instructor_applications
        ADD COLUMN IF NOT EXISTS requires_password BOOLEAN NOT NULL DEFAULT FALSE;

      DO $$
      BEGIN
        IF NOT EXISTS (
          SELECT 1 FROM pg_constraint
          WHERE conname = 'instructor_applications_user_id_fkey'
            AND conrelid = 'public.instructor_applications'::regclass
        ) THEN
          ALTER TABLE instructor_applications
            ADD CONSTRAINT instructor_applications_user_id_fkey
            FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE SET NULL;
        END IF;
      END $$;

      DROP TABLE IF EXISTS instructor_invites;
    `);

    // Backfill existing instructor profiles into the application workflow once.
    await dataSource.query(`
      INSERT INTO instructor_applications (
        email, full_name, headline, bio, website_url, social_links,
        status, review_reason, user_id, submitted_at, activated_at,
        version, created_at, updated_at
      )
      SELECT
        LOWER(u.email),
        u.name,
        p.headline,
        p.bio,
        p.website_url,
        p.social_links,
        CASE p.approval_status
          WHEN 2 THEN 'APPROVED'
          WHEN 3 THEN 'REJECTED'
          ELSE 'PENDING_REVIEW'
        END,
          p.review_reason,
          p.user_id,
          COALESCE(p.created_at, NOW()),
          CASE WHEN p.approval_status = 2 THEN p.approved_at ELSE NULL END,
          1,
          COALESCE(p.created_at, NOW()),
          COALESCE(p.updated_at, p.created_at, NOW())
        FROM instructor_profiles p
      INNER JOIN users u ON u.id = p.user_id
      WHERE NOT EXISTS (
        SELECT 1 FROM instructor_applications ma
        WHERE LOWER(ma.email) = LOWER(u.email)
      );
    `);

    await dataSource.query(`
      INSERT INTO instructor_application_certificates (
        application_id, certificate_name, issuer, issued_at, expires_at,
        file_key, legacy_file_path, file_name, mime_type, file_size,
        status, tags, reviewed_by, reviewed_at, reject_reason,
        created_at, updated_at
      )
      SELECT
        ma.id,
        c.certificate_name,
        c.issuer,
        c.issued_at,
        c.expires_at,
        NULL,
        c.file_path,
        c.file_name,
        c.mime_type,
        c.file_size,
        CASE c.certificate_status
          WHEN 2 THEN 'APPROVED'
          WHEN 3 THEN 'REJECTED'
          ELSE 'PENDING'
        END,
        c.tags,
        c.reviewed_by,
          c.reviewed_at,
          c.reject_reason,
          COALESCE(c.created_at, NOW()),
          COALESCE(c.updated_at, c.created_at, NOW())
        FROM instructor_certificates c
      INNER JOIN instructor_applications ma ON ma.user_id = c.user_id
      WHERE c.deleted_at IS NULL
        AND NOT EXISTS (
          SELECT 1 FROM instructor_application_certificates mac
          WHERE mac.application_id = ma.id
            AND mac.legacy_file_path IS NOT DISTINCT FROM c.file_path
            AND mac.certificate_name = c.certificate_name
        );
    `);

    // 5. Tạo bảng bookings nếu chưa có
    await dataSource.query(`
      CREATE TABLE IF NOT EXISTS bookings (
        id BIGSERIAL PRIMARY KEY,
        student_id BIGINT NOT NULL,
        instructor_id BIGINT NOT NULL,
        booking_date DATE NOT NULL,
        start_time TIME NOT NULL,
        end_time TIME NOT NULL,
        status SMALLINT DEFAULT 1,
        notes TEXT,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      );
      CREATE INDEX IF NOT EXISTS idx_bookings_student_id ON bookings(student_id);
      CREATE INDEX IF NOT EXISTS idx_bookings_instructor_id ON bookings(instructor_id);
      CREATE INDEX IF NOT EXISTS idx_bookings_booking_date ON bookings(booking_date);
      ALTER TABLE bookings ADD COLUMN IF NOT EXISTS hourly_rate NUMERIC(12, 2) NOT NULL DEFAULT 0;
      ALTER TABLE bookings ADD COLUMN IF NOT EXISTS total_amount NUMERIC(12, 2) NOT NULL DEFAULT 0;
      ALTER TABLE bookings ADD COLUMN IF NOT EXISTS payment_status SMALLINT NOT NULL DEFAULT 1;
      ALTER TABLE bookings ADD COLUMN IF NOT EXISTS payment_reference VARCHAR(64);
    `);

    await dataSource.query(`
      CREATE TABLE IF NOT EXISTS booking_payments (
        id BIGSERIAL PRIMARY KEY,
        booking_id BIGINT NOT NULL UNIQUE REFERENCES bookings(id) ON DELETE CASCADE,
        gateway VARCHAR(24) NOT NULL DEFAULT 'VNPAY',
        status SMALLINT NOT NULL DEFAULT 1,
        amount NUMERIC(12, 2) NOT NULL,
        currency VARCHAR(8) NOT NULL DEFAULT 'VND',
        transaction_id VARCHAR(100),
        gateway_response JSONB,
        created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
      );
      CREATE INDEX IF NOT EXISTS idx_booking_payments_status ON booking_payments(status);
    `);
    // Migration: exam_questions.type (question type is an enum on the question itself)
    try {
      await dataSource.query(`
        DO $$ BEGIN
          ALTER TABLE exam_questions ADD COLUMN IF NOT EXISTS type varchar(50) DEFAULT 'MULTIPLE_CHOICE';
        EXCEPTION WHEN duplicate_column THEN null;
        END $$;
      `);
      await dataSource.query(`
        ALTER TABLE exam_questions DROP COLUMN IF EXISTS question_type_id;
      `);
      await dataSource.query(`
        DROP TABLE IF EXISTS exam_question_types CASCADE;
      `);
      await dataSource.query(`
        DROP TABLE IF EXISTS exam_format_section_question_types CASCADE;
      `);
      logger.log(
        'Migration exam_questions: type column added, question_type_id removed.',
      );
    } catch {
      logger.log('Migration exam_questions: already applied or skipped.');
    }

    // Migration: question_count on exam_sections; no question_type anywhere
    try {
      await dataSource.query(`
        ALTER TABLE exam_sections ADD COLUMN IF NOT EXISTS question_count integer DEFAULT 0;
      `);
      await dataSource.query(`
        ALTER TABLE exam_sections ADD COLUMN IF NOT EXISTS description TEXT;
      `);
      await dataSource.query(`
        ALTER TABLE exam_format_sections DROP COLUMN IF EXISTS question_type;
      `);
      await dataSource.query(`
        ALTER TABLE exam_sections DROP COLUMN IF EXISTS question_type;
      `);
      logger.log(
        'Migration sections: question_count added, question_type removed.',
      );
    } catch {
      logger.log('Migration sections: already applied or skipped.');
    }

    // Migration: exam_question_groups (group_type: AUDIO | PASSAGE | IMAGE | CUSTOM)
    try {
      await dataSource.query(`
        CREATE TABLE IF NOT EXISTS exam_question_groups (
          id BIGSERIAL PRIMARY KEY,
          section_id BIGINT NOT NULL REFERENCES exam_sections(id) ON DELETE CASCADE,
          group_type varchar(50) NOT NULL DEFAULT 'CUSTOM',
          title TEXT,
          instructions TEXT,
          position INTEGER NOT NULL DEFAULT 0,
          created_at TIMESTAMP DEFAULT NOW(),
          updated_at TIMESTAMP DEFAULT NOW()
        );
      `);
      await dataSource.query(`
        ALTER TABLE exam_question_groups ADD COLUMN IF NOT EXISTS group_type varchar(50) NOT NULL DEFAULT 'CUSTOM';
      `);
      logger.log('Migration exam_question_groups: created with group_type.');
    } catch {
      logger.log('Migration exam_question_groups: already applied or skipped.');
    }

    // Migration: exam_group_materials (replaces the legacy exam_materials table)
    try {
      await dataSource.query(`
        CREATE TABLE IF NOT EXISTS exam_group_materials (
          id BIGSERIAL PRIMARY KEY,
          group_id BIGINT NOT NULL REFERENCES exam_question_groups(id) ON DELETE CASCADE,
          type varchar(50) NOT NULL DEFAULT 'TEXT',
          title VARCHAR(255),
          content TEXT,
          file_url TEXT,
          transcript TEXT,
          position INTEGER NOT NULL DEFAULT 0,
          created_at TIMESTAMP DEFAULT NOW(),
          updated_at TIMESTAMP DEFAULT NOW()
        );
      `);
      logger.log('Migration exam_group_materials: created.');
    } catch {
      logger.log('Migration exam_group_materials: already applied or skipped.');
    }

    // Migration: exam_questions.section_id required, group_id nullable
    try {
      await dataSource.query(`
        DO $$ BEGIN
          ALTER TABLE exam_questions ADD COLUMN IF NOT EXISTS section_id BIGINT;
        EXCEPTION WHEN duplicate_column THEN null;
        END $$;
      `);
      await dataSource.query(`
        DO $$ BEGIN
          ALTER TABLE exam_questions ADD COLUMN IF NOT EXISTS group_id BIGINT;
        EXCEPTION WHEN duplicate_column THEN null;
        END $$;
      `);

      // Backfill section_id from the question's group for grouped questions
      await dataSource.query(`
        UPDATE exam_questions eq
        SET section_id = eqg.section_id
        FROM exam_question_groups eqg
        WHERE eq.group_id = eqg.id AND eq.section_id IS NULL;
      `);

      await dataSource.query(`
        ALTER TABLE exam_questions ALTER COLUMN section_id SET NOT NULL;
      `);
      await dataSource.query(`
        ALTER TABLE exam_questions ALTER COLUMN group_id DROP NOT NULL;
      `);
      await dataSource.query(`
        DO $$ BEGIN
          ALTER TABLE exam_questions ADD FOREIGN KEY (section_id) REFERENCES exam_sections(id) ON DELETE CASCADE;
        EXCEPTION WHEN duplicate_object THEN null;
        END $$;
      `);
      await dataSource.query(`
        DO $$ BEGIN
          ALTER TABLE exam_questions ADD FOREIGN KEY (group_id) REFERENCES exam_question_groups(id) ON DELETE CASCADE;
        EXCEPTION WHEN duplicate_object THEN null;
        END $$;
      `);

      logger.log(
        'Migration exam_questions: section_id required, group_id nullable.',
      );
    } catch {
      logger.log('Migration exam_questions: already applied or skipped.');
    }

    // Migration: drop the legacy exam_materials table (replaced by exam_group_materials)
    try {
      await dataSource.query(`DROP TABLE IF EXISTS exam_materials CASCADE`);
      logger.log('Migration drop exam_materials: dropped.');
    } catch {
      logger.log('Migration drop exam_materials: already dropped or skipped.');
    }

    // Migration: exam_options — drop legacy option_key (không có trong entity; app định danh option bằng id/position)
    try {
      await dataSource.query(
        `ALTER TABLE exam_options DROP COLUMN IF EXISTS option_key`,
      );
      logger.log('Migration exam_options: legacy option_key dropped.');
    } catch {
      logger.log('Migration exam_options: already dropped or skipped.');
    }

    // 6. Tạo bảng meeting_rooms nếu chưa có
    await dataSource.query(`
      DO $$ BEGIN
        CREATE TYPE meeting_room_status_enum AS ENUM ('WAITING', 'ACTIVE', 'ENDED');
      EXCEPTION WHEN duplicate_object THEN null;
      END $$;

      CREATE TABLE IF NOT EXISTS meeting_rooms (
        id BIGSERIAL PRIMARY KEY,
        booking_id BIGINT NOT NULL UNIQUE REFERENCES bookings(id) ON DELETE CASCADE,
        room_id VARCHAR(255) NOT NULL UNIQUE,
        provider VARCHAR(50) NOT NULL DEFAULT 'internal',
        status meeting_room_status_enum NOT NULL DEFAULT 'WAITING',
        started_at TIMESTAMPTZ,
        ended_at TIMESTAMPTZ,
        created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
      );
      CREATE INDEX IF NOT EXISTS idx_meeting_rooms_booking_id ON meeting_rooms(booking_id);
    `);

    // 7. Lưu refresh token theo phiên đăng nhập
    await dataSource.query(`
      CREATE TABLE IF NOT EXISTS refresh_sessions (
        id UUID PRIMARY KEY,
        user_id BIGINT NOT NULL,
        token_hash VARCHAR(255) NOT NULL,
        token_family UUID NOT NULL,
        expires_at TIMESTAMPTZ NOT NULL,
        revoked_at TIMESTAMPTZ,
        created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
      );
      CREATE INDEX IF NOT EXISTS idx_refresh_sessions_user_id ON refresh_sessions(user_id);
      CREATE INDEX IF NOT EXISTS idx_refresh_sessions_token_hash ON refresh_sessions(token_hash);
    `);

    // 8. lesson_materials - tai lieu dinh kem tung bai hoc (file luu tren R2)
    await dataSource.query(`
      CREATE TABLE IF NOT EXISTS lesson_materials (
        id BIGSERIAL PRIMARY KEY,
        lesson_id BIGINT NOT NULL REFERENCES lessons(id) ON DELETE CASCADE,
        title VARCHAR(255) NOT NULL,
        description TEXT,
        file_key VARCHAR(500) NOT NULL,
        file_name VARCHAR(255) NOT NULL,
        file_size BIGINT,
        mime_type VARCHAR(100),
        position INTEGER NOT NULL DEFAULT 0,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      );
      CREATE INDEX IF NOT EXISTS idx_lesson_materials_lesson_id ON lesson_materials (lesson_id);
    `);

    // 9. lessons.thumbnail - anh xem truoc khi phat video (file luu tren R2)
    await dataSource.query(`
      ALTER TABLE lessons ADD COLUMN IF NOT EXISTS thumbnail VARCHAR(255);
    `);

    logger.log('Khởi tạo / kiểm tra các bảng instructor và auth thành công!');

    // BEGIN: Instructor Skill Profiling (NEW MODULE)
    // 7. Tạo enum skill_category, skill_source_type, skill_evidence_status
    await dataSource.query(`
      DO $$ BEGIN
        CREATE TYPE skill_category_enum AS ENUM ('SUBJECT', 'PEDAGOGY');
      EXCEPTION WHEN duplicate_object THEN null;
      END $$;
    `);
    await dataSource.query(
      `ALTER TYPE skill_category_enum ADD VALUE IF NOT EXISTS 'LANGUAGE';`,
    );
    await dataSource.query(
      `ALTER TYPE skill_category_enum ADD VALUE IF NOT EXISTS 'EXAM';`,
    );
    await dataSource.query(`
      DO $$ BEGIN
        CREATE TYPE skill_source_type_enum AS ENUM ('SELF_ASSESSMENT', 'EXPERIENCE', 'LESSON_PLAN', 'CERTIFICATE', 'STUDENT_RATING', 'STUDENT_OUTCOME');
      EXCEPTION WHEN duplicate_object THEN null;
      END $$;
    `);
    await dataSource.query(`
      DO $$ BEGIN
        CREATE TYPE skill_evidence_status_enum AS ENUM ('ACTIVE', 'SUPERSEDED', 'REVOKED');
      EXCEPTION WHEN duplicate_object THEN null;
      END $$;
    `);

    // 8. Tạo bảng instructor_skills
    await dataSource.query(`
      CREATE TABLE IF NOT EXISTS instructor_skills (
        id BIGSERIAL PRIMARY KEY,
        code VARCHAR(100) NOT NULL UNIQUE,
        name VARCHAR(150) NOT NULL,
        category skill_category_enum NOT NULL,
        description TEXT,
        display_order INT NOT NULL DEFAULT 0,
        is_active BOOLEAN NOT NULL DEFAULT TRUE,
        created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
      );
    `);

    // 9. Tạo bảng instructor_skill_profiles
    await dataSource.query(`
      CREATE TABLE IF NOT EXISTS instructor_skill_profiles (
        id BIGSERIAL PRIMARY KEY,
        instructor_id BIGINT NOT NULL REFERENCES instructor_profiles(id) ON DELETE CASCADE,
        skill_id BIGINT NOT NULL REFERENCES instructor_skills(id) ON DELETE RESTRICT,
        score NUMERIC(4,3) NOT NULL CHECK (score BETWEEN 0 AND 1),
        confidence NUMERIC(4,3) NOT NULL CHECK (confidence BETWEEN 0 AND 1),
        evidence_count INT NOT NULL DEFAULT 0,
        model_version VARCHAR(30) NOT NULL,
        computed_at TIMESTAMP NOT NULL,
        created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
      );
      CREATE UNIQUE INDEX IF NOT EXISTS uq_instructor_skill_profiles_instructor_skill ON instructor_skill_profiles(instructor_id, skill_id);
      CREATE INDEX IF NOT EXISTS idx_instructor_skill_profiles_skill_score_desc ON instructor_skill_profiles(skill_id, score DESC);
    `);

    // 10. Tạo bảng instructor_skill_evidences
    await dataSource.query(`
      CREATE TABLE IF NOT EXISTS instructor_skill_evidences (
        id BIGSERIAL PRIMARY KEY,
        instructor_id BIGINT NOT NULL REFERENCES instructor_profiles(id) ON DELETE CASCADE,
        skill_id BIGINT NOT NULL REFERENCES instructor_skills(id) ON DELETE RESTRICT,
        source_type skill_source_type_enum NOT NULL,
        source_id VARCHAR(100),
        score NUMERIC(4,3) NOT NULL CHECK (score BETWEEN 0 AND 1),
        weight NUMERIC(5,4) NOT NULL CHECK (weight >= 0),
        confidence NUMERIC(4,3) NOT NULL CHECK (confidence BETWEEN 0 AND 1),
        observed_at TIMESTAMP NOT NULL,
        extractor_version VARCHAR(30) NOT NULL,
        status skill_evidence_status_enum NOT NULL DEFAULT 'ACTIVE',
        metadata JSONB,
        created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
      );
      CREATE UNIQUE INDEX IF NOT EXISTS uq_instructor_skill_evidences_active ON instructor_skill_evidences(instructor_id, skill_id, source_type, source_id, extractor_version) WHERE status='ACTIVE';
      CREATE UNIQUE INDEX IF NOT EXISTS uq_instructor_skill_evidences_null_source_active ON instructor_skill_evidences(instructor_id, skill_id, source_type, extractor_version) WHERE source_id IS NULL AND status='ACTIVE';
      CREATE INDEX IF NOT EXISTS idx_instructor_skill_evidences_instructor_skill_status ON instructor_skill_evidences(instructor_id, skill_id, status);
      CREATE INDEX IF NOT EXISTS idx_instructor_skill_evidences_source_type_id ON instructor_skill_evidences(source_type, source_id);
    `);

    // 11. Seed instructor_skills (idempotent) — bảng mã chung v2.
    //     Đổi mã cũ *_teaching trước khi seed để không tạo bản trùng.
    await dataSource.query(`
      UPDATE instructor_skills SET code = 'grammar', name = 'Grammar' WHERE code = 'grammar_teaching';
      UPDATE instructor_skills SET code = 'vocabulary', name = 'Vocabulary' WHERE code = 'vocabulary_teaching';
      UPDATE instructor_skills SET code = 'speaking', name = 'Speaking' WHERE code = 'speaking_teaching';
      UPDATE instructor_skills SET code = 'listening', name = 'Listening' WHERE code = 'listening_teaching';
      UPDATE instructor_skills SET code = 'writing', name = 'Writing' WHERE code = 'writing_teaching';
      UPDATE instructor_skills SET code = 'pronunciation', name = 'Pronunciation' WHERE code = 'pronunciation_teaching';
      UPDATE instructor_skills SET category = 'LANGUAGE'
        WHERE code IN ('grammar', 'vocabulary', 'speaking', 'listening', 'writing', 'pronunciation');
    `);
    await dataSource.query(`
      INSERT INTO instructor_skills (code, name, category, description, display_order, is_active)
      VALUES
        ('grammar', 'Grammar', 'LANGUAGE', 'English grammar rules and structures', 1, TRUE),
        ('vocabulary', 'Vocabulary', 'LANGUAGE', 'English vocabulary and word usage', 2, TRUE),
        ('speaking', 'Speaking', 'LANGUAGE', 'English speaking skills and fluency', 3, TRUE),
        ('listening', 'Listening', 'LANGUAGE', 'English listening comprehension', 4, TRUE),
        ('writing', 'Writing', 'LANGUAGE', 'English writing skills and composition', 5, TRUE),
        ('pronunciation', 'Pronunciation', 'LANGUAGE', 'English pronunciation and phonetics', 6, TRUE),
        ('reading', 'Reading', 'LANGUAGE', 'Reading comprehension', 7, TRUE),
        ('ielts', 'IELTS', 'EXAM', 'IELTS certificate', 8, TRUE),
        ('toeic', 'TOEIC', 'EXAM', 'TOEIC certificate', 9, TRUE),
        ('toefl', 'TOEFL', 'EXAM', 'TOEFL certificate', 10, TRUE),
        ('instructional_clarity', 'Instructional Clarity', 'PEDAGOGY', 'Clarity and effectiveness of teaching explanations', 11, TRUE),
        ('student_engagement', 'Student Engagement', 'PEDAGOGY', 'Ability to engage and motivate students in learning', 12, TRUE)
      ON CONFLICT (code) DO NOTHING;
      UPDATE instructor_skills
      SET display_order = CASE code
        WHEN 'instructional_clarity' THEN 11
        WHEN 'student_engagement' THEN 12
        ELSE display_order
      END
      WHERE code IN ('instructional_clarity', 'student_engagement');
    `);

    // 12. Teaching Profile — các cột giảng viên tự khai báo trên instructor_profiles
    await dataSource.query(`
      ALTER TABLE instructor_profiles ADD COLUMN IF NOT EXISTS experience_years SMALLINT;
      ALTER TABLE instructor_profiles ADD COLUMN IF NOT EXISTS teaching_levels JSON;
      ALTER TABLE instructor_profiles ADD COLUMN IF NOT EXISTS teaching_methods JSON;
      ALTER TABLE instructor_profiles ADD COLUMN IF NOT EXISTS teaching_video_url TEXT;
    `);

    // 13. Availability exceptions — "extra availability" (exception cộng thêm giờ thay vì chặn)
    // await dataSource.query(`
    //   ALTER TABLE instructor_availability_exceptions ADD COLUMN IF NOT EXISTS is_extra BOOLEAN NOT NULL DEFAULT FALSE;
    // `);
    await dataSource.query(`
      DO $$
      BEGIN
        IF to_regclass('public.instructor_availability_exceptions') IS NOT NULL THEN
          ALTER TABLE instructor_availability_exceptions ADD COLUMN IF NOT EXISTS is_extra BOOLEAN NOT NULL DEFAULT FALSE;
        END IF;
      END $$;
    `);

    // 14. Skill Scoring v2 — feature store (input ML) + minh bạch model trên profile
    await dataSource.query(`
      CREATE TABLE IF NOT EXISTS instructor_skill_features (
        id BIGSERIAL PRIMARY KEY,
        instructor_id BIGINT NOT NULL REFERENCES instructor_profiles(id) ON DELETE CASCADE,
        skill_id BIGINT NOT NULL REFERENCES instructor_skills(id) ON DELETE RESTRICT,
        features JSONB NOT NULL,
        sample_size INT NOT NULL DEFAULT 0,
        feature_version VARCHAR(30) NOT NULL DEFAULT 'fv1',
        computed_at TIMESTAMP NOT NULL,
        created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
      );
      CREATE UNIQUE INDEX IF NOT EXISTS uq_instructor_skill_features_instructor_skill ON instructor_skill_features(instructor_id, skill_id);
    `);
    await dataSource.query(`
      ALTER TABLE instructor_skill_profiles ADD COLUMN IF NOT EXISTS model_kind VARCHAR(10) NOT NULL DEFAULT 'heuristic';
      ALTER TABLE instructor_skill_profiles ADD COLUMN IF NOT EXISTS score_model NUMERIC(4,3) CHECK (score_model BETWEEN 0 AND 1);
    `);

    // 15. Teacher evidence v2 — phân loại VERIFIED/INFERRED/DECLARED,
    //     verified_ratio, OCR copy trên chứng chỉ đã duyệt.
    await dataSource.query(`
      ALTER TABLE instructor_skill_profiles
        ADD COLUMN IF NOT EXISTS verified_ratio NUMERIC(4,3) NOT NULL DEFAULT 0
        CHECK (verified_ratio BETWEEN 0 AND 1);
      ALTER TABLE instructor_skill_evidences
        ADD COLUMN IF NOT EXISTS verification VARCHAR(10) NOT NULL DEFAULT 'INFERRED';
      ALTER TABLE instructor_skill_evidences
        ADD COLUMN IF NOT EXISTS capability VARCHAR(20) NOT NULL DEFAULT 'TEACHING';
      CREATE INDEX IF NOT EXISTS idx_instructor_skill_evidences_verification
        ON instructor_skill_evidences(verification);
      ALTER TABLE instructor_certificates ADD COLUMN IF NOT EXISTS ocr_status VARCHAR(20);
      ALTER TABLE instructor_certificates ADD COLUMN IF NOT EXISTS ocr_raw_text TEXT;
      ALTER TABLE instructor_certificates ADD COLUMN IF NOT EXISTS ocr_extracted_data JSONB;
    `);
    // Bằng chứng cũ bị dựng lại theo phân loại mới (giữ lịch sử, không xóa).
    // Idempotent: chỉ đánh dấu lại rows cũ (verification còn DEFAULT 'INFERRED'
    // từ khi ADD COLUMN) — rows chứng chỉ mới sinh bởi refresh luôn VERIFIED
    // nên không bị đụng ở các lần boot sau (trước đây chạy mỗi boot → nghiệt
    // toàn bộ evidence sau mỗi lần khởi động).
    await dataSource.query(`
      UPDATE instructor_skill_evidences
      SET status = 'SUPERSEDED'
      WHERE status = 'ACTIVE' AND (metadata ->> 'extracted') = 'true'
        AND verification = 'INFERRED';
      UPDATE instructor_skill_evidences
      SET verification = 'DECLARED', weight = 0
      WHERE source_type = 'SELF_ASSESSMENT'
        AND (metadata ->> 'extracted') IS DISTINCT FROM 'true';
      UPDATE instructor_certificates ic
      SET ocr_raw_text = ac.ocr_raw_text,
          ocr_extracted_data = ac.ocr_extracted_data,
          ocr_status = ac.ocr_status
      FROM instructor_applications ia
      JOIN instructor_application_certificates ac ON ac.application_id = ia.id
      WHERE ic.user_id = ia.user_id
        AND ic.certificate_name = ac.certificate_name
        AND ic.issued_at IS NOT DISTINCT FROM ac.issued_at
        AND ic.ocr_extracted_data IS NULL
        AND ac.ocr_extracted_data IS NOT NULL;
    `);

    // 16. Evidence-driven assessment runs/history. Latest profile remains a
    // projection; immutable runs/results/snapshots are the audit trail.
    await dataSource.query(`
      ALTER TABLE instructor_skill_profiles ALTER COLUMN score DROP NOT NULL;
      ALTER TABLE instructor_skill_profiles ALTER COLUMN confidence DROP NOT NULL;
      ALTER TABLE instructor_skill_profiles
        ADD COLUMN IF NOT EXISTS assessment_status VARCHAR(30) NOT NULL DEFAULT 'PROVISIONAL';
      ALTER TABLE instructor_skill_profiles
        ADD COLUMN IF NOT EXISTS independent_evidence_count INT NOT NULL DEFAULT 0;
      ALTER TABLE instructor_skill_profiles
        ADD COLUMN IF NOT EXISTS current_run_id BIGINT;

      CREATE TABLE IF NOT EXISTS skill_assessment_runs (
        id BIGSERIAL PRIMARY KEY,
        instructor_id BIGINT NOT NULL REFERENCES instructor_profiles(id) ON DELETE CASCADE,
        trigger_type VARCHAR(30) NOT NULL,
        processing_status VARCHAR(20) NOT NULL DEFAULT 'PROCESSING',
        algorithm_version VARCHAR(30) NOT NULL,
        input_hash VARCHAR(64),
        affected_skill_ids BIGINT[],
        started_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
        completed_at TIMESTAMP,
        error TEXT,
        created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
      );
      CREATE INDEX IF NOT EXISTS idx_skill_assessment_runs_instructor_id
        ON skill_assessment_runs(instructor_id, id DESC);

      CREATE TABLE IF NOT EXISTS skill_assessment_results (
        id BIGSERIAL PRIMARY KEY,
        run_id BIGINT NOT NULL REFERENCES skill_assessment_runs(id) ON DELETE CASCADE,
        skill_id BIGINT NOT NULL REFERENCES instructor_skills(id) ON DELETE RESTRICT,
        score NUMERIC(4,3) CHECK (score BETWEEN 0 AND 1),
        confidence NUMERIC(4,3) CHECK (confidence BETWEEN 0 AND 1),
        assessment_status VARCHAR(30) NOT NULL,
        evidence_count INT NOT NULL DEFAULT 0,
        independent_evidence_count INT NOT NULL DEFAULT 0,
        verified_ratio NUMERIC(4,3) NOT NULL DEFAULT 0,
        explanation JSONB NOT NULL DEFAULT '{}'::jsonb,
        created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
        UNIQUE(run_id, skill_id)
      );

      CREATE TABLE IF NOT EXISTS skill_assessment_evidence_snapshots (
        id BIGSERIAL PRIMARY KEY,
        run_id BIGINT NOT NULL REFERENCES skill_assessment_runs(id) ON DELETE CASCADE,
        skill_id BIGINT NOT NULL REFERENCES instructor_skills(id) ON DELETE RESTRICT,
        evidence_id BIGINT REFERENCES instructor_skill_evidences(id) ON DELETE SET NULL,
        source_type VARCHAR(40) NOT NULL,
        source_id VARCHAR(100),
        independence_key VARCHAR(180) NOT NULL,
        eligible BOOLEAN NOT NULL,
        exclusion_reason VARCHAR(100),
        normalized_score NUMERIC(4,3),
        effective_weight NUMERIC(10,6),
        contribution JSONB NOT NULL DEFAULT '{}'::jsonb,
        created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
      );
      CREATE INDEX IF NOT EXISTS idx_skill_assessment_snapshots_run_skill
        ON skill_assessment_evidence_snapshots(run_id, skill_id);

      CREATE TABLE IF NOT EXISTS skill_recommendations (
        id BIGSERIAL PRIMARY KEY,
        instructor_id BIGINT NOT NULL REFERENCES instructor_profiles(id) ON DELETE CASCADE,
        skill_id BIGINT NOT NULL REFERENCES instructor_skills(id) ON DELETE RESTRICT,
        recommendation_type VARCHAR(50) NOT NULL,
        status VARCHAR(20) NOT NULL DEFAULT 'ACTIVE',
        rationale TEXT NOT NULL,
        created_by_run_id BIGINT REFERENCES skill_assessment_runs(id) ON DELETE SET NULL,
        completed_at TIMESTAMP,
        dismissed_at TIMESTAMP,
        created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
      );
      CREATE UNIQUE INDEX IF NOT EXISTS uq_skill_recommendations_active_gap
        ON skill_recommendations(instructor_id, skill_id, recommendation_type)
        WHERE status = 'ACTIVE';
    `);

    // END: Instructor Skill Profiling
    logger.log(
      'Khởi tạo / kiểm tra bảng instructor_skill_profiling thành công!',
    );

    // BEGIN: Student Assessment (writing sample -> CEFR + focus targets)
    await dataSource.query(`
      CREATE TABLE IF NOT EXISTS student_assessments (
        id BIGSERIAL PRIMARY KEY,
        user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        cefr_band VARCHAR(4),
        cefr_mean_level NUMERIC(4,2),
        vocab_coverage NUMERIC(4,3),
        vocab_low_confidence BOOLEAN,
        grammar_error_signal NUMERIC(7,2),
        grammar_reliability VARCHAR(8),
        word_count INT,
        accepted_changes INT,
        rejected_changes INT,
        grammar_model_version VARCHAR(80),
        vocab_model_version VARCHAR(80),
        text_sha256 CHAR(64),
        raw JSONB,
        created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
      );
      CREATE INDEX IF NOT EXISTS idx_student_assessments_user_created
        ON student_assessments (user_id, created_at DESC);
    `);
    // END: Student Assessment

    // BEGIN: Learner quiz (cloze từ vựng) + self-assessment — skill match 3 bước
    await dataSource.query(`
      CREATE TABLE IF NOT EXISTS student_quiz_attempts (
        id BIGSERIAL PRIMARY KEY,
        user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        form_seed BIGINT NOT NULL,
        item_count INT NOT NULL,
        raw_score INT NOT NULL,
        band VARCHAR(8),
        band_source VARCHAR(16),
        provisional_band VARCHAR(8),
        theta NUMERIC(8,4),
        se NUMERIC(8,4),
        calibrated BOOLEAN,
        per_band JSONB,
        responses JSONB,
        raw JSONB,
        model_version VARCHAR(80),
        created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
      );
      CREATE INDEX IF NOT EXISTS idx_student_quiz_attempts_user_created
        ON student_quiz_attempts (user_id, created_at DESC);

      -- Tự sửa width nếu bảng được tạo từ bản build cũ (idempotent).
      ALTER TABLE student_quiz_attempts ALTER COLUMN band TYPE VARCHAR(8);
      ALTER TABLE student_quiz_attempts ALTER COLUMN provisional_band TYPE VARCHAR(8);
      ALTER TABLE student_quiz_attempts ALTER COLUMN theta TYPE NUMERIC(8,4);
      ALTER TABLE student_quiz_attempts ALTER COLUMN se TYPE NUMERIC(8,4);

      CREATE TABLE IF NOT EXISTS student_self_assessments (
        id BIGSERIAL PRIMARY KEY,
        user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        band VARCHAR(8) NOT NULL,
        created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
      );
      CREATE INDEX IF NOT EXISTS idx_student_self_assessments_user_created
        ON student_self_assessments (user_id, created_at DESC);

      CREATE TABLE IF NOT EXISTS student_listening_attempts (
        id BIGSERIAL PRIMARY KEY,
        user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        answered_count INT NOT NULL,
        total_items INT NOT NULL,
        raw_score INT NOT NULL,
        score_pct INT NOT NULL,
        responses JSONB NOT NULL,
        form_version VARCHAR(255) NOT NULL,
        created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
      );
      CREATE INDEX IF NOT EXISTS idx_student_listening_attempts_user_created
        ON student_listening_attempts (user_id, created_at DESC);

      CREATE TABLE IF NOT EXISTS student_speaking_attempts (
        id BIGSERIAL PRIMARY KEY,
        user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        prompt_id VARCHAR(40) NOT NULL,
        level VARCHAR(8) NOT NULL,
        duration_seconds INT NOT NULL,
        audio_key VARCHAR(500) NOT NULL,
        audio_mime_type VARCHAR(100) NOT NULL,
        audio_size INT NOT NULL,
        transcript TEXT,
        transcription_status VARCHAR(16) NOT NULL,
        transcription_model VARCHAR(80),
        transcription_error VARCHAR(255),
        assessment_status VARCHAR(16) NOT NULL DEFAULT 'PENDING',
        grammar_score INT,
        vocabulary_score INT,
        fluency_score INT,
        overall_score INT,
        assessment_feedback JSONB,
        assessment_model VARCHAR(100),
        assessment_error VARCHAR(255),
        processing_attempts INT NOT NULL DEFAULT 0,
        next_attempt_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
        locked_at TIMESTAMPTZ,
        created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
      );
      ALTER TABLE student_speaking_attempts
        ADD COLUMN IF NOT EXISTS assessment_status VARCHAR(16) NOT NULL DEFAULT 'PENDING',
        ADD COLUMN IF NOT EXISTS grammar_score INT,
        ADD COLUMN IF NOT EXISTS vocabulary_score INT,
        ADD COLUMN IF NOT EXISTS fluency_score INT,
        ADD COLUMN IF NOT EXISTS overall_score INT,
        ADD COLUMN IF NOT EXISTS assessment_feedback JSONB,
        ADD COLUMN IF NOT EXISTS assessment_model VARCHAR(100),
        ADD COLUMN IF NOT EXISTS assessment_error VARCHAR(255),
        ADD COLUMN IF NOT EXISTS processing_attempts INT NOT NULL DEFAULT 0,
        ADD COLUMN IF NOT EXISTS next_attempt_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
        ADD COLUMN IF NOT EXISTS locked_at TIMESTAMPTZ;
      CREATE INDEX IF NOT EXISTS idx_student_speaking_attempts_user_created
        ON student_speaking_attempts (user_id, created_at DESC);
      CREATE INDEX IF NOT EXISTS idx_student_speaking_attempts_queue
        ON student_speaking_attempts (next_attempt_at, id)
        WHERE transcription_status = 'PROCESSING'
           OR (transcription_status = 'COMPLETED'
               AND assessment_status IN ('PENDING', 'PROCESSING'));
    `);
    // END: Learner quiz

    // Exam module — the listing API is available immediately after a fresh
    // database is created. Exam content is still populated separately by
    // `npm run seed:exams`; this block only provides the required schema.
    await dataSource.query(`
      DO $$ BEGIN
        CREATE TYPE exam_status AS ENUM ('DRAFT', 'PUBLISHED', 'ARCHIVED');
      EXCEPTION WHEN duplicate_object THEN null;
      END $$;
      DO $$ BEGIN
        CREATE TYPE exam_attempt_status AS ENUM ('IN_PROGRESS', 'SUBMITTED', 'EXPIRED');
      EXCEPTION WHEN duplicate_object THEN null;
      END $$;
      DO $$ BEGIN
        CREATE TYPE exam_question_type AS ENUM (
          'MULTIPLE_CHOICE', 'MULTI_SELECT', 'TRUE_FALSE', 'FILL_BLANK',
          'MATCHING', 'SHORT_ANSWER', 'ESSAY', 'AUDIO_RECORD'
        );
      EXCEPTION WHEN duplicate_object THEN null;
      END $$;
      DO $$ BEGIN
        CREATE TYPE exam_material_type AS ENUM ('AUDIO', 'PASSAGE', 'IMAGE', 'TEXT');
      EXCEPTION WHEN duplicate_object THEN null;
      END $$;

      CREATE TABLE IF NOT EXISTS exam_types (
        id BIGSERIAL PRIMARY KEY,
        name VARCHAR(100) NOT NULL UNIQUE,
        description TEXT,
        created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
      );
      CREATE TABLE IF NOT EXISTS exam_formats (
        id BIGSERIAL PRIMARY KEY,
        exam_type_id BIGINT NOT NULL REFERENCES exam_types(id),
        name VARCHAR(255) NOT NULL,
        version VARCHAR(50) NOT NULL,
        description TEXT,
        duration_seconds INTEGER,
        is_active BOOLEAN NOT NULL DEFAULT TRUE,
        effective_from DATE,
        effective_to DATE,
        created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
        UNIQUE (exam_type_id, name, version)
      );
      CREATE TABLE IF NOT EXISTS exam_format_sections (
        id BIGSERIAL PRIMARY KEY,
        exam_format_id BIGINT NOT NULL REFERENCES exam_formats(id) ON DELETE CASCADE,
        name VARCHAR(255) NOT NULL,
        description TEXT,
        instructions TEXT,
        position INTEGER NOT NULL,
        duration_seconds INTEGER,
        question_count INTEGER NOT NULL DEFAULT 0,
        section_type VARCHAR(20),
        created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
        UNIQUE (exam_format_id, position)
      );
      CREATE TABLE IF NOT EXISTS exams (
        id BIGSERIAL PRIMARY KEY,
        exam_format_id BIGINT NOT NULL REFERENCES exam_formats(id),
        title VARCHAR(255) NOT NULL,
        description TEXT,
        is_premium BOOLEAN NOT NULL DEFAULT FALSE,
        duration_seconds INTEGER,
        status exam_status NOT NULL DEFAULT 'DRAFT',
        created_by BIGINT REFERENCES users(id),
        published_at TIMESTAMP,
        created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
      );
      CREATE TABLE IF NOT EXISTS exam_sections (
        id BIGSERIAL PRIMARY KEY,
        exam_id BIGINT NOT NULL REFERENCES exams(id) ON DELETE CASCADE,
        format_section_id BIGINT REFERENCES exam_format_sections(id),
        name VARCHAR(255) NOT NULL,
        description TEXT,
        instructions TEXT,
        position INTEGER NOT NULL,
        duration_seconds INTEGER,
        question_count INTEGER NOT NULL DEFAULT 0,
        section_type VARCHAR(20),
        created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
        UNIQUE (exam_id, position)
      );
      CREATE TABLE IF NOT EXISTS exam_question_groups (
        id BIGSERIAL PRIMARY KEY,
        section_id BIGINT NOT NULL REFERENCES exam_sections(id) ON DELETE CASCADE,
        group_type VARCHAR(50) NOT NULL DEFAULT 'CUSTOM',
        title TEXT,
        instructions TEXT,
        position INTEGER NOT NULL DEFAULT 0,
        created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
        UNIQUE (section_id, position)
      );
      CREATE TABLE IF NOT EXISTS exam_group_materials (
        id BIGSERIAL PRIMARY KEY,
        group_id BIGINT NOT NULL REFERENCES exam_question_groups(id) ON DELETE CASCADE,
        type exam_material_type NOT NULL DEFAULT 'TEXT',
        title VARCHAR(255),
        content TEXT,
        file_url TEXT,
        transcript TEXT,
        position INTEGER NOT NULL DEFAULT 0,
        created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
      );
      CREATE TABLE IF NOT EXISTS exam_questions (
        id BIGSERIAL PRIMARY KEY,
        section_id BIGINT NOT NULL REFERENCES exam_sections(id) ON DELETE CASCADE,
        group_id BIGINT REFERENCES exam_question_groups(id) ON DELETE CASCADE,
        type exam_question_type NOT NULL DEFAULT 'MULTIPLE_CHOICE',
        question TEXT NOT NULL,
        explanation TEXT,
        points NUMERIC(8,2) NOT NULL DEFAULT 1,
        position INTEGER NOT NULL,
        created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
        UNIQUE (group_id, position)
      );
      CREATE TABLE IF NOT EXISTS exam_options (
        id BIGSERIAL PRIMARY KEY,
        question_id BIGINT NOT NULL REFERENCES exam_questions(id) ON DELETE CASCADE,
        content TEXT NOT NULL,
        is_correct BOOLEAN NOT NULL DEFAULT FALSE,
        position INTEGER NOT NULL,
        created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
        UNIQUE (question_id, position)
      );
      CREATE TABLE IF NOT EXISTS exam_attempts (
        id BIGSERIAL PRIMARY KEY,
        exam_id BIGINT NOT NULL REFERENCES exams(id) ON DELETE CASCADE,
        user_id BIGINT NOT NULL REFERENCES users(id),
        score NUMERIC(8,2) NOT NULL DEFAULT 0,
        correct_count INTEGER NOT NULL DEFAULT 0,
        total_questions INTEGER NOT NULL DEFAULT 0,
        status exam_attempt_status NOT NULL DEFAULT 'IN_PROGRESS',
        started_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
        submitted_at TIMESTAMP,
        created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
      );
      CREATE TABLE IF NOT EXISTS exam_answers (
        id BIGSERIAL PRIMARY KEY,
        attempt_id BIGINT NOT NULL REFERENCES exam_attempts(id) ON DELETE CASCADE,
        question_id BIGINT NOT NULL REFERENCES exam_questions(id) ON DELETE CASCADE,
        selected_option_id BIGINT REFERENCES exam_options(id) ON DELETE SET NULL,
        answer_text TEXT,
        is_correct BOOLEAN NOT NULL DEFAULT FALSE,
        earned_points NUMERIC(8,2) NOT NULL DEFAULT 0,
        created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
        UNIQUE (attempt_id, question_id)
      );
      ALTER TABLE exam_types ADD COLUMN IF NOT EXISTS deleted_at TIMESTAMP;
      ALTER TABLE exam_formats ADD COLUMN IF NOT EXISTS deleted_at TIMESTAMP;
      ALTER TABLE exams ADD COLUMN IF NOT EXISTS deleted_at TIMESTAMP;
      CREATE INDEX IF NOT EXISTS idx_exams_status ON exams(status);
      CREATE INDEX IF NOT EXISTS idx_exams_format_id ON exams(exam_format_id);
      CREATE INDEX IF NOT EXISTS idx_exam_types_deleted_at ON exam_types(deleted_at);
      CREATE INDEX IF NOT EXISTS idx_exam_formats_deleted_at ON exam_formats(deleted_at);
      CREATE INDEX IF NOT EXISTS idx_exams_deleted_at ON exams(deleted_at);
      CREATE INDEX IF NOT EXISTS idx_exam_sections_exam_id ON exam_sections(exam_id);
      CREATE INDEX IF NOT EXISTS idx_exam_questions_group_id ON exam_questions(group_id);
      CREATE INDEX IF NOT EXISTS idx_exam_options_question_id ON exam_options(question_id);
      CREATE INDEX IF NOT EXISTS idx_exam_attempts_user_id ON exam_attempts(user_id);
      CREATE INDEX IF NOT EXISTS idx_exam_answers_attempt_id ON exam_answers(attempt_id);
    `);

    // Flashcards — shared decks plus each student's adaptive review state.
    await dataSource.query(`
      CREATE TABLE IF NOT EXISTS flashcard_sets (
        id BIGSERIAL PRIMARY KEY,
        code VARCHAR(80) NOT NULL UNIQUE,
        title VARCHAR(160) NOT NULL,
        description TEXT,
        level VARCHAR(20),
        category VARCHAR(50) DEFAULT 'GENERAL',
        is_system BOOLEAN NOT NULL DEFAULT TRUE,
        user_id BIGINT REFERENCES users(id) ON DELETE CASCADE,
        is_published BOOLEAN NOT NULL DEFAULT TRUE,
        created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
      );
      ALTER TABLE flashcard_sets ADD COLUMN IF NOT EXISTS category VARCHAR(50) DEFAULT 'GENERAL';
      ALTER TABLE flashcard_sets ADD COLUMN IF NOT EXISTS is_system BOOLEAN NOT NULL DEFAULT TRUE;
      ALTER TABLE flashcard_sets ADD COLUMN IF NOT EXISTS user_id BIGINT REFERENCES users(id) ON DELETE CASCADE;
      CREATE INDEX IF NOT EXISTS idx_flashcard_sets_user ON flashcard_sets(user_id);

      CREATE TABLE IF NOT EXISTS flashcards (
        id BIGSERIAL PRIMARY KEY,
        set_id BIGINT NOT NULL REFERENCES flashcard_sets(id) ON DELETE CASCADE,
        term VARCHAR(255) NOT NULL,
        definition TEXT NOT NULL,
        pronunciation VARCHAR(255),
        example_sentence TEXT,
        example_translation TEXT,
        position INTEGER NOT NULL DEFAULT 0,
        created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
        UNIQUE (set_id, term)
      );
      CREATE TABLE IF NOT EXISTS student_flashcard_reviews (
        id BIGSERIAL PRIMARY KEY,
        user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        flashcard_id BIGINT NOT NULL REFERENCES flashcards(id) ON DELETE CASCADE,
        interval_days NUMERIC(8,3) NOT NULL DEFAULT 0,
        repetitions INTEGER NOT NULL DEFAULT 0,
        last_rating VARCHAR(12),
        due_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
        last_reviewed_at TIMESTAMPTZ,
        created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
        UNIQUE (user_id, flashcard_id)
      );
      CREATE INDEX IF NOT EXISTS idx_flashcards_set_position ON flashcards(set_id, position);
      CREATE INDEX IF NOT EXISTS idx_student_flashcard_reviews_due
        ON student_flashcard_reviews(user_id, due_at);

      INSERT INTO flashcard_sets (code, title, description, level, category, is_system)
      VALUES
        ('toeic-contracts', 'TOEIC: Hợp đồng & Đàm phán', 'Từ vựng trọng tâm về hợp đồng, thỏa thuận và đàm phán thương mại trong TOEIC.', '550+', 'TOEIC', TRUE),
        ('toeic-marketing', 'TOEIC: Tiếp thị & Quảng bá', 'Từ vựng chiến lược tiếp thị, khách hàng, thị hiếu và nghiên cứu thị trường.', '500+', 'TOEIC', TRUE),
        ('toeic-warranties', 'TOEIC: Bảo hành & Đổi trả', 'Từ vựng về bảo hành sản phẩm, chính sách bảo đảm chất lượng và dịch vụ.', '600+', 'TOEIC', TRUE),
        ('toeic-business', 'TOEIC: Kế hoạch kinh doanh & Quản trị', 'Từ vựng lập kế hoạch kinh doanh, phát triển doanh nghiệp và đánh giá rủi ro.', '650+', 'TOEIC', TRUE),
        ('toeic-conferences', 'TOEIC: Hội nghị & Sự kiện', 'Từ vựng tổ chức hội thảo, đặt địa điểm, tiếp đón đại biểu và tham gia sự kiện.', '550+', 'TOEIC', TRUE),
        ('toeic-office', 'TOEIC: Văn phòng & Nhân sự', 'Từ vựng tác nghiệp công sở thường ngày, tuyển dụng và phân công công việc.', '500+', 'TOEIC', TRUE),
        ('ielts-environment', 'IELTS: Môi trường & Sinh thái', 'Từ vựng học thuật quan trọng về biến đổi khí hậu, sinh thái và năng lượng tái tạo.', 'B2-C1', 'IELTS', TRUE),
        ('ielts-education', 'IELTS: Giáo dục & Phát triển', 'Từ vựng học thuật chủ đề giáo dục, phương pháp học tập và bình đẳng cơ hội.', 'B2-C1', 'IELTS', TRUE),
        ('daily-english', 'English mỗi ngày', 'Từ vựng thông dụng cho giao tiếp hằng ngày trong mọi ngữ cảnh.', 'A1-A2', 'GENERAL', TRUE),
        ('daily-idioms', 'Thành ngữ & Cụm từ giao tiếp', 'Các cụm từ tự nhiên và thành ngữ thông dụng giúp nói tiếng Anh mượt mà hơn.', 'B1-B2', 'GENERAL', TRUE)
      ON CONFLICT (code) DO UPDATE SET
        title = EXCLUDED.title,
        description = EXCLUDED.description,
        level = EXCLUDED.level,
        category = EXCLUDED.category;

      INSERT INTO flashcards
        (set_id, term, definition, pronunciation, example_sentence, example_translation, position)
      SELECT s.id, v.term, v.definition, v.pronunciation, v.example_sentence, v.example_translation, v.position
      FROM (VALUES
        -- TOEIC: Contracts
        ('toeic-contracts', 'agreement', 'thỏa thuận, hợp đồng', '/əˈɡriːmənt/', 'The two companies finally reached a mutual agreement.', 'Hai công ty cuối cùng đã đạt được một thỏa thuận chung.', 1),
        ('toeic-contracts', 'assurance', 'sự cam đoan, sự bảo đảm', '/əˈʃʊərəns/', 'The supplier gave an assurance of timely delivery.', 'Nhà cung cấp đã đưa ra sự bảo đảm về việc giao hàng đúng hẹn.', 2),
        ('toeic-contracts', 'cancellation', 'sự hủy bỏ', '/ˌkænsəˈleɪʃn/', 'The contract states that cancellation requires 30 days notice.', 'Hợp đồng nêu rõ việc hủy bỏ cần thông báo trước 30 ngày.', 3),
        ('toeic-contracts', 'determine', 'xác định, quyết định', '/dɪˈtɜːmɪn/', 'The committee will determine the exact terms tomorrow.', 'Ủy ban sẽ xác định các điều khoản chính xác vào ngày mai.', 4),
        ('toeic-contracts', 'engage', 'tham gia, cam kết, thuê', '/ɪnˈɡeɪdʒ/', 'Both parties agreed to engage in further negotiations.', 'Cả hai bên đã đồng ý tham gia vào các cuộc đàm phán tiếp theo.', 5),
        ('toeic-contracts', 'establish', 'thiết lập, thành lập', '/ɪˈstæblɪʃ/', 'The new law helps establish clearer guidelines for business.', 'Luật mới giúp thiết lập những hướng dẫn rõ ràng hơn cho doanh nghiệp.', 6),
        ('toeic-contracts', 'obligate', 'bắt buộc, ép buộc', '/ˈɒblɪɡeɪt/', 'The contract obligates the contractor to finish on time.', 'Hợp đồng bắt buộc nhà thầu phải hoàn thành đúng hạn.', 7),
        ('toeic-contracts', 'party', 'bên tham gia (hợp đồng)', '/ˈpɑːti/', 'Neither party was willing to make any concessions.', 'Không bên nào sẵn sàng đưa ra bất kỳ nhượng bộ nào.', 8),
        ('toeic-contracts', 'provision', 'điều khoản, sự cung cấp', '/prəˈvɪʒn/', 'You should carefully read every provision of the lease.', 'Bạn nên đọc kỹ từng điều khoản của hợp đồng thuê.', 9),
        ('toeic-contracts', 'resolve', 'giải quyết, dàn xếp', '/rɪˈzɒlv/', 'They held a special session to resolve the dispute.', 'Họ đã tổ chức một phiên họp đặc biệt để giải quyết tranh chấp.', 10),
        ('toeic-contracts', 'specific', 'cụ thể, rõ ràng', '/spəˈsɪfɪk/', 'Please provide specific details about the project timeline.', 'Vui lòng cung cấp chi tiết cụ thể về mốc thời gian dự án.', 11),
        ('toeic-contracts', 'negotiate', 'đàm phán, thương lượng', '/nɪˈɡəʊʃieɪt/', 'They spent three days negotiating the terms of the merger.', 'Họ mất ba ngày để thương lượng các điều khoản sáp nhập.', 12),

        -- TOEIC: Marketing
        ('toeic-marketing', 'attract', 'thu hút, hấp dẫn', '/əˈtrækt/', 'The new campaign is designed to attract younger customers.', 'Chiến dịch mới được thiết kế để thu hút khách hàng trẻ tuổi hơn.', 1),
        ('toeic-marketing', 'compare', 'so sánh, đối chiếu', '/kəmˈpeə(r)/', 'Always compare prices before buying expensive equipment.', 'Luôn so sánh giá trước khi mua thiết bị đắt tiền.', 2),
        ('toeic-marketing', 'competition', 'sự cạnh tranh, đối thủ', '/ˌkɒmpəˈtɪʃn/', 'Intense competition forced the retailer to lower its prices.', 'Cạnh tranh gay gắt buộc nhà bán lẻ phải hạ giá.', 3),
        ('toeic-marketing', 'consume', 'tiêu thụ, tiêu dùng', '/kənˈsjuːm/', 'Modern consumers consume information mostly via smartphones.', 'Người tiêu dùng hiện đại tiêu thụ thông tin chủ yếu qua điện thoại thông minh.', 4),
        ('toeic-marketing', 'convince', 'thuyết phục', '/kənˈvɪns/', 'The presenter managed to convince investors to support the idea.', 'Người thuyết trình đã thuyết phục được các nhà đầu tư ủng hộ ý tưởng.', 5),
        ('toeic-marketing', 'currently', 'hiện tại, hiện nay', '/ˈkʌrəntli/', 'We are currently running an online survey for market research.', 'Hiện tại chúng tôi đang tiến hành khảo sát trực tuyến để nghiên cứu thị trường.', 6),
        ('toeic-marketing', 'inspire', 'truyền cảm hứng', '/ɪnˈspaɪə(r)/', 'The founder speech inspired the whole marketing team.', 'Bài phát biểu của người sáng lập đã truyền cảm hứng cho toàn đội ngũ marketing.', 7),
        ('toeic-marketing', 'persuasion', 'sự thuyết phục', '/pəˈsweɪʒn/', 'Effective advertising relies on clear and honest persuasion.', 'Quảng cáo hiệu quả dựa trên sự thuyết phục rõ ràng và trung thực.', 8),
        ('toeic-marketing', 'productive', 'năng suất, hiệu quả', '/prəˈdʌktɪv/', 'The brainstorming session turned out to be very productive.', 'Buổi động não hóa ra rất năng suất và hiệu quả.', 9),
        ('toeic-marketing', 'satisfaction', 'sự hài lòng, thỏa mãn', '/ˌsætɪsˈfækʃn/', 'Customer satisfaction is our company highest priority.', 'Sự hài lòng của khách hàng là ưu tiên cao nhất của công ty chúng tôi.', 10),

        -- TOEIC: Warranties
        ('toeic-warranties', 'warranty', 'bảo hành, phiếu bảo hành', '/ˈwɒrənti/', 'This laptop comes with a two-year manufacturer warranty.', 'Chiếc máy tính xách tay này đi kèm với bảo hành nhà sản xuất hai năm.', 1),
        ('toeic-warranties', 'characteristic', 'đặc tính, nét đặc trưng', '/ˌkærəktəˈrɪstɪk/', 'Durability is a key characteristic of our products.', 'Độ bền là đặc tính cốt lõi của các sản phẩm chúng tôi.', 2),
        ('toeic-warranties', 'consequence', 'hậu quả, kết quả', '/ˈkɒnsɪkwəns/', 'Failing to service the machine regularly will have bad consequences.', 'Việc không bảo dưỡng máy thường xuyên sẽ gây hậu quả xấu.', 3),
        ('toeic-warranties', 'consideration', 'sự cân nhắc, xem xét', '/kənˌsɪdəˈreɪʃn/', 'Thank you for taking our warranty proposal into consideration.', 'Cảm ơn bạn đã đưa đề xuất bảo hành của chúng tôi vào diện xem xét.', 4),
        ('toeic-warranties', 'coverage', 'phạm vi bảo hiểm, bảo hành', '/ˈkʌvərɪdʒ/', 'Does this plan provide coverage for accidental damage?', 'Gói này có bao gồm phạm vi bảo hành cho hư hại do tai nạn không?', 5),
        ('toeic-warranties', 'expiration', 'sự hết hạn, mãn hạn', '/ˌekspəˈreɪʃn/', 'Please renew your service contract before its expiration.', 'Vui lòng gia hạn hợp đồng dịch vụ trước khi nó hết hạn.', 6),
        ('toeic-warranties', 'frequently', 'thường xuyên', '/ˈfriːkwəntli/', 'Customers frequently ask about our refund and return policy.', 'Khách hàng thường xuyên hỏi về chính sách hoàn tiền và trả hàng của chúng tôi.', 7),
        ('toeic-warranties', 'reputation', 'danh tiếng, uy tín', '/ˌrepjuˈteɪʃn/', 'The brand has built a strong reputation for excellent customer care.', 'Thương hiệu đã xây dựng được uy tín vững chắc về dịch vụ chăm sóc khách hàng xuất sắc.', 8),
        ('toeic-warranties', 'require', 'yêu cầu, đòi hỏi', '/rɪˈkwaɪə(r)/', 'Warranty claims require proof of purchase such as a receipt.', 'Yêu cầu bảo hành đòi hỏi phải có bằng chứng mua hàng như hóa đơn.', 9),

        -- TOEIC: Business Planning
        ('toeic-business', 'address', 'giải quyết, xử lý (vấn đề)', '/əˈdres/', 'The CEO gave a speech to address employee concerns.', 'Tổng giám đốc đã phát biểu để giải quyết những mối quan ngại của nhân viên.', 1),
        ('toeic-business', 'demonstrate', 'chứng minh, minh họa', '/ˈdemənstreɪt/', 'The test results demonstrate high efficiency.', 'Kết quả kiểm tra chứng minh hiệu suất cao.', 2),
        ('toeic-business', 'develop', 'phát triển, mở rộng', '/dɪˈveləp/', 'We need to develop a clearer business plan for next quarter.', 'Chúng ta cần phát triển một kế hoạch kinh doanh rõ ràng hơn cho quý tới.', 3),
        ('toeic-business', 'evaluate', 'đánh giá, định giá', '/ɪˈvæljueɪt/', 'Consultants were hired to evaluate company operations.', 'Các chuyên gia tư vấn đã được thuê để đánh giá hoạt động công ty.', 4),
        ('toeic-business', 'gather', 'thu thập, tập hợp', '/ˈɡæðə(r)/', 'The team gathered data from several different sources.', 'Đội ngũ đã thu thập dữ liệu từ nhiều nguồn khác nhau.', 5),
        ('toeic-business', 'primarily', 'chủ yếu, trước hết', '/praɪˈmerəli/', 'Our revenue growth was primarily driven by overseas sales.', 'Tăng trưởng doanh thu của chúng tôi chủ yếu đến từ doanh số nước ngoài.', 6),
        ('toeic-business', 'strategy', 'chiến lược', '/ˈstrætədʒi/', 'We need a robust strategy to enter emerging markets.', 'Chúng ta cần một chiến lược vững chắc để thâm nhập thị trường mới nổi.', 7),
        ('toeic-business', 'substitute', 'sự thay thế, vật thay thế', '/ˈsʌbstɪtjuːt/', 'There is no substitute for thorough market preparation.', 'Không có sự thay thế nào cho việc chuẩn bị kỹ lưỡng về thị trường.', 8),

        -- TOEIC: Conferences
        ('toeic-conferences', 'accommodate', 'chứa được, đáp ứng', '/əˈkɒmədeɪt/', 'The hall can comfortably accommodate five hundred delegates.', 'Hội trường có thể chứa thoải mái 500 đại biểu.', 1),
        ('toeic-conferences', 'arrangement', 'sự sắp xếp, thu xếp', '/əˈreɪndʒmənt/', 'Special arrangements were made for international attendees.', 'Những sự sắp xếp đặc biệt đã được thực hiện cho người tham dự quốc tế.', 2),
        ('toeic-conferences', 'attend', 'tham dự, có mặt', '/əˈtend/', 'Over three hundred professionals will attend the annual conference.', 'Hơn 300 chuyên gia sẽ tham dự hội nghị thường niên.', 3),
        ('toeic-conferences', 'register', 'đăng ký', '/ˈredʒɪstə(r)/', 'Participants must register before the end of the month.', 'Người tham gia phải đăng ký trước cuối tháng.', 4),
        ('toeic-conferences', 'session', 'phiên họp, buổi hội thảo', '/ˈseʃn/', 'The morning session will focus on artificial intelligence.', 'Phiên họp buổi sáng sẽ tập trung vào trí tuệ nhân tạo.', 5),
        ('toeic-conferences', 'venue', 'địa điểm tổ chức', '/ˈvenjuː/', 'The downtown convention center is an ideal venue.', 'Trung tâm hội nghị trung tâm thành phố là một địa điểm lý tưởng.', 6),

        -- TOEIC: Office & Personnel
        ('toeic-office', 'deadline', 'hạn chót', '/ˈdedlaɪn/', 'All quarterly reports must be submitted by the Friday deadline.', 'Tất cả báo cáo quý phải được nộp trước hạn chót thứ Sáu.', 1),
        ('toeic-office', 'recruit', 'tuyển dụng', '/rɪˈkruːt/', 'Human resources plans to recruit talented software engineers.', 'Phòng nhân sự dự định tuyển dụng các kỹ sư phần mềm tài năng.', 2),
        ('toeic-office', 'schedule', 'lên lịch, thời khóa biểu', '/ˈskedʒuːl/', 'Please schedule a one-on-one review with your manager.', 'Vui lòng lên lịch một buổi đánh giá 1-1 với người quản lý của bạn.', 3),
        ('toeic-office', 'colleague', 'đồng nghiệp', '/ˈkɒliːɡ/', 'She collaborated with her colleagues to finish the proposal.', 'Cô ấy đã cộng tác với các đồng nghiệp để hoàn thành đề xuất.', 4),
        ('toeic-office', 'conduct', 'tiến hành, chỉ đạo', '/kənˈdʌkt/', 'The audit team will conduct an inspection next Tuesday.', 'Nhóm kiểm toán sẽ tiến hành thanh tra vào thứ Ba tới.', 5),
        ('toeic-office', 'supervisor', 'người giám sát, quản lý', '/ˈsuːpəvaɪzə(r)/', 'Always notify your direct supervisor when taking leave.', 'Luôn thông báo cho người giám sát trực tiếp khi bạn xin nghỉ phép.', 6),

        -- IELTS: Environment
        ('ielts-environment', 'biodiversity', 'sự đa dạng sinh học', '/ˌbaɪəʊdaɪˈvɜːsəti/', 'Tropical rainforests have rich biodiversity that must be protected.', 'Các khu rừng mưa nhiệt đới có sự đa dạng sinh học phong phú cần được bảo vệ.', 1),
        ('ielts-environment', 'conservation', 'sự bảo tồn', '/ˌkɒnsəˈveɪʃn/', 'Conservation efforts have helped save several endangered species.', 'Các nỗ lực bảo tồn đã giúp cứu nhiều loài có nguy cơ tuyệt chủng.', 2),
        ('ielts-environment', 'deforestation', 'nạn phá rừng', '/diːˌfɒrɪˈsteɪʃn/', 'Deforestation is one of the main drivers of climate change.', 'Nạn phá rừng là một trong những nguyên nhân chính gây ra biến đổi khí hậu.', 3),
        ('ielts-environment', 'emission', 'khí thải, sự phát thải', '/iˈmɪʃn/', 'Governments agreed on targets to cut greenhouse gas emissions.', 'Các chính phủ đã đồng ý về mục tiêu cắt giảm lượng khí thải nhà kính.', 4),
        ('ielts-environment', 'renewable', 'có thể tái tạo', '/rɪˈnjuːəbl/', 'Renewable energy sources like wind and solar are expanding rapidly.', 'Các nguồn năng lượng tái tạo như gió và mặt trời đang mở rộng nhanh chóng.', 5),
        ('ielts-environment', 'sustainable', 'bền vững', '/səˈsteɪnəbl/', 'We urgently need sustainable practices in agriculture.', 'Chúng ta rất cần các biện pháp thực hành bền vững trong nông nghiệp.', 6),
        ('ielts-environment', 'contaminate', 'làm ô nhiễm, làm bẩn', '/kənˈtæmɪneɪt/', 'Industrial waste continues to contaminate clean water sources.', 'Chất thải công nghiệp tiếp tục làm ô nhiễm các nguồn nước sạch.', 7),

        -- IELTS: Education
        ('ielts-education', 'curriculum', 'chương trình giảng dạy', '/kəˈrɪkjələm/', 'Schools are updating their curriculum to include digital skills.', 'Các trường học đang cập nhật chương trình giảng dạy để bổ sung các kỹ năng số.', 1),
        ('ielts-education', 'pedagogy', 'phương pháp sư phạm', '/ˈpedəɡɒdʒi/', 'Modern pedagogy encourages active student participation.', 'Phương pháp sư phạm hiện đại khuyến khích học sinh chủ động tham gia.', 2),
        ('ielts-education', 'literacy', 'sự biết đọc biết viết, khả năng tiếp cận', '/ˈlɪtərəsi/', 'Financial literacy is becoming essential for young adults.', 'Hiểu biết tài chính đang trở nên thiết yếu đối với thanh niên.', 3),
        ('ielts-education', 'qualification', 'bằng cấp, tiêu chuẩn chuyên môn', '/ˌkwɒlɪfɪˈkeɪʃn/', 'Higher educational qualifications usually lead to better salaries.', 'Bằng cấp học vấn cao hơn thường đem lại mức lương tốt hơn.', 4),
        ('ielts-education', 'disparity', 'sự chênh lệch, bất bình đẳng', '/dɪˈspærəti/', 'The report highlights the disparity in educational funding between regions.', 'Báo cáo làm nổi bật sự chênh lệch trong ngân sách giáo dục giữa các vùng.', 5),

        -- Daily English
        ('daily-english', 'appointment', 'cuộc hẹn', '/əˈpɔɪntmənt/', 'I have a dentist appointment at three this afternoon.', 'Tôi có lịch hẹn nha sĩ lúc ba giờ chiều nay.', 1),
        ('daily-english', 'borrow', 'mượn', '/ˈbɒrəʊ/', 'Can I borrow your umbrella? It started to rain heavily.', 'Tôi có thể mượn chiếc ô của bạn không? Trời bắt đầu mưa to rồi.', 2),
        ('daily-english', 'delicious', 'ngon miệng', '/dɪˈlɪʃəs/', 'The food at this restaurant is delicious and reasonably priced.', 'Đồ ăn ở nhà hàng này rất ngon và giá cả hợp lý.', 3),
        ('daily-english', 'directions', 'chỉ đường, phương hướng', '/dəˈrekʃənz/', 'Could you please give me directions to the nearest subway?', 'Bạn có thể vui lòng chỉ đường đến ga tàu điện ngầm gần nhất không?', 4),
        ('daily-english', 'improve', 'cải thiện, nâng cao', '/ɪmˈpruːv/', 'Practice speaking every single day to improve your fluency.', 'Hãy luyện tập mỗi ngày để cải thiện sự lưu loát của bạn.', 5),
        ('daily-english', 'convenient', 'tiện lợi, thuận tiện', '/kənˈviːniənt/', 'Living near a supermarket is very convenient.', 'Sống gần một siêu thị thì rất tiện lợi.', 6),
        ('daily-english', 'recommend', 'giới thiệu, khuyên bảo', '/ˌrekəˈmend/', 'Can you recommend a good book to learn English vocabulary?', 'Bạn có thể gợi ý một cuốn sách hay để học từ vựng tiếng Anh không?', 7),

        -- Daily Idioms
        ('daily-idioms', 'piece of cake', 'dễ như ăn bánh, rất dễ dàng', '/piːs əv keɪk/', 'Don not worry about the exam, it will be a piece of cake.', 'Đừng lo về bài thi, nó sẽ dễ như ăn bánh thôi.', 1),
        ('daily-idioms', 'under the weather', 'cảm thấy không khỏe, mệt mỏi', '/ˈʌndə ðə ˈweðə(r)/', 'I am feeling a bit under the weather today, so I will rest.', 'Hôm nay tôi cảm thấy hơi mệt trong người, nên tôi sẽ nghỉ ngơi.', 2),
        ('daily-idioms', 'break the ice', 'phá vỡ sự ngại ngùng ban đầu', '/breɪk ði aɪs/', 'A short funny story helped break the ice at the start of the meeting.', 'Một mẩu chuyện cười ngắn đã giúp phá tan bầu không khí ngại ngùng lúc đầu buổi họp.', 3),
        ('daily-idioms', 'once in a blue moon', 'rất hiếm khi', '/wʌns ɪn ə bluː muːn/', 'He lives abroad, so we only see him once in a blue moon.', 'Anh ấy sống ở nước ngoài nên chúng tôi chỉ rất hiếm khi mới gặp anh ấy.', 4),
        ('daily-idioms', 'hit the books', 'bắt đầu học bài chăm chỉ', '/hɪt ðə bʊks/', 'I have exams next week, so it is time to hit the books.', 'Tôi có bài thi tuần sau rồi, đã đến lúc phải cắm đầu vào học.', 5)
      ) AS v(code, term, definition, pronunciation, example_sentence, example_translation, position)
      JOIN flashcard_sets s ON s.code = v.code
      ON CONFLICT (set_id, term) DO UPDATE SET
        definition = EXCLUDED.definition,
        pronunciation = EXCLUDED.pronunciation,
        example_sentence = EXCLUDED.example_sentence,
        example_translation = EXCLUDED.example_translation;

      -- Dictations & Sentences for DailyDictation practice
      CREATE TABLE IF NOT EXISTS dictations (
        id BIGSERIAL PRIMARY KEY,
        title VARCHAR(255) NOT NULL,
        description TEXT,
        audio_url TEXT,
        audio_source VARCHAR(20) NOT NULL DEFAULT 'UPLOAD',
        tts_voice VARCHAR(255),
        tts_rate REAL,
        level VARCHAR(50) DEFAULT 'BEGINNER',
        category VARCHAR(50) DEFAULT 'SHORT_CONVERSATIONS',
        play_limit INTEGER,
        created_by BIGINT,
        created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
      );
      ALTER TABLE dictations ADD COLUMN IF NOT EXISTS category VARCHAR(50) DEFAULT 'SHORT_CONVERSATIONS';
      -- Nguồn âm thanh: UPLOAD (tệp tải lên) hoặc TTS (giọng đọc máy).
      ALTER TABLE dictations ALTER COLUMN audio_url DROP NOT NULL;
      ALTER TABLE dictations ADD COLUMN IF NOT EXISTS audio_source VARCHAR(20) NOT NULL DEFAULT 'UPLOAD';
      ALTER TABLE dictations ADD COLUMN IF NOT EXISTS tts_voice VARCHAR(255);
      ALTER TABLE dictations ADD COLUMN IF NOT EXISTS tts_rate REAL;
      -- Các bài cũ không có tệp audio thực chất đang được đọc bằng TTS.
      UPDATE dictations SET audio_source = 'TTS'
        WHERE (audio_url IS NULL OR TRIM(audio_url) = '') AND audio_source = 'UPLOAD';

      CREATE TABLE IF NOT EXISTS dictation_sentences (
        id BIGSERIAL PRIMARY KEY,
        dictation_id BIGINT NOT NULL REFERENCES dictations(id) ON DELETE CASCADE,
        sentence TEXT NOT NULL,
        start_time INTEGER NOT NULL DEFAULT 0,
        end_time INTEGER NOT NULL DEFAULT 0,
        position INTEGER NOT NULL DEFAULT 0,
        hint TEXT,
        translation TEXT,
        created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
      );
      ALTER TABLE dictation_sentences ADD COLUMN IF NOT EXISTS translation TEXT;

      -- Legacy: luồng luyện tập hiện không chấm điểm nên không ghi attempt/answer.
      -- Giữ bảng để tương thích dữ liệu cũ, không dùng trong code.
      CREATE TABLE IF NOT EXISTS dictation_attempts (
        id BIGSERIAL PRIMARY KEY,
        dictation_id BIGINT NOT NULL REFERENCES dictations(id) ON DELETE CASCADE,
        user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        accuracy NUMERIC(5,2) DEFAULT 0,
        created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
        submitted_at TIMESTAMPTZ
      );

      CREATE TABLE IF NOT EXISTS dictation_answers (
        id BIGSERIAL PRIMARY KEY,
        attempt_id BIGINT NOT NULL REFERENCES dictation_attempts(id) ON DELETE CASCADE,
        sentence_id BIGINT NOT NULL REFERENCES dictation_sentences(id) ON DELETE CASCADE,
        answer_text TEXT,
        is_correct BOOLEAN DEFAULT FALSE,
        similarity NUMERIC(5,2),
        created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
      );

      CREATE TABLE IF NOT EXISTS dictation_progress (
        id BIGSERIAL PRIMARY KEY,
        dictation_id BIGINT NOT NULL REFERENCES dictations(id) ON DELETE CASCADE,
        user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        last_position INTEGER NOT NULL DEFAULT 0,
        updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
        UNIQUE (dictation_id, user_id)
      );

      CREATE TABLE IF NOT EXISTS lesson_dictations (
        id BIGSERIAL PRIMARY KEY,
        lesson_id BIGINT NOT NULL,
        dictation_id BIGINT NOT NULL REFERENCES dictations(id) ON DELETE CASCADE,
        created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
      );

      CREATE INDEX IF NOT EXISTS idx_dictation_sentences_dictation ON dictation_sentences(dictation_id, position);
      CREATE INDEX IF NOT EXISTS idx_dictation_attempts_user ON dictation_attempts(user_id, dictation_id);

      -- Xoá các câu seed bị chèn lặp qua nhiều lần boot (giữ id nhỏ nhất mỗi vị trí)
      DELETE FROM dictation_sentences a
      USING dictation_sentences b
      WHERE a.dictation_id = b.dictation_id
        AND a.position = b.position
        AND a.id > b.id;

      -- Seed Dictations if empty
      INSERT INTO dictations (id, title, description, level, category, audio_url, audio_source)
      VALUES
        (1, 'Hội thoại 1: At the Coffee Shop (Gọi món & Đồ uống)', 'Hội thoại gọi cà phê hằng ngày, chọn cỡ ly, sữa và thanh toán thẻ.', 'BEGINNER', 'SHORT_CONVERSATIONS', NULL, 'TTS'),
        (2, 'Hội thoại 2: Asking for Directions (Hỏi đường đến ga tàu)', 'Các mẫu câu chỉ đường cơ bản: đi thẳng, rẽ trái, ngã tư và bưu điện đối diện.', 'ELEMENTARY', 'SHORT_CONVERSATIONS', NULL, 'TTS'),
        (3, 'TOEIC Listening: Workplace & Meeting Arrangements', 'Đoạn hội thoại ngắn thường gặp trong bài thi TOEIC về phê duyệt ngân sách và lịch họp.', 'INTERMEDIATE', 'TOEIC', NULL, 'TTS'),
        (4, 'IELTS Section 1: Hotel Booking & Registration', 'Đoạn thoại điền thông tin đăng ký phòng khách sạn, đánh vần họ tên và dịch vụ đưa đón.', 'INTERMEDIATE', 'IELTS', NULL, 'TTS')
      ON CONFLICT (id) DO UPDATE SET
        title = EXCLUDED.title,
        description = EXCLUDED.description,
        level = EXCLUDED.level,
        category = EXCLUDED.category;

      -- Seed trên chèn id tường minh (1..4) nên sequence không tự tăng theo.
      -- Đồng bộ lại để lần tạo bài nghe mới không bị
      -- "duplicate key value violates unique constraint dictations_pkey".
      SELECT setval(
        pg_get_serial_sequence('dictations', 'id'),
        COALESCE((SELECT MAX(id) FROM dictations), 0) + 1,
        false
      );

      -- Seed Sentences for Dictation 1 (Coffee Shop)
      INSERT INTO dictation_sentences (dictation_id, position, sentence, hint, translation)
      SELECT v.dictation_id, v.position, v.sentence, v.hint, v.translation
      FROM (VALUES
        (1, 1, 'Good morning, welcome to Central Coffee, what can I get started for you today?', 'Good morning... Central Coffee', 'Chào buổi sáng, chào mừng bạn đến Central Coffee, tôi có thể lấy gì cho bạn hôm nay?'),
        (1, 2, 'Hi, could I please have a medium iced latte with oat milk?', 'medium iced latte... oat milk', 'Chào bạn, cho tôi một ly latte đá cỡ vừa với sữa yến mạch được không?'),
        (1, 3, 'Sure thing, would you like any extra syrup or sugar with that?', 'extra syrup or sugar', 'Chắc chắn rồi, bạn có muốn thêm si-rô hay đường không?'),
        (1, 4, 'No thanks, that will be all for now, how much is it?', 'that will be all for now', 'Không cần đâu, vậy là đủ rồi, hết bao nhiêu tiền vậy?'),
        (1, 5, 'That comes to four dollars and fifty cents, you can tap your card right here.', 'four dollars and fifty cents... tap your card', 'Tổng cộng là 4 đô la 50 xu, bạn có thể chạm thẻ ngay tại đây.'),
        (1, 6, 'Here you go, thank you so much and have a wonderful day.', 'Here you go... wonderful day', 'Của bạn đây, cảm ơn bạn rất nhiều và chúc một ngày tuyệt vời.')
      ) AS v(dictation_id, position, sentence, hint, translation)
      WHERE NOT EXISTS (SELECT 1 FROM dictation_sentences ds WHERE ds.dictation_id = 1);

      -- Seed Sentences for Dictation 2 (Directions)
      INSERT INTO dictation_sentences (dictation_id, position, sentence, hint, translation)
      SELECT v.dictation_id, v.position, v.sentence, v.hint, v.translation
      FROM (VALUES
        (2, 1, 'Excuse me, could you tell me how to get to the central train station?', 'Excuse me... central train station', 'Xin lỗi, bạn có thể chỉ cho tôi cách đi đến ga tàu trung tâm được không?'),
        (2, 2, 'Walk straight down this street for two blocks until you see the traffic light.', 'two blocks... traffic light', 'Đi thẳng theo con phố này qua hai dãy nhà cho đến khi bạn thấy đèn giao thông.'),
        (2, 3, 'Turn left at the intersection and walk past the large bookstore on your right.', 'Turn left... bookstore', 'Rẽ trái tại ngã tư và đi qua hiệu sách lớn ở bên tay phải của bạn.'),
        (2, 4, 'The station entrance is directly opposite the post office, you cannot miss it.', 'directly opposite... post office', 'Lối vào nhà ga nằm ngay đối diện bưu điện, bạn không thể bỏ lỡ đâu.'),
        (2, 5, 'Thank you so much for your help, I really appreciate it.', 'really appreciate it', 'Cảm ơn bạn rất nhiều vì đã giúp đỡ, tôi thực sự cảm kích.')
      ) AS v(dictation_id, position, sentence, hint, translation)
      WHERE NOT EXISTS (SELECT 1 FROM dictation_sentences ds WHERE ds.dictation_id = 2);

      -- Seed Sentences for Dictation 3 (TOEIC)
      INSERT INTO dictation_sentences (dictation_id, position, sentence, hint, translation)
      SELECT v.dictation_id, v.position, v.sentence, v.hint, v.translation
      FROM (VALUES
        (3, 1, 'Has the project manager reviewed our quarterly marketing proposal yet?', 'project manager... marketing proposal', 'Người quản lý dự án đã xem qua đề xuất tiếp thị quý của chúng ta chưa?'),
        (3, 2, 'Yes, she approved the budget during the meeting yesterday afternoon.', 'approved the budget... yesterday afternoon', 'Rồi, cô ấy đã phê duyệt ngân sách trong cuộc họp chiều hôm qua.'),
        (3, 3, 'Where can I find the extra copies of the financial report?', 'extra copies... financial report', 'Tôi có thể tìm các bản sao thêm của báo cáo tài chính ở đâu?'),
        (3, 4, 'They are on the conference table next to the presentation projector.', 'conference table... projector', 'Chúng ở trên bàn hội nghị cạnh máy chiếu thuyết trình.'),
        (3, 5, 'Do you prefer to take the express train or travel by taxi to the airport?', 'express train or taxi', 'Bạn thích đi tàu tốc hành hay đi taxi ra sân bay hơn?'),
        (3, 6, 'The train is much faster because the highway is under heavy construction.', 'under heavy construction', 'Tàu hỏa nhanh hơn nhiều vì đường cao tốc đang thi công nặng.')
      ) AS v(dictation_id, position, sentence, hint, translation)
      WHERE NOT EXISTS (SELECT 1 FROM dictation_sentences ds WHERE ds.dictation_id = 3);

      -- Seed Sentences for Dictation 4 (IELTS)
      INSERT INTO dictation_sentences (dictation_id, position, sentence, hint, translation)
      SELECT v.dictation_id, v.position, v.sentence, v.hint, v.translation
      FROM (VALUES
        (4, 1, 'Good afternoon, I would like to reserve a double room for three nights starting next Monday.', 'reserve a double room... next Monday', 'Xin chào buổi chiều, tôi muốn đặt một phòng đôi trong ba đêm bắt đầu từ thứ Hai tuần sau.'),
        (4, 2, 'Could you please spell your last name and provide your contact phone number?', 'spell your last name... phone number', 'Bạn có thể vui lòng đánh vần họ của mình và cung cấp số điện thoại liên lạc không?'),
        (4, 3, 'My surname is Henderson, that is spelled H-E-N-D-E-R-S-O-N.', 'surname... H-E-N-D-E-R-S-O-N', 'Họ của tôi là Henderson, đánh vần là H-E-N-D-E-R-S-O-N.'),
        (4, 4, 'Does the room rate include complimentary breakfast and airport shuttle service?', 'complimentary breakfast... shuttle service', 'Giá phòng đã bao gồm bữa sáng miễn phí và dịch vụ xe đưa đón sân bay chưa?'),
        (4, 5, 'Yes, breakfast is served daily from seven to ten in the main dining hall.', 'served daily... main dining hall', 'Vâng, bữa sáng được phục vụ hàng ngày từ 7 giờ đến 10 giờ tại sảnh ăn chính.')
      ) AS v(dictation_id, position, sentence, hint, translation)
      WHERE NOT EXISTS (SELECT 1 FROM dictation_sentences ds WHERE ds.dictation_id = 4);
    `);

    // Bảng notifications (chi tiết: be/src/database/migrate/005_notifications.sql)
    await dataSource.query(`
      CREATE TABLE IF NOT EXISTS notifications (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        type VARCHAR(255) NOT NULL,
        title VARCHAR(255),
        body TEXT,
        data JSON,
        notifiable_type VARCHAR(255) NOT NULL DEFAULT 'user',
        notifiable_id BIGINT NOT NULL,
        is_read BOOLEAN NOT NULL DEFAULT FALSE,
        read_at TIMESTAMP,
        action_url TEXT,
        entity_type VARCHAR(255),
        entity_id BIGINT,
        created_at TIMESTAMP NOT NULL DEFAULT NOW(),
        updated_at TIMESTAMP NOT NULL DEFAULT NOW(),
        CONSTRAINT fk_notifications_user
          FOREIGN KEY (notifiable_id) REFERENCES users(id) ON DELETE CASCADE
      );
      CREATE INDEX IF NOT EXISTS idx_notifications_user_created
        ON notifications (notifiable_id, created_at DESC);
      CREATE INDEX IF NOT EXISTS idx_notifications_user_unread
        ON notifications (notifiable_id, is_read);
      CREATE INDEX IF NOT EXISTS idx_notifications_type
        ON notifications (type);
    `);

    // Sửa lại: môi trường dev từng tạo bảng bằng TypeORM synchronize nên
    //created_at / updated_at không có DEFAULT (xem migrate/006_notifications_timestamps.sql).
    await dataSource.query(`
      UPDATE notifications SET created_at = NOW() WHERE created_at IS NULL;
      UPDATE notifications SET updated_at = NOW() WHERE updated_at IS NULL;
      ALTER TABLE notifications ALTER COLUMN created_at SET DEFAULT NOW();
      ALTER TABLE notifications ALTER COLUMN updated_at SET DEFAULT NOW();
      ALTER TABLE notifications ALTER COLUMN created_at SET NOT NULL;
    `);
  } catch (error) {
    logger.error(`Lỗi khi khởi tạo bảng database: ${(error as Error).message}`);
    throw error;
  }
}
