import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Post,
  Query,
  UseGuards,
  UnauthorizedException,
  NotFoundException,
  ForbiddenException,
  BadRequestException,
} from '@nestjs/common';
import { DataSource } from 'typeorm';
import { CurrentUser } from '@/common/decorators/current-user.decorator';
import { JwtOptionalAuthGuard } from '@/common/guards/jwt-optional.guard';

type Rating = 'AGAIN' | 'HARD' | 'GOOD' | 'EASY';

interface CreateSetDto {
  title: string;
  description?: string;
  level?: string;
  category?: string;
}

interface CreateCardDto {
  setId?: number;
  term: string;
  definition: string;
  pronunciation?: string;
  exampleSentence?: string;
  exampleTranslation?: string;
}

@UseGuards(JwtOptionalAuthGuard)
@Controller('student/flashcards')
export class StudentFlashcardController {
  constructor(private readonly dataSource: DataSource) {}

  @Get('sets')
  async listSets(
    @CurrentUser('id') userId?: number,
    @Query('category') category?: string,
  ) {
    const params: any[] = [userId ?? null];
    let query = `
      SELECT s.id, s.code, s.title, s.description, s.level,
             COALESCE(s.category, 'GENERAL') AS category,
             COALESCE(s.is_system, TRUE) AS "isSystem",
             s.user_id AS "userId",
             COUNT(c.id)::int AS "cardCount",
             COUNT(r.id) FILTER (WHERE r.user_id = $1)::int AS "learnedCount"
      FROM flashcard_sets s
      LEFT JOIN flashcards c ON c.set_id = s.id
      LEFT JOIN student_flashcard_reviews r ON r.flashcard_id = c.id AND r.user_id = $1
      WHERE (s.is_published = TRUE AND s.is_system = TRUE)
         OR (s.user_id IS NOT NULL AND s.user_id = $1)
    `;

    if (category && category !== 'ALL') {
      params.push(category);
      query += ` AND s.category = $${params.length}`;
    }

    query += `
      GROUP BY s.id
      ORDER BY s.is_system DESC, s.id ASC
    `;

    const sets = await this.dataSource.query(query, params);
    return sets;
  }

  @Get('sets/:id')
  async getSetDetail(
    @Param('id') setId: string,
    @CurrentUser('id') userId?: number,
  ) {
    const setNum = Number(setId);
    if (!setNum) throw new BadRequestException('ID bộ thẻ không hợp lệ');

    const [set] = await this.dataSource.query(
      `SELECT s.id, s.code, s.title, s.description, s.level,
              COALESCE(s.category, 'GENERAL') AS category,
              COALESCE(s.is_system, TRUE) AS "isSystem",
              s.user_id AS "userId"
       FROM flashcard_sets s
       WHERE s.id = $1
              AND ((s.is_system = TRUE AND s.is_published = TRUE)
                   OR (s.user_id IS NOT NULL AND s.user_id = $2))`,
      [setNum, userId ?? null],
    );

    if (!set) {
      throw new NotFoundException('Không tìm thấy bộ thẻ này');
    }

    const cards = await this.dataSource.query(
      `SELECT c.id, c.term, c.definition, c.pronunciation,
              c.example_sentence AS "exampleSentence",
              c.example_translation AS "exampleTranslation",
              c.position,
              (r.id IS NOT NULL) AS "isLearned",
              r.last_rating AS "lastRating",
              r.repetitions,
              r.interval_days AS "intervalDays",
              r.due_at AS "dueAt"
       FROM flashcards c
       LEFT JOIN student_flashcard_reviews r ON r.flashcard_id = c.id AND r.user_id = $2
       WHERE c.set_id = $1
       ORDER BY c.position ASC, c.id ASC`,
      [setNum, userId ?? null],
    );

    return {
      set: {
        ...set,
        cardCount: cards.length,
        learnedCount: cards.filter((c: any) => c.isLearned).length,
      },
      cards,
    };
  }

