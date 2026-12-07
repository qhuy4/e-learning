import { Column, Entity, PrimaryGeneratedColumn, CreateDateColumn, UpdateDateColumn } from 'typeorm';

export enum DictationLevel {
  BEGINNER = 'BEGINNER',
  ELEMENTARY = 'ELEMENTARY',
  INTERMEDIATE = 'INTERMEDIATE',
  UPPER_INTERMEDIATE = 'UPPER_INTERMEDIATE',
  ADVANCED = 'ADVANCED'
}

@Entity({ name: 'dictations', schema: 'public' })
export class DictationOrmEntity {
  @PrimaryGeneratedColumn({ type: 'bigint' })
  id: string;

  @Column({ type: 'varchar', length: 255 })
  title: string;

  @Column({ type: 'text', nullable: true })
  description: string | null;

  @Column({ name: 'audio_url', type: 'text', nullable: true })
  audioUrl: string | null;

  /** UPLOAD: dùng tệp audio tải lên · TTS: đọc transcript bằng giọng máy. */
  @Column({ name: 'audio_source', type: 'varchar', length: 20, default: 'UPLOAD' })
  audioSource: string;

  @Column({ name: 'tts_voice', type: 'varchar', length: 255, nullable: true })
  ttsVoice: string | null;

  @Column({ name: 'tts_rate', type: 'real', nullable: true })
  ttsRate: number | null;

  @Column({ type: 'enum', enum: DictationLevel, default: DictationLevel.BEGINNER })
  level: DictationLevel;

  /** Chủ đề của kho luyện nghe dùng chung: SHORT_CONVERSATIONS | TOEIC | IELTS. */
  @Column({ type: 'varchar', length: 50, default: 'SHORT_CONVERSATIONS' })
  category: string;

  @Column({ name: 'play_limit', type: 'integer', nullable: true })
  playLimit: number | null;

  @Column({ name: 'created_by', type: 'bigint', nullable: true })
  createdBy: string | null;

  @CreateDateColumn({ name: 'created_at' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at' })
  updatedAt: Date;
}
