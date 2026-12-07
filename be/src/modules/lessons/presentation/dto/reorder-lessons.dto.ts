import { ArrayMinSize, ArrayUnique, IsArray, Matches } from 'class-validator';

export class ReorderLessonsDto {
  @IsArray()
  @ArrayMinSize(2)
  @ArrayUnique()
  @Matches(/^[1-9]\d*$/, { each: true })
  lessonIds: string[];
}
