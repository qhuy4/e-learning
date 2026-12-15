import {
  Body,
  Controller,
  Get,
  Param,
  Put,
  Query,
  UseGuards,
  NotFoundException,
  BadRequestException,
  UnauthorizedException,
} from '@nestjs/common';
import { DataSource } from 'typeorm';
import { CurrentUser } from '@/common/decorators/current-user.decorator';
import { JwtOptionalAuthGuard } from '@/common/guards/jwt-optional.guard';

@UseGuards(JwtOptionalAuthGuard)
@Controller('student/dictations')
export class StudentDictationController {
  constructor(private readonly dataSource: DataSource) {}

  @Get()
  async listDictations(
    @CurrentUser('id') userId?: number,
    @Query('category') category?: string,
    @Query('level') level?: string,
  ) {
    const params: any[] = [userId ?? null];
    let query = `
      SELECT d.id, d.title, d.description, d.level,
             COALESCE(d.category, 'SHORT_CONVERSATIONS') AS category,
             COALESCE(d.audio_source, CASE WHEN COALESCE(d.audio_url, '') = '' THEN 'TTS' ELSE 'UPLOAD' END) AS "audioSource",
             d.audio_url AS "audioUrl",
             d.tts_voice AS "ttsVoice",
             d.tts_rate AS "ttsRate",
             d.play_limit AS "playLimit",
              COUNT(DISTINCT s.id)::int AS "sentenceCount",
              MAX(p.last_position)::int AS "userLastPosition"
      FROM dictations d
      LEFT JOIN dictation_sentences s ON s.dictation_id = d.id
      LEFT JOIN dictation_progress p ON p.dictation_id = d.id AND p.user_id = $1
      -- Kho luyện nghe dùng chung: chỉ hiển thị bài do quản trị tạo
      -- (hoặc bài seed không có created_by). Bài giảng viên tự tạo không lên đây.
      WHERE (d.created_by IS NULL
             OR EXISTS (SELECT 1 FROM users u WHERE u.id = d.created_by AND u.role = 1))
    `;

    if (category && category !== 'ALL') {
      params.push(category);
      query += ` AND d.category = $${params.length}`;
    }

    if (level && level !== 'ALL') {
      params.push(level);
      query += ` AND d.level = $${params.length}`;
    }

    query += `
      GROUP BY d.id
      ORDER BY d.id ASC
    `;

    const dictations = await this.dataSource.query(query, params);
    return dictations;
  }

  @Get(':id')
  async getDictationDetail(
    @Param('id') id: string,
    @CurrentUser('id') userId?: number,
  ) {
    const dictId = Number(id);
    if (!dictId) throw new BadRequestException('ID bài nghe không hợp lệ');

    const [dictation] = await this.dataSource.query(
      `SELECT d.id, d.title, d.description, d.level,
              COALESCE(d.category, 'SHORT_CONVERSATIONS') AS category,
              COALESCE(d.audio_source, CASE WHEN COALESCE(d.audio_url, '') = '' THEN 'TTS' ELSE 'UPLOAD' END) AS "audioSource",
              d.audio_url AS "audioUrl",
              d.tts_voice AS "ttsVoice",
              d.tts_rate AS "ttsRate",
              d.play_limit AS "playLimit"
       FROM dictations d
       WHERE d.id = $1
         AND (d.created_by IS NULL
              OR EXISTS (SELECT 1 FROM users u WHERE u.id = d.created_by AND u.role = 1))`,
      [dictId],
    );

    if (!dictation) {
      throw new NotFoundException('Không tìm thấy bài nghe chính tả này');
    }

    const sentences = await this.dataSource.query(
      `SELECT s.id, s.dictation_id AS "dictationId", s.sentence, s.position,
              s.start_time AS "startTime", s.end_time AS "endTime",
              s.hint, s.translation
       FROM dictation_sentences s
       WHERE s.dictation_id = $1
       ORDER BY s.position ASC, s.id ASC`,
      [dictId],
    );

    let userLastPosition: number | null = null;
    if (userId) {
      const [progress] = await this.dataSource.query(
        `SELECT last_position FROM dictation_progress
         WHERE dictation_id = $1 AND user_id = $2`,
        [dictId, userId],
      );
      userLastPosition = progress ? Number(progress.last_position) : null;
    }

    return {
      ...dictation,
      sentenceCount: sentences.length,
      userLastPosition,
      sentences,
    };
  }

  /** Lưu tiến trình luyện nghe (resume) — số câu đã hoàn thành gần nhất. */
  @Put(':id/progress')
  async saveProgress(
    @Param('id') id: string,
    @CurrentUser('id') userId: number | undefined,
    @Body() body: { lastPosition: number; reset?: boolean },
  ) {
    if (!userId) throw new UnauthorizedException('Đăng nhập để lưu tiến trình luyện nghe');

    const dictId = Number(id);
    if (!dictId) throw new BadRequestException('ID bài nghe không hợp lệ');

    const [{ count }] = await this.dataSource.query(
      `SELECT COUNT(*)::int AS count FROM dictation_sentences WHERE dictation_id = $1`,
      [dictId],
    );
    if (!count) throw new NotFoundException('Bài nghe này chưa có câu nào');

    const raw = Number(body?.lastPosition);
    const lastPosition = Math.min(Math.max(Number.isFinite(raw) ? Math.floor(raw) : 0, 0), count);
    const reset = body?.reset === true;

    await this.dataSource.query(
      `INSERT INTO dictation_progress (dictation_id, user_id, last_position, updated_at)
       VALUES ($1, $2, $3, CURRENT_TIMESTAMP)
       ON CONFLICT (dictation_id, user_id) DO UPDATE SET
         last_position = ${reset ? 'EXCLUDED.last_position' : 'GREATEST(dictation_progress.last_position, EXCLUDED.last_position)'},
         updated_at = CURRENT_TIMESTAMP`,
      [dictId, userId, lastPosition],
    );

    return { saved: true, lastPosition };
  }

}
