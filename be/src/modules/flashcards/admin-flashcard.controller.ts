import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Post,
  Put,
  Query,
  UseGuards,
  NotFoundException,
  ForbiddenException,
  BadRequestException,
} from '@nestjs/common';
import { DataSource } from 'typeorm';
import { JwtAuthGuard } from '@/common/guards/jwt-auth.guard';
import { RolesGuard } from '@/common/guards/roles.guard';
import { Roles } from '@/common/decorators/roles.decorator';
import { Role } from '@/common/enum/role.enum';

interface CreateSystemSetDto {
  code: string;
  title: string;
  description?: string;
  level?: string;
  category?: string;
}

interface UpdateSystemSetDto {
  title?: string;
  description?: string;
  level?: string;
  category?: string;
  isPublished?: boolean;
}

interface CreateFlashcardItemDto {
  setId: number;
  term: string;
  definition: string;
  pronunciation?: string;
  exampleSentence?: string;
  exampleTranslation?: string;
}

interface BatchImportCardsDto {
  cards: {
    term: string;
    definition: string;
    pronunciation?: string;
    exampleSentence?: string;
    exampleTranslation?: string;
  }[];
}

interface UpdateFlashcardItemDto {
  term?: string;
  definition?: string;
  pronunciation?: string;
  exampleSentence?: string;
  exampleTranslation?: string;
}

@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(Role.ADMIN)
@Controller('admin/flashcards')
export class AdminFlashcardController {
  constructor(private readonly dataSource: DataSource) {}

  @Get('sets')
  async listAllSets(@Query('category') category?: string) {
    const params: any[] = [];
    let query = `
      SELECT s.id, s.code, s.title, s.description, s.level,
             COALESCE(s.category, 'GENERAL') AS category,
             s.is_system AS "isSystem",
             s.is_published AS "isPublished",
             s.created_at AS "createdAt",
             COUNT(c.id)::int AS "cardCount"
      FROM flashcard_sets s
      LEFT JOIN flashcards c ON c.set_id = s.id
      WHERE s.is_system = TRUE
    `;

    if (category && category !== 'ALL') {
      params.push(category);
      query += ` AND s.category = $${params.length}`;
    }

    query += `
      GROUP BY s.id
      ORDER BY s.is_system DESC, s.id ASC
    `;

    return this.dataSource.query(query, params);
  }

  @Post('sets')
  async createSystemSet(@Body() body: CreateSystemSetDto) {
    if (!body.title?.trim() || !body.code?.trim()) {
      throw new BadRequestException('Mã bộ thẻ (code) và tiêu đề (title) không được để trống');
    }

    const [existing] = await this.dataSource.query(
      `SELECT id FROM flashcard_sets WHERE code = $1`,
      [body.code.trim()],
    );
    if (existing) {
      throw new BadRequestException('Mã bộ thẻ này đã tồn tại trong hệ thống');
    }

    const [created] = await this.dataSource.query(
      `INSERT INTO flashcard_sets (code, title, description, level, category, is_system, is_published)
       VALUES ($1, $2, $3, $4, $5, TRUE, TRUE)
       RETURNING id, code, title, description, level, category, is_system AS "isSystem", is_published AS "isPublished"`,
      [
        body.code.trim().toLowerCase(),
        body.title.trim(),
        body.description?.trim() || null,
        body.level?.trim() || 'Tất cả',
        body.category?.trim() || 'GENERAL',
      ],
    );

    return created;
  }

  @Put('sets/:id')
  async updateSystemSet(
    @Param('id') id: string,
    @Body() body: UpdateSystemSetDto,
  ) {
    const setId = Number(id);
    const [existing] = await this.dataSource.query(
      `SELECT id, is_system FROM flashcard_sets WHERE id = $1`,
      [setId],
    );
    if (!existing) throw new NotFoundException('Không tìm thấy bộ thẻ');
    if (!existing.is_system) {
      throw new ForbiddenException(
        'Bộ thẻ cá nhân của học viên không thuộc phạm vi quản trị của admin',
      );
    }

    await this.dataSource.query(
      `UPDATE flashcard_sets
       SET title = COALESCE($1, title),
           description = COALESCE($2, description),
           level = COALESCE($3, level),
           category = COALESCE($4, category),
           is_published = COALESCE($5, is_published),
           updated_at = CURRENT_TIMESTAMP
       WHERE id = $6`,
      [
        body.title?.trim() || null,
        body.description?.trim() || null,
        body.level?.trim() || null,
        body.category?.trim() || null,
        body.isPublished,
        setId,
      ],
    );

    return { ok: true, message: 'Cập nhật bộ thẻ thành công' };
  }

  @Delete('sets/:id')
  async deleteSet(@Param('id') id: string) {
    const setId = Number(id);
    const [existing] = await this.dataSource.query(
      `SELECT id, is_system FROM flashcard_sets WHERE id = $1`,
      [setId],
    );
    if (!existing) throw new NotFoundException('Không tìm thấy bộ thẻ');
    if (!existing.is_system) {
      throw new ForbiddenException(
        'Bộ thẻ cá nhân của học viên không thuộc phạm vi quản trị của admin',
      );
    }

    await this.dataSource.query(`DELETE FROM flashcard_sets WHERE id = $1`, [setId]);
    return { ok: true, deletedId: setId };
  }

