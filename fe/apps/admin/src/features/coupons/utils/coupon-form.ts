import { isAxiosError } from "axios";
import type { ZodIssue } from "zod";
import type { CouponScope, CouponType } from "../types/coupon";

export interface CouponFormState {
  code: string;
  discountType: CouponType;
  discountValue: number;
  minOrderAmount: number;
  maxDiscountAmount: number | null;
  usageLimit: number | null;
  usageLimitPerUser: number;
  scope: CouponScope;
  validFrom: string;
  validUntil: string | null;
  description: string;
  courseIds: string[];
}

export function getCouponErrors(issues: ZodIssue[]) {
  const errors: Record<string, string | undefined> = {};
  for (const issue of issues) {
    const field = String(issue.path[0]);
    if (!errors[field]) errors[field] = issue.message;
  }
  return errors;
}

export function getCouponErrorMessage(error: unknown, fallback: string) {
  const message = isAxiosError<{ message?: string }>(error) ? error.response?.data?.message : undefined;
  return message || (error instanceof Error && error.message) || fallback;
}
