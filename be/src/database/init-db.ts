import { DataSource } from 'typeorm';
import { Logger } from '@nestjs/common';

export async function initDatabaseTables(dataSource: DataSource) {
  const logger = new Logger('InitDatabase');
  try {
    // 1. Tạo bảng instructor_invites nếu chưa có
    await dataSource.query(`
      CREATE TABLE IF NOT EXISTS instructor_invites (
        id BIGSERIAL PRIMARY KEY,
        email VARCHAR(255) NOT NULL,
        token VARCHAR(255) NOT NULL UNIQUE,
        expires_at TIMESTAMP NOT NULL,
        is_used BOOLEAN DEFAULT FALSE,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      );
      CREATE INDEX IF NOT EXISTS idx_instructor_invites_email ON instructor_invites(email);
    `);

    // 2. Tạo bảng instructor_profiles nếu chưa có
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
    `);

    // 3. Tạo bảng instructor_kyc nếu chưa có
    await dataSource.query(`
      CREATE TABLE IF NOT EXISTS instructor_kyc (
        id BIGSERIAL PRIMARY KEY,
        user_id BIGINT NOT NULL,
        kyc_status SMALLINT NOT NULL DEFAULT 1,
        identity_number VARCHAR(50) NOT NULL,
        identity_front VARCHAR(500) NOT NULL,
        identity_back VARCHAR(500) NOT NULL,
        selfie_with_id VARCHAR(500) NOT NULL,
        ocr_verified BOOLEAN DEFAULT FALSE,
        face_verified BOOLEAN DEFAULT FALSE,
        ocr_data JSON,
        face_data JSON,
        reject_reason TEXT,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      );
      CREATE INDEX IF NOT EXISTS idx_instructor_kyc_user_id ON instructor_kyc(user_id);
      CREATE TABLE IF NOT EXISTS instructor_kyc_history (
        id BIGSERIAL PRIMARY KEY,
        user_id BIGINT NOT NULL,
        kyc_snapshot JSONB NOT NULL,
        certificates_snapshot JSONB NOT NULL,
        archived_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
      );
      CREATE INDEX IF NOT EXISTS idx_instructor_kyc_history_user_id ON instructor_kyc_history(user_id);
    `);

    // 4. Tạo bảng instructor_certificates nếu chưa có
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
      logger.log('Migration exam_questions: type column added, question_type_id removed.');
    } catch (e) {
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
      logger.log('Migration sections: question_count added, question_type removed.');
    } catch (e) {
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
    } catch (e) {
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
    } catch (e) {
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

      logger.log('Migration exam_questions: section_id required, group_id nullable.');
    } catch (e) {
      logger.log('Migration exam_questions: already applied or skipped.');
    }

    // Migration: drop the legacy exam_materials table (replaced by exam_group_materials)
    try {
      await dataSource.query(`DROP TABLE IF EXISTS exam_materials CASCADE`);
      logger.log('Migration drop exam_materials: dropped.');
    } catch (e) {
      logger.log('Migration drop exam_materials: already dropped or skipped.');
    }

    // Migration: exam_options — drop legacy option_key (không có trong entity; app định danh option bằng id/position)
    try {
      await dataSource.query(`ALTER TABLE exam_options DROP COLUMN IF EXISTS option_key`);
      logger.log('Migration exam_options: legacy option_key dropped.');
    } catch (e) {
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


    // 8. lesson_materials - tài liệu đính kèm từng bài học (file lưu trên R2)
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

    // 9. lessons.thumbnail - ảnh xem trước khi phát video (file lưu trên R2)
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
  } catch (error) {
    logger.error(`Lỗi khi khởi tạo bảng database: ${(error as Error).message}`);
  }
}

