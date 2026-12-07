export class ReorderLessonsCommand {
  constructor(
    public readonly courseId: number,
    public readonly sectionId: number,
    public readonly lessonIds: string[],
  ) {}
}