  @Get('sets/:id/cards')
  async getSetCards(@Param('id') id: string) {
    const setId = Number(id);
    const [set] = await this.dataSource.query(
      `SELECT id FROM flashcard_sets WHERE id = $1 AND is_system = TRUE`,
      [setId],
    );
    if (!set) {
      throw new NotFoundException('Không tìm thấy bộ thẻ hệ thống');
    }

    const cards = await this.dataSource.query(
      `SELECT c.id, c.set_id AS "setId", c.term, c.definition, c.pronunciation,
              c.example_sentence AS "exampleSentence",
              c.example_translation AS "exampleTranslation",
              c.position
       FROM flashcards c
       WHERE c.set_id = $1
       ORDER BY c.position ASC, c.id ASC`,
      [setId],
    );
    return cards;
  }

  @Post('cards')
  async addCard(@Body() body: CreateFlashcardItemDto) {
    if (!body.setId || !body.term?.trim() || !body.definition?.trim()) {
      throw new BadRequestException('Vui lòng cung cấp setId, từ vựng và định nghĩa');
    }

    const [targetSet] = await this.dataSource.query(
      `SELECT id FROM flashcard_sets WHERE id = $1 AND is_system = TRUE`,
      [body.setId],
    );
    if (!targetSet) {
      throw new ForbiddenException('Chỉ được thêm thẻ vào bộ thẻ hệ thống');
    }

    const [maxPos] = await this.dataSource.query(
      `SELECT COALESCE(MAX(position), 0) AS max_pos FROM flashcards WHERE set_id = $1`,
      [body.setId],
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
        body.setId,
        body.term.trim(),
        body.definition.trim(),
        body.pronunciation?.trim() || null,
        body.exampleSentence?.trim() || null,
        body.exampleTranslation?.trim() || null,
        nextPos,
      ],
    );

    return created;
  }

  @Post('sets/:id/batch-import')
  async batchImportCards(
    @Param('id') id: string,
    @Body() body: BatchImportCardsDto,
  ) {
    const setId = Number(id);
    const [set] = await this.dataSource.query(
      `SELECT id, is_system FROM flashcard_sets WHERE id = $1`,
      [setId],
    );
    if (!set) throw new NotFoundException('Không tìm thấy bộ thẻ');
    if (!set.is_system) {
      throw new ForbiddenException(
        'Bộ thẻ cá nhân của học viên không thuộc phạm vi quản trị của admin',
      );
    }

    const cards = body.cards || [];
    if (!cards.length) throw new BadRequestException('Danh sách thẻ rỗng');

    let importedCount = 0;
    for (let i = 0; i < cards.length; i++) {
      const c = cards[i];
      if (!c.term?.trim() || !c.definition?.trim()) continue;

      await this.dataSource.query(
        `INSERT INTO flashcards
          (set_id, term, definition, pronunciation, example_sentence, example_translation, position)
         VALUES ($1, $2, $3, $4, $5, $6, $7)
         ON CONFLICT (set_id, term) DO UPDATE SET
          definition = EXCLUDED.definition,
          pronunciation = EXCLUDED.pronunciation,
          example_sentence = EXCLUDED.example_sentence,
          example_translation = EXCLUDED.example_translation`,
        [
          setId,
          c.term.trim(),
          c.definition.trim(),
          c.pronunciation?.trim() || null,
          c.exampleSentence?.trim() || null,
          c.exampleTranslation?.trim() || null,
          i + 1,
        ],
      );
      importedCount++;
    }

    return { ok: true, importedCount, totalRequested: cards.length };
  }

  @Put('cards/:id')
  async updateCard(@Param('id') id: string, @Body() body: UpdateFlashcardItemDto) {
    const cardId = Number(id);
    const [existing] = await this.dataSource.query(
      `SELECT c.id, c.set_id, s.is_system
       FROM flashcards c
       JOIN flashcard_sets s ON s.id = c.set_id
       WHERE c.id = $1`,
      [cardId],
    );
    if (!existing) throw new NotFoundException('Không tìm thấy thẻ');
    if (!existing.is_system) {
      throw new ForbiddenException(
        'Thẻ thuộc bộ thẻ cá nhân của học viên, không thuộc phạm vi quản trị của admin',
      );
    }

    const term = body.term?.trim();
    if (term) {
      const [duplicate] = await this.dataSource.query(
        `SELECT id FROM flashcards WHERE set_id = $1 AND term = $2 AND id <> $3`,
        [existing.set_id, term, cardId],
      );
      if (duplicate) {
        throw new BadRequestException('Từ vựng này đã tồn tại trong bộ thẻ');
      }
    }

    const [updated] = await this.dataSource.query(
      `UPDATE flashcards
        SET term = COALESCE($1, term),
            definition = COALESCE($2, definition),
            pronunciation = COALESCE($3, pronunciation),
            example_sentence = COALESCE($4, example_sentence),
            example_translation = COALESCE($5, example_translation),
            updated_at = CURRENT_TIMESTAMP
       WHERE id = $6
       RETURNING id, set_id AS "setId", term, definition, pronunciation,
                 example_sentence AS "exampleSentence", example_translation AS "exampleTranslation", position`,
      [
        term || null,
        body.definition?.trim() || null,
        body.pronunciation?.trim() || null,
        body.exampleSentence?.trim() || null,
        body.exampleTranslation?.trim() || null,
        cardId,
      ],
    );
    return updated;
  }

  @Delete('cards/:id')
  async deleteCard(@Param('id') id: string) {
    const cardId = Number(id);
    const [card] = await this.dataSource.query(
      `SELECT c.id FROM flashcards c
       JOIN flashcard_sets s ON s.id = c.set_id
       WHERE c.id = $1 AND s.is_system = TRUE`,
      [cardId],
    );
    if (!card) {
      throw new NotFoundException('Không tìm thấy thẻ hệ thống');
    }
    await this.dataSource.query(`DELETE FROM flashcards WHERE id = $1`, [cardId]);
    return { ok: true, deletedId: cardId };
  }
}
