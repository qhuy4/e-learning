export interface AcceptAnswerResult {
  accepted: boolean;
  answerId: number;
  changed: boolean;
}

export class AcceptAnswerCommand {
  constructor(
    public readonly questionId: number,
    public readonly answerId: number,
    public readonly userId: number,
    public readonly accept: boolean,
  ) {}
}
