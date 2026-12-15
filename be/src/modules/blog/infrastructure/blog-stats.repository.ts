import { Injectable } from '@nestjs/common';
import { DataSource } from 'typeorm';
import { Role } from '@/common/enum/role.enum';
import { BLOG_STATUSES, type BlogStatus } from '../application/blog.dto';
import {
  BLOG_STATS_ZONE,
  blogStatsRange,
  type BlogStatsFilters,
} from '../application/blog-stats-range';
import type { BlogActor } from './blog-write.repository';

const SCOPE = 'p.deleted_at IS NULL AND ($1::bigint IS NULL OR p.author_id=$1)';

@Injectable()
export class BlogStatsRepository {
  constructor(private readonly db: DataSource) {}

  async report(actor: BlogActor, filters: BlogStatsFilters) {
    const period = blogStatsRange(filters);
    const authorId = actor.role === Role.ADMIN ? null : actor.id;
    const scopeAndDates = [authorId, period.from, period.to];
    const [current, activity, ranking] = await Promise.all([
      this.db.query<{ status: BlogStatus; total: number }[]>(
        `
        SELECT CASE WHEN p.archived_at IS NOT NULL THEN 'ARCHIVED' ELSE r.status END AS status,
               count(*)::int AS total
        FROM blog_posts p JOIN blog_revisions r ON r.id=p.working_revision_id
        WHERE ${SCOPE}
        GROUP BY 1`,
        [authorId],
      ),
      this.db.query<
        { date: string; endDate: string; created: number; published: number }[]
      >(
        `
        WITH bounds AS (
          SELECT $2::date AS first_day, $3::date AS last_day,
                 ($2::date::timestamp AT TIME ZONE '${BLOG_STATS_ZONE}') AS since,
                 (($3::date + 1)::timestamp AT TIME ZONE '${BLOG_STATS_ZONE}') AS until,
                 ('1 ' || $4::text)::interval AS step
        ), buckets AS (
          SELECT bucket, step, first_day, last_day FROM bounds
          CROSS JOIN LATERAL generate_series(date_trunc($4, first_day::timestamp),
            date_trunc($4, last_day::timestamp), step) AS series(bucket)
        ), counts AS (
          SELECT date_trunc($4, event.at AT TIME ZONE '${BLOG_STATS_ZONE}') AS bucket,
                 count(*) FILTER (WHERE event.kind='created')::int AS created,
                 count(*) FILTER (WHERE event.kind='published')::int AS published
          FROM blog_posts p CROSS JOIN bounds
          CROSS JOIN LATERAL (VALUES ('created',p.created_at), ('published',p.published_at)) AS event(kind,at)
          WHERE ${SCOPE} AND event.at >= since AND event.at < until
          GROUP BY 1
        )
        SELECT GREATEST(buckets.bucket::date, first_day)::text AS date,
               LEAST((buckets.bucket + step)::date - 1, last_day)::text AS "endDate",
               COALESCE(created,0) AS created, COALESCE(published,0) AS published
        FROM buckets LEFT JOIN counts USING (bucket)
        ORDER BY buckets.bucket`,
        [...scopeAndDates, period.granularity],
      ),
      this.db.query<
        { id: string; title: string; views: string; totalViews: string }[]
      >(
        `
        WITH counts AS (
          SELECT p.id, count(*) AS views
          FROM blog_post_views v JOIN blog_posts p ON p.id=v.post_id
          WHERE ${SCOPE} AND v.viewed_on BETWEEN $2::date AND $3::date
          GROUP BY p.id
        )
        SELECT p.id::text, COALESCE(NULLIF(published.title,''), working.title,'') AS title,
               counts.views::text, (sum(counts.views) OVER ())::text AS "totalViews"
        FROM counts JOIN blog_posts p ON p.id=counts.id
        LEFT JOIN blog_revisions published ON published.id=p.published_revision_id
        LEFT JOIN blog_revisions working ON working.id=p.working_revision_id
        ORDER BY counts.views DESC,p.id DESC LIMIT 5`,
        scopeAndDates,
      ),
    ]);

    const countsByStatus = new Map(
      current.map(({ status, total }) => [status, total]),
    );
    return {
      period,
      posts: current.reduce((sum, row) => sum + row.total, 0),
      statuses: BLOG_STATUSES.map((status) => ({
        status,
        total: countsByStatus.get(status) ?? 0,
      })),
      views: ranking[0]?.totalViews ?? '0',
      topPosts: ranking.map(({ id, title, views }) => ({ id, title, views })),
      activity,
    };
  }
}
