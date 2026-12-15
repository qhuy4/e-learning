import { useQuery } from "@tanstack/react-query";
import { dashboardService } from "./dashboard.service";
import type { StatisticsRange } from "@/components/common/statistics-range";
import { DashboardContractError } from "./dashboard-contract";

export function useDashboardStats(range: StatisticsRange) {
  return useQuery({
    queryKey: ["dashboard", "overview", range],
    queryFn: () => dashboardService.getStats(range),
    retry: (failureCount, error) =>
      !(error instanceof DashboardContractError) && failureCount < 2,
  });
}
