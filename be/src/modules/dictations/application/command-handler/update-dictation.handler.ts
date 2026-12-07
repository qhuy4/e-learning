import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { UpdateDictationCommand } from '../command/update-dictation.command';
import { Inject, NotFoundException, UnauthorizedException, BadRequestException } from '@nestjs/common';
import { IDictationRepository, DICTATION_REPOSITORY } from '../../domain/repository/dictation.repository';
import { IDictationSentenceRepository, DICTATION_SENTENCE_REPOSITORY } from '../../domain/repository/dictation-sentence.repository';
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

@CommandHandler(UpdateDictationCommand)
export class UpdateDictationHandler implements ICommandHandler<UpdateDictationCommand> {
  constructor(
    @Inject(DICTATION_REPOSITORY) private dictRepo: IDictationRepository,
    @Inject(DICTATION_SENTENCE_REPOSITORY) private sentenceRepo: IDictationSentenceRepository,
    @Inject(FILE_STORAGE) private readonly storage: FileStorage,
  ) {}

  async execute(command: UpdateDictationCommand) {
    const { id, userId, dto, audio } = command;

    const dict = await this.dictRepo.findById(Number(id));
    if (!dict) throw new NotFoundException();
    if (!command.isAdmin && dict.createdBy !== userId) throw new UnauthorizedException();

    const dictAny = dict as any;
    const currentSource: DictationAudioSource =
      dictAny.audioSource === 'TTS' || !dictAny.audioUrl ? 'TTS' : 'UPLOAD';
    const requestedSource = parseAudioSource(dto?.audioSource);
    const audioUrlProvided = !!dto && Object.prototype.hasOwnProperty.call(dto, 'audioUrl');
    const existingAudioUrl: string | null = dictAny.audioUrl || null;

    let audioSource: DictationAudioSource = requestedSource ?? currentSource;
    let audioUrl: string | null = existingAudioUrl;
    let oldAudioKey: string | null = null;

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

      if (existingAudioUrl) {
        oldAudioKey = this.extractStorageKey(existingAudioUrl);
      }
    } else if (audioSource === 'TTS') {
      // Chuyển sang giọng đọc máy: gỡ audio cũ để học viên dùng TTS.
      if (existingAudioUrl) {
        oldAudioKey = this.extractStorageKey(existingAudioUrl);
      }
      audioUrl = null;
    } else if (audioUrlProvided) {
      // Client gửi audioUrl: null/"" nghĩa là người dùng đã xóa tệp trong form.
      audioUrl = typeof dto.audioUrl === 'string' && dto.audioUrl.trim() ? dto.audioUrl.trim() : null;
      if (audioUrl && existingAudioUrl && audioUrl !== existingAudioUrl) {
        oldAudioKey = this.extractStorageKey(existingAudioUrl);
      }
    }

    if (audioSource === 'UPLOAD' && !audioUrl) {
      throw new BadRequestException('Vui lòng tải lên file audio hoặc chọn nguồn "Giọng đọc máy".');
    }

    const ttsRate =
      audioSource === 'TTS'
        ? normalizeTtsRate(dto?.ttsRate ?? dictAny.ttsRate ?? DEFAULT_TTS_RATE)
        : null;
    const ttsVoice =
      audioSource === 'TTS'
        ? normalizeTtsVoice(dto?.ttsVoice ?? dictAny.ttsVoice)
        : null;

    const rawSentences = Array.isArray(dto?.sentences) ? dto.sentences : null;
    if (audioSource === 'TTS' && rawSentences && rawSentences.length === 0) {
      throw new BadRequestException('Bài nghe dùng giọng đọc máy cần ít nhất 1 câu để đọc.');
    }

    this.validateSentences(rawSentences, audioSource === 'UPLOAD');

    const updateData: any = {
      title: dto.title ?? dict.title,
      description: dto.description ?? dict.description,
      audioUrl,
      audioSource,
      ttsVoice,
      ttsRate,
      level: dto.level ?? dict.level,
      category: dto.category !== undefined ? normalizeCategory(dto.category) : dict.category,
      playLimit: dto.playLimit !== undefined ? dto.playLimit : dict.playLimit,
    };

    await this.dictRepo.update(Number(id), updateData);

    if (oldAudioKey) {
      this.storage.delete(oldAudioKey).catch(() => {});
    }

    if (rawSentences) {
      await this.sentenceRepo.deleteAllByDictationId(Number(id));
      const prepared =
        audioSource === 'TTS' ? withTtsTimings(rawSentences, ttsRate ?? DEFAULT_TTS_RATE) : rawSentences;
      const sentences = prepared.map((s: any, i: number) => ({
        sentence: s.sentence,
        startTime: s.startTime,
        endTime: s.endTime,
        position: s.position ?? i + 1,
        hint: s.hint || null,
        dictationId: id,
      }));
      await this.sentenceRepo.saveAll(sentences);
    }

    return { success: true };
  }

  private validateSentences(sentences: any[] | null, requireTimings: boolean) {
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

  private extractStorageKey(audioUrl: string): string | null {
    const match = audioUrl.match(/\/storage\/(.+)$/);
    return match ? match[1] : null;
  }
}
