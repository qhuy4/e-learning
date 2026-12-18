import { IQuery } from "@nestjs/cqrs";
export class GetLessonByIdQuery implements IQuery {
  constructor(
    public readonly id: number,
    public readonly includeCourse = false,
    public readonly allowContentEdit = false,
  ) {}
}
