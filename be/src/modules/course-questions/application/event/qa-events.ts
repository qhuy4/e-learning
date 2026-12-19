export class QuestionCreatedEvent {
  constructor(
    public readonly questionId: number,
    public readonly courseId: number,
    public readonly courseTitle: string | null,
    public readonly instructorId: number,
    public readonly askerId: number,
    public readonly askerName: string,
    public readonly preview: string,
  ) {}
}

export class QuestionFollowedUpEvent {
  constructor(
    public readonly questionId: number,
    public readonly courseId: number,
    public readonly askerId: number,
    public readonly askerName: string,
    public readonly preview: string,
  ) {}
}

export class QuestionAnsweredEvent {
  constructor(
    public readonly questionId: number,
    public readonly askerId: number,
    public readonly answererId: number,
    public readonly answererName: string,
    public readonly preview: string,
    public readonly courseId: number | null = null,
  ) {}
}

export class AnswerAcceptedEvent {
  constructor(
    public readonly answerId: number,
    public readonly questionId: number,
    public readonly answererId: number,
    public readonly askerId: number,
    public readonly askerName: string | null,
    public readonly courseId: number | null,
  ) {}
}
