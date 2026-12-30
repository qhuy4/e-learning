import type {
  RevenueSplit,
  RevenueSummary,
  InstructorPayout,
} from "@/features/earnings/types/earnings";
import { adminApi } from "@/shared/lib/axios.ts";
import type { PaginationResponse } from "@/shared/types/pagination";

export const earningsService = {
  async listRevenueSplits(params: {
    page?: number;
    limit?: number;
    instructorId?: number;
    courseId?: number;
    keyword?: string;
    payoutStatus?: string;
    sortBy?: string;
    sortOrder?: "asc" | "desc";
  }): Promise<PaginationResponse<RevenueSplit>> {
    const response = await adminApi.get<PaginationResponse<RevenueSplit>>("/revenue", { params });
    return response.data;
  },

  async getRevenueSummary(params: {
    instructorId?: number;
  }): Promise<RevenueSummary> {
    const response = await adminApi.get("/revenue/summary", { params });
    return response.data.data;
  },

  async listPayouts(params: {
    page?: number;
    limit?: number;
    instructorId?: number;
    keyword?: string;
    status?: number;
    sortBy?: string;
    sortOrder?: "asc" | "desc";
  }): Promise<PaginationResponse<InstructorPayout>> {
    const response = await adminApi.get<PaginationResponse<InstructorPayout>>("/payouts", { params });
    return response.data;
  },

  async getPayoutById(id: string): Promise<InstructorPayout> {
    const response = await adminApi.get(`/payouts/${id}`);
    return response.data.data;
  },

  async createPayout(data: {
    instructorId: number;
    payoutAccountId: number;
    periodStart: string;
    periodEnd: string;
  }): Promise<InstructorPayout> {
    const response = await adminApi.post("/payouts", data);
    return response.data.data;
  },

  async updatePayoutStatus(
    id: string,
    data: {
      status: number;
      transactionRef?: string;
      paidAt?: string;
      note?: string;
    },
  ): Promise<InstructorPayout> {
    const response = await adminApi.patch(`/payouts/${id}`, data);
    return response.data.data;
  },
};