  @Get('sets/:id/practice')
  async getSetCardsForPractice(
    @Param('id') setId: string,
    @CurrentUser('id') userId?: number,
    @Query('limit') limit?: string,
    @Query('shuffle') shuffle?: string,
  ) {
    const setNum = Number(setId);
    if (!setNum) throw new BadRequestException('ID bộ thẻ không hợp lệ');

    const [set] = await this.dataSource.query(
      `SELECT s.id, s.title FROM flashcard_sets s
       WHERE s.id = $1
              AND ((s.is_system = TRUE AND s.is_published = TRUE)
                   OR (s.user_id IS NOT NULL AND s.user_id = $2))`,
      [setNum, userId ?? null],
    );

    if (!set) {
      throw new NotFoundException('Không tìm thấy bộ thẻ này');
    }

    const orderClause = shuffle === 'true' ? 'RANDOM()' : 'c.position ASC, c.id ASC';
    const max = Math.min(Number(limit) || 100, 200);

    const cards = await this.dataSource.query(
      `SELECT c.id, c.term, c.definition, c.pronunciation,
              c.example_sentence AS "exampleSentence",
              c.example_translation AS "exampleTranslation",
              $2 AS "setTitle",
              COALESCE(r.interval_days, 0) AS "intervalDays",
              (r.id IS NOT NULL) AS "isReview"
       FROM flashcards c
       LEFT JOIN student_flashcard_reviews r ON r.flashcard_id = c.id AND r.user_id = $3
       WHERE c.set_id = $1
       ORDER BY ${orderClause}
       LIMIT $4`,
      [setNum, set.title, userId ?? null, max],
    );

    return { set, cards };
  }

  @Post('sets')
  async createSet(
    @CurrentUser('id') userId: number | undefined,
    @Body() body: CreateSetDto,
  ) {
    if (!userId) {
      throw new UnauthorizedException('Vui lòng đăng nhập để tạo bộ thẻ cá nhân');
    }
    if (!body.title?.trim()) {
      throw new BadRequestException('Tiêu đề bộ thẻ không được để trống');
    }

    const code = `user-${userId}-${Date.now()}`;
    const [created] = await this.dataSource.query(
      `INSERT INTO flashcard_sets (code, title, description, level, category, is_system, user_id, is_published)
       VALUES ($1, $2, $3, $4, $5, FALSE, $6, TRUE)
       RETURNING id, code, title, description, level, category, is_system AS "isSystem", user_id AS "userId"`,
      [
        code,
        body.title.trim(),
        body.description?.trim() || null,
        body.level?.trim() || 'Tự do',
        body.category?.trim() || 'PERSONAL',
        userId,
      ],
    );

    return created;
  }

  @Delete('sets/:id')
  async deleteSet(
    @Param('id') setId: string,
    @CurrentUser('id') userId: number | undefined,
  ) {
    if (!userId) {
      throw new UnauthorizedException('Vui lòng đăng nhập');
    }
    const setNum = Number(setId);
    const [existing] = await this.dataSource.query(
      `SELECT id, user_id, is_system FROM flashcard_sets WHERE id = $1`,
      [setNum],
    );

    if (!existing) {
      throw new NotFoundException('Không tìm thấy bộ thẻ');
    }
    if (existing.is_system || Number(existing.user_id) !== Number(userId)) {
      throw new ForbiddenException('Bạn chỉ có quyền xóa bộ thẻ cá nhân của mình');
    }

    await this.dataSource.query(`DELETE FROM flashcard_sets WHERE id = $1`, [setNum]);
    return { ok: true, deletedId: setNum };
  }

