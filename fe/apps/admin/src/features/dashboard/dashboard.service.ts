import { adminApi } from "@/shared/lib/axios";
import type { StatisticsRange } from "@/components/common/statistics-range";
import { parseDashboardStats, type DashboardStats } from "./dashboard-contract";

export type { DashboardStats } from "./dashboard-contract";

export const dashboardService = {
  getStats: async (params: StatisticsRange): Promise<DashboardStats> => {
    const response = await adminApi.get<{ data?: unknown }>(
      "/dashboard/stats",
      { params },
    );
    return parseDashboardStats(response.data?.data);
  },
};
