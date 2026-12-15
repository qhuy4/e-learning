import { z } from "zod";

const date = z.iso.date();
const count = z.number().int().nonnegative();
const amount = z.number().nonnegative();

const periodMetrics = z.object({
  courseRevenue: amount,
  bookingRevenue: amount,
  commission: amount,
  newStudents: count,
  newInstructors: count,
  newCourses: count,
  courseTransactions: count,
  bookingTransactions: count,
  payoutRequests: count,
  missingSplits: count,
  estimatedOrderDates: count,
});

const dashboardStats = z.object({
  period: z.object({
    from: date,
    to: date,
    previousFrom: date,
    previousTo: date,
    bucketDays: count.positive(),
  }),
  totals: z.object({ students: count, instructors: count, courses: count }),
  undatedPaidOrders: count,
  current: periodMetrics,
  previous: periodMetrics,
  trend: z.array(
    z.object({
      from: date,
      to: date,
      courseRevenue: amount,
      bookingRevenue: amount,
      previousRevenue: amount,
      newStudents: count,
      previousStudents: count,
    }),
  ),
  topCourses: z.array(
    z.object({
      rootId: z.string(),
      id: z.string().nullable(),
      title: z.string(),
      sales: count,
      revenue: amount,
    }),
  ),
  topInstructors: z.array(
    z.object({
      id: z.string(),
      name: z.string(),
      courseRevenue: amount,
      bookingRevenue: amount,
    }),
  ),
  work: z.object({
    courses: count,
    instructors: count,
    articles: count,
    payouts: count,
    lowRatedCourses: count,
  }),
});

export type DashboardStats = z.infer<typeof dashboardStats>;

export class DashboardContractError extends Error {
  constructor() {
    super(
      "Dữ liệu thống kê trả về chưa đầy đủ. Vui lòng thử lại sau khi máy chủ cập nhật.",
    );
  }
}

export function parseDashboardStats(data: unknown): DashboardStats {
  const result = dashboardStats.safeParse(data);
  if (!result.success) throw new DashboardContractError();
  return result.data;
}