  @Post()
  async createCard(
    @CurrentUser('id') userId: number | undefined,
    @Body() body: CreateCardDto,
  ) {
    if (!userId) {
      throw new UnauthorizedException('Vui lòng đăng nhập để thêm từ vựng vào Flashcard');
    }
    if (!body.term?.trim() || !body.definition?.trim()) {
      throw new BadRequestException('Từ vựng và định nghĩa không được để trống');
    }

    let targetSetId = Number(body.setId);

    // If no setId specified or 0, find or auto-create user's default notebook set: "Sổ từ vựng cá nhân"
    if (!targetSetId) {
      const [defaultSet] = await this.dataSource.query(
        `SELECT id FROM flashcard_sets WHERE user_id = $1 AND is_system = FALSE ORDER BY id ASC LIMIT 1`,
        [userId],
      );
      if (defaultSet) {
        targetSetId = Number(defaultSet.id);
      } else {
        const code = `user-${userId}-default`;
        const [newSet] = await this.dataSource.query(
          `INSERT INTO flashcard_sets (code, title, description, level, category, is_system, user_id, is_published)
           VALUES ($1, 'Sổ từ vựng của tôi', 'Nơi lưu các từ mới khi học, làm bài thi hoặc nghe chép chính tả.', 'Cá nhân', 'PERSONAL', FALSE, $2, TRUE)
           RETURNING id`,
          [code, userId],
        );
        targetSetId = Number(newSet.id);
      }
    } else {
      // If setId is provided, ensure user owns the set or if it's a system deck, route to user's notebook
      const [targetSet] = await this.dataSource.query(
        `SELECT id, user_id, is_system FROM flashcard_sets WHERE id = $1`,
        [targetSetId],
      );
      if (!targetSet) {
        throw new NotFoundException('Không tìm thấy bộ thẻ mục tiêu');
      }
      if (targetSet.is_system && Number(targetSet.user_id) !== Number(userId)) {
        // Instead of erroring when user clicks "Save" while studying a system deck, save to their personal notebook!
        const [defaultSet] = await this.dataSource.query(
          `SELECT id FROM flashcard_sets WHERE user_id = $1 AND is_system = FALSE ORDER BY id ASC LIMIT 1`,
          [userId],
        );
        if (defaultSet) {
          targetSetId = Number(defaultSet.id);
        } else {
          const code = `user-${userId}-default`;
          const [newSet] = await this.dataSource.query(
            `INSERT INTO flashcard_sets (code, title, description, level, category, is_system, user_id, is_published)
             VALUES ($1, 'Sổ từ vựng của tôi', 'Nơi lưu các từ mới khi học, làm bài thi hoặc nghe chép chính tả.', 'Cá nhân', 'PERSONAL', FALSE, $2, TRUE)
             RETURNING id`,
            [code, userId],
          );
          targetSetId = Number(newSet.id);
        }
      }
    }

    const [maxPos] = await this.dataSource.query(
      `SELECT COALESCE(MAX(position), 0) AS max_pos FROM flashcards WHERE set_id = $1`,
      [targetSetId],
    );
    const nextPos = Number(maxPos?.max_pos ?? 0) + 1;

    const [created] = await this.dataSource.query(
      `INSERT INTO flashcards
        (set_id, term, definition, pronunciation, example_sentence, example_translation, position)
       VALUES ($1, $2, $3, $4, $5, $6, $7)
       ON CONFLICT (set_id, term) DO UPDATE SET
        definition = EXCLUDED.definition,
        pronunciation = EXCLUDED.pronunciation,
        example_sentence = EXCLUDED.example_sentence,
        example_translation = EXCLUDED.example_translation
       RETURNING id, set_id AS "setId", term, definition, pronunciation,
                 example_sentence AS "exampleSentence", example_translation AS "exampleTranslation", position`,
      [
        targetSetId,
        body.term.trim(),
        body.definition.trim(),
        body.pronunciation?.trim() || null,
        body.exampleSentence?.trim() || null,
        body.exampleTranslation?.trim() || null,
        nextPos,
      ],
    );

    return { ok: true, card: created, targetSetId };
  }

