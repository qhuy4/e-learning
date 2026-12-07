export class GetCourseBySlugQuery {
  constructor(public readonly slug: string, public readonly userId?: number) {}
}
