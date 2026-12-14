import { Transform } from 'class-transformer';
import { IsString, Length } from 'class-validator';

export class CourseQuestionContentDto {
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsString({ message: 'Nội dung phải là văn bản.' })
  @Length(1, 3000, { message: 'Nội dung cần từ 1 đến 3.000 ký tự.' })
  content: string;
}
