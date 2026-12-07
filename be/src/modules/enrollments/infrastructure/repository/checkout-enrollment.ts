import { EntityManager } from 'typeorm';

export async function grantCheckoutEnrollment(
  manager: EntityManager,
  userId: number,
  courseId: number,
  amount: number,
  currency: string,
): Promise<void> {
  await manager.query(
    `INSERT INTO enrollments (user_id, course_id, status, progress, price_paid, currency, enrolled_at, created_at)
     VALUES ($1, $2, 1, 0, $3, $4, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
     ON CONFLICT (user_id, course_id) DO UPDATE
     SET status=1, deleted_at=NULL, expires_at=NULL, price_paid=EXCLUDED.price_paid,
         currency=EXCLUDED.currency, enrolled_at=EXCLUDED.enrolled_at, updated_at=CURRENT_TIMESTAMP
     WHERE enrollments.deleted_at IS NOT NULL OR enrollments.status NOT IN (1, 2)`,
    [userId, courseId, amount, currency],
  );
}
