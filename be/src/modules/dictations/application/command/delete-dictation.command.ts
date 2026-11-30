export class DeleteDictationCommand {
  constructor(
    public readonly id: string,
    public readonly userId: string,
    public readonly isAdmin: boolean = false,
  ) {}
}