  @Delete(':id')
  async deleteCard(
    @Param('id') cardId: string,
    @CurrentUser('id') userId: number | undefined,
  ) {
    if (!userId) {
      throw new UnauthorizedException('Vui lòng đăng nhập');
    }
    const cardNum = Number(cardId);
    const [card] = await this.dataSource.query(
      `SELECT c.id, s.user_id, s.is_system
       FROM flashcards c
       JOIN flashcard_sets s ON s.id = c.set_id
       WHERE c.id = $1`,
      [cardNum],
    );

    if (!card) {
      throw new NotFoundException('Không tìm thấy từ vựng');
    }
    if (card.is_system || Number(card.user_id) !== Number(userId)) {
      throw new ForbiddenException('Bạn chỉ có quyền xóa từ trong bộ thẻ cá nhân của mình');
    }

    await this.dataSource.query(`DELETE FROM flashcards WHERE id = $1`, [cardNum]);
    return { ok: true, deletedId: cardNum };
  }

  @Get('today')
  async today(
    @CurrentUser('id') userId?: number,
    @Query('mode') mode?: string,
  ) {
    if (!userId) {
      const cards = await this.dataSource.query(
        `SELECT c.id, c.term, c.definition, c.pronunciation,
                c.example_sentence AS "exampleSentence",
                c.example_translation AS "exampleTranslation",
                s.title AS "setTitle", 0::numeric AS "intervalDays", FALSE AS "isReview"
         FROM flashcards c
         JOIN flashcard_sets s ON s.id = c.set_id
         WHERE s.is_published = TRUE AND s.is_system = TRUE
         ORDER BY s.id, c.position
         LIMIT 12`,
      );
      return {
        cards,
        summary: { dueCount: 0, learnedCount: 0, activeDays: 0, totalCards: cards.length },
        requiresLogin: true,
      };
    }

    // Normal SRS queue: due cards + new unlearned cards
    const due = await this.dataSource.query(
      `SELECT c.id, c.term, c.definition, c.pronunciation,
              c.example_sentence AS "exampleSentence",
              c.example_translation AS "exampleTranslation",
              s.title AS "setTitle", r.interval_days AS "intervalDays", TRUE AS "isReview"
       FROM student_flashcard_reviews r
       JOIN flashcards c ON c.id = r.flashcard_id
       JOIN flashcard_sets s ON s.id = c.set_id
       WHERE r.user_id = $1 AND r.due_at <= CURRENT_TIMESTAMP
       ORDER BY r.due_at ASC
       LIMIT 30`,
      [userId],
    );

    // If user specifically requested 'cram' mode OR there are no due cards and user wants to practice learned cards
    if (mode === 'cram') {
      const cramCards = await this.dataSource.query(
        `SELECT c.id, c.term, c.definition, c.pronunciation,
                c.example_sentence AS "exampleSentence",
                c.example_translation AS "exampleTranslation",
                s.title AS "setTitle", r.interval_days AS "intervalDays", TRUE AS "isReview"
         FROM student_flashcard_reviews r
         JOIN flashcards c ON c.id = r.flashcard_id
         JOIN flashcard_sets s ON s.id = c.set_id
         WHERE r.user_id = $1
         ORDER BY r.due_at ASC
         LIMIT 30`,
        [userId],
      );
      const [summary] = await this.dataSource.query(
        `SELECT
           (SELECT COUNT(*)::int FROM student_flashcard_reviews WHERE user_id = $1 AND due_at <= CURRENT_TIMESTAMP) AS "dueCount",
           (SELECT COUNT(*)::int FROM student_flashcard_reviews WHERE user_id = $1) AS "learnedCount",
           (SELECT COUNT(DISTINCT last_reviewed_at::date)::int FROM student_flashcard_reviews
             WHERE user_id = $1 AND last_reviewed_at >= CURRENT_DATE - INTERVAL '6 days') AS "activeDays"`,
        [userId],
      );
      return { cards: cramCards, summary: { ...summary, isCram: true } };
    }

    const newCards = due.length >= 30 ? [] : await this.dataSource.query(
      `SELECT c.id, c.term, c.definition, c.pronunciation,
              c.example_sentence AS "exampleSentence",
              c.example_translation AS "exampleTranslation",
              s.title AS "setTitle", 0::numeric AS "intervalDays", FALSE AS "isReview"
       FROM flashcards c
       JOIN flashcard_sets s ON s.id = c.set_id
       LEFT JOIN student_flashcard_reviews r ON r.flashcard_id = c.id AND r.user_id = $1
       WHERE (s.is_published = TRUE AND (s.is_system = TRUE OR s.user_id = $1))
         AND r.id IS NULL
       ORDER BY s.is_system DESC, s.id, c.position
       LIMIT $2`,
      [userId, Math.min(15, 30 - due.length)],
    );

    const [summary] = await this.dataSource.query(
      `SELECT
         (SELECT COUNT(*)::int FROM student_flashcard_reviews WHERE user_id = $1 AND due_at <= CURRENT_TIMESTAMP) AS "dueCount",
         (SELECT COUNT(*)::int FROM student_flashcard_reviews WHERE user_id = $1) AS "learnedCount",
         (SELECT COUNT(DISTINCT last_reviewed_at::date)::int FROM student_flashcard_reviews
           WHERE user_id = $1 AND last_reviewed_at >= CURRENT_DATE - INTERVAL '6 days') AS "activeDays",
         (SELECT COUNT(*)::int FROM flashcard_sets WHERE user_id = $1 AND is_system = FALSE) AS "personalSetsCount"`,
      [userId],
    );

    return { cards: [...due, ...newCards], summary };
  }

