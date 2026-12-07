import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { CreateDictationCommand } from '../command/create-dictation.command';
import { Inject, BadRequestException } from '@nestjs/common';
import { IDictationRepository, DICTATION_REPOSITORY } from '../../domain/repository/dictation.repository';
import { IDictationSentenceRepository, DICTATION_SENTENCE_REPOSITORY } from '../../domain/repository/dictation-sentence.repository';
import { Dictation } from '../../domain/entity/dictation.entity';
import { FILE_STORAGE, FileStorage } from '@/common/storage/domain/interface/file-storage.interface';
import { extname } from 'path';
import { randomUUID } from 'crypto';
import {
  ALLOWED_AUDIO_TYPES,
  DEFAULT_TTS_RATE,
  MAX_AUDIO_SIZE,
  normalizeCategory,
  normalizeTtsRate,
  normalizeTtsVoice,
  parseAudioSource,
  withTtsTimings,
  type DictationAudioSource,
} from '../dictation-audio.util';

@CommandHandler(CreateDictationCommand)
export class CreateDictationHandler implements ICommandHandler<CreateDictationCommand> {
  constructor(
    @Inject(DICTATION_REPOSITORY) private dictRepo: IDictationRepository,
    @Inject(DICTATION_SENTENCE_REPOSITORY) private sentenceRepo: IDictationSentenceRepository,
    @Inject(FILE_STORAGE) private readonly storage: FileStorage,
  ) {}

  async execute(command: CreateDictationCommand) {
    const { dto, createdBy, audio } = command;

    const requestedSource = parseAudioSource(dto?.audioSource);
    let audioSource: DictationAudioSource = requestedSource ?? 'UPLOAD';
    let audioUrl: string | null = null;

    if (audio) {
      if (!ALLOWED_AUDIO_TYPES.includes(audio.mimetype)) {
        throw new BadRequestException('Loại file audio không hợp lệ. Chỉ chấp nhận MP3, WAV, OGG, WebM, M4A.');
      }
      if (audio.size > MAX_AUDIO_SIZE) {
        throw new BadRequestException('Dung lượng file audio vượt quá 50MB.');
      }
      const extension = extname(audio.originalname).toLowerCase() || '.mp3';
      const key = `dictations/audio/${randomUUID()}${extension}`;
      await this.storage.upload({
        key,
        body: audio.buffer,
        contentType: audio.mimetype,
        contentLength: audio.size,
      });
      audioUrl = this.storage.getPublicUrl(key) ?? key;
      audioSource = 'UPLOAD';
    } else if (requestedSource === 'TTS') {
      // Người tạo chủ động chọn giọng đọc máy: bỏ qua audioUrl cũ (nếu có).
      audioSource = 'TTS';
      audioUrl = null;
    } else if (typeof dto?.audioUrl === 'string' && dto.audioUrl.trim()) {
      audioUrl = dto.audioUrl.trim();
      audioSource = 'UPLOAD';
    } else if (requestedSource === 'UPLOAD') {
      throw new BadRequestException('Vui lòng tải lên file audio hoặc chọn nguồn "Giọng đọc máy".');
    } else {
      // Client cũ không gửi audioSource/audio: mặc định dùng TTS thay vì chặn lưu.
      audioSource = 'TTS';
    }

    const ttsRate = audioSource === 'TTS' ? normalizeTtsRate(dto?.ttsRate ?? DEFAULT_TTS_RATE) : null;
    const ttsVoice = audioSource === 'TTS' ? normalizeTtsVoice(dto?.ttsVoice) : null;

    const rawSentences = Array.isArray(dto?.sentences) ? dto.sentences : [];
    if (audioSource === 'TTS' && rawSentences.length === 0) {
      throw new BadRequestException('Bài nghe dùng giọng đọc máy cần ít nhất 1 câu để đọc.');
    }

    this.validateSentences(rawSentences, audioSource === 'UPLOAD');

    const dict = Dictation.create({
      title: dto.title,
      description: dto.description || null,
      audioUrl,
      audioSource,
      ttsVoice,
      ttsRate,
      level: dto.level || 'BEGINNER',
      category: normalizeCategory(dto.category),
      playLimit: dto.playLimit ?? null,
      createdBy,
    });
    const saved = await this.dictRepo.create(dict);

    if (rawSentences.length > 0) {
      const prepared =
        audioSource === 'TTS' ? withTtsTimings(rawSentences, ttsRate ?? DEFAULT_TTS_RATE) : rawSentences;
      const sentences = prepared.map((s: any, i: number) => ({
        sentence: s.sentence,
        startTime: s.startTime,
        endTime: s.endTime,
        position: s.position ?? i + 1,
        hint: s.hint || null,
        dictationId: saved.id,
      }));
      await this.sentenceRepo.saveAll(sentences);
    }

    return saved;
  }

  private validateSentences(sentences: any[], requireTimings: boolean) {
    if (!Array.isArray(sentences)) return;
    for (let i = 0; i < sentences.length; i++) {
      const s = sentences[i];
      if (!s.sentence || !s.sentence.trim()) {
        throw new BadRequestException(`Câu thứ ${i + 1}: nội dung không được để trống.`);
      }
      if (!requireTimings) continue;
      if (typeof s.startTime !== 'number' || typeof s.endTime !== 'number') {
        throw new BadRequestException(`Câu thứ ${i + 1}: startTime và endTime phải là số.`);
      }
      if (s.startTime >= s.endTime) {
        throw new BadRequestException(`Câu thứ ${i + 1}: startTime phải nhỏ hơn endTime.`);
      }
    }
  }
}
