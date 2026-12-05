import { IQueryHandler, QueryHandler } from '@nestjs/cqrs';
import { DataSource } from 'typeorm';
import { CourseStatus } from '../../domain/enum/course-status.enum';
import { EnrollmentStatus } from '@/modules/enrollments/domain/enum/enrollment-status.enum';
import { ApprovalStatus } from '@/modules/instructors/domain/enum/instructor-profile.status';
import { CertificateStatus } from '@/modules/instructors/domain/enum/certificate-status.enum';
import { UserRole } from '@/modules/users/domain/enum/user.role';
import { UserStatus } from '@/modules/users/domain/enum/user.status';
import { OrderStatus } from '@/modules/orders/domain/enum/order-status.enum';
import { BookingPaymentStatus } from '@/modules/bookings/domain/enum/booking-payment-status.enum';
import { BookingStatusEnum } from '@/modules/bookings/domain/enum/booking-status.enum';
import { GetHomeLearningHighlightsQuery } from '../query/get-home-learning-highlights.query';

@QueryHandler(GetHomeLearningHighlightsQuery)
export class GetHomeLearningHighlightsHandler implements IQueryHandler<GetHomeLearningHighlightsQuery> {
  constructor(private readonly db: DataSource) {}

  async execute() {
    const [[metrics], reviews, featuredInstructors] = await Promise.all([
      this.db.query(
        `SELECT
        (SELECT COUNT(*)::int FROM courses c WHERE c.status=$1 AND c.deleted_at IS NULL) AS courses,
        (SELECT COUNT(DISTINCT e.user_id)::int FROM enrollments e
         JOIN courses c ON c.id=e.course_id AND c.status=$1 AND c.deleted_at IS NULL
         JOIN users u ON u.id=e.user_id AND u.role=$3 AND u.status=$4 AND u.deleted_at IS NULL
         WHERE e.status=ANY($2::smallint[]) AND e.deleted_at IS NULL) AS students,
        (SELECT COUNT(*)::int FROM instructor_profiles ip JOIN users u ON u.id=ip.user_id
         WHERE ip.approval_status=$5 AND u.role=$6 AND u.status=$4 AND u.deleted_at IS NULL) AS instructors`,
        [
          CourseStatus.PUBLISHED,
          [EnrollmentStatus.ACTIVE, EnrollmentStatus.COMPLETED],
          UserRole.STUDENT,
          UserStatus.ACTIVE,
          ApprovalStatus.APPROVED,
          UserRole.INSTRUCTOR,
        ],
      ),
      this.db.query(
        `SELECT r.id::text,r.rating,r.comment,u.name AS "reviewerName",
        c.title AS "courseTitle",c.slug AS "courseSlug",r.created_at AS "createdAt"
        FROM reviews r JOIN courses c ON c.id=r.course_id AND c.status=$1 AND c.deleted_at IS NULL
        JOIN users u ON u.id=r.user_id AND u.deleted_at IS NULL
        WHERE r.deleted_at IS NULL AND (r.status=1 OR r.status IS NULL)
          AND r.rating >= 4 AND NULLIF(btrim(r.comment),'') IS NOT NULL
        ORDER BY r.created_at DESC NULLS LAST,r.id DESC LIMIT 6`,
        [CourseStatus.PUBLISHED],
      ),
      this.db.query(
        `WITH featured AS (
           SELECT u.id,u.name,ip.headline,ip.bio,SUM(rs.instructor_amount) AS income
           FROM revenue_splits rs
           JOIN users u ON u.id=rs.instructor_id AND u.role=$4 AND u.status=$5 AND u.deleted_at IS NULL
           JOIN instructor_profiles ip ON ip.user_id=u.id AND ip.approval_status=$6
           LEFT JOIN order_items oi ON oi.id=rs.order_item_id
           LEFT JOIN orders o ON o.id=oi.order_id
           LEFT JOIN bookings b ON b.id=rs.booking_id
           WHERE o.status::text IN ($1,'PAID') OR (b.payment_status=$2 AND b.status<>$3)
           GROUP BY u.id,ip.id
           HAVING SUM(rs.instructor_amount)>0
           ORDER BY income DESC,u.id ASC LIMIT 3
         )
         SELECT f.id::text,f.name,f.headline,f.bio,up.avatar_url AS "avatarUrl",
           COALESCE(specialties.tags,ARRAY[]::text[]) AS "certificateTags",
           rating.average AS "avgRating",rating.total AS "reviewCount"
         FROM featured f
         LEFT JOIN user_profiles up ON up.user_id=f.id
         LEFT JOIN LATERAL (
           SELECT array_agg(DISTINCT tag ORDER BY tag) AS tags
           FROM instructor_certificates ic
           CROSS JOIN LATERAL jsonb_array_elements_text(
             CASE WHEN jsonb_typeof(ic.tags)='array' THEN ic.tags ELSE '[]'::jsonb END
           ) AS entries(tag)
           WHERE ic.user_id=f.id AND ic.deleted_at IS NULL AND ic.certificate_status=$7
             AND NULLIF(btrim(tag),'') IS NOT NULL
         ) specialties ON true
         LEFT JOIN LATERAL (
           SELECT ROUND(AVG(r.rating)::numeric,1)::float8 AS average,COUNT(*)::int AS total
           FROM courses c JOIN reviews r ON r.course_id=c.id
           WHERE c.instructor_id=f.id AND c.status=$8 AND c.deleted_at IS NULL
             AND r.deleted_at IS NULL AND (r.status=1 OR r.status IS NULL) AND r.rating BETWEEN 1 AND 5
         ) rating ON true
         ORDER BY f.income DESC,f.id ASC`,
        [
          OrderStatus.PAID,
          BookingPaymentStatus.PAID,
          BookingStatusEnum.CANCELLED,
          UserRole.INSTRUCTOR,
          UserStatus.ACTIVE,
          ApprovalStatus.APPROVED,
          CertificateStatus.APPROVED,
          CourseStatus.PUBLISHED,
        ],
      ),
    ]);
    return { metrics, reviews, featuredInstructors };
  }
}