  @Post('reviews')
  async review(
    @CurrentUser('id') userId: number | undefined,
    @Body() body: { flashcardId?: number; rating?: Rating },
  ) {
    if (!userId) return { ok: false, requiresLogin: true };
    if (!body.flashcardId || !['AGAIN', 'HARD', 'GOOD', 'EASY'].includes(body.rating ?? '')) {
      return { ok: false };
    }
    const [existing] = await this.dataSource.query(
      `SELECT interval_days, repetitions FROM student_flashcard_reviews
       WHERE user_id = $1 AND flashcard_id = $2`,
      [userId, body.flashcardId],
    );
    const previous = Number(existing?.interval_days ?? 0);
    const repetitions = Number(existing?.repetitions ?? 0);
    const intervalDays = this.nextInterval(body.rating as Rating, previous);
    const minutes = body.rating === 'AGAIN' ? 10 : Math.round(intervalDays * 24 * 60);
    await this.dataSource.query(
      `INSERT INTO student_flashcard_reviews
        (user_id, flashcard_id, interval_days, repetitions, last_rating, due_at, last_reviewed_at)
       VALUES ($1, $2, $3, $4, $5, CURRENT_TIMESTAMP + ($6 * INTERVAL '1 minute'), CURRENT_TIMESTAMP)
       ON CONFLICT (user_id, flashcard_id) DO UPDATE SET
         interval_days = EXCLUDED.interval_days,
         repetitions = EXCLUDED.repetitions,
         last_rating = EXCLUDED.last_rating,
         due_at = EXCLUDED.due_at,
         last_reviewed_at = EXCLUDED.last_reviewed_at,
         updated_at = CURRENT_TIMESTAMP`,
      [userId, body.flashcardId, intervalDays, repetitions + 1, body.rating, minutes],
    );
    return { ok: true, intervalDays };
  }

  private nextInterval(rating: Rating, previous: number): number {
    if (rating === 'AGAIN') return 0;
    if (rating === 'HARD') return Math.max(1, Math.ceil(Math.max(previous, 1) * 1.5));
    if (rating === 'GOOD') return Math.max(1, Math.ceil(Math.max(previous, 1) * 2.5));
    return Math.max(4, Math.ceil(Math.max(previous, 1) * 4));
  }
}
