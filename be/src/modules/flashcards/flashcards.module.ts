import { Module } from '@nestjs/common';
import { StudentFlashcardController } from './student-flashcard.controller';
import { AdminFlashcardController } from './admin-flashcard.controller';

@Module({
  controllers: [StudentFlashcardController, AdminFlashcardController],
})
export class FlashcardsModule {}
