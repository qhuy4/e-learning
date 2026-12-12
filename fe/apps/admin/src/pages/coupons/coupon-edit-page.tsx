import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router";
import { ArrowLeft } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@fe/components/ui/button";
import { CouponForm } from "@/features/coupons/components/coupon-form";
import { getCouponErrorMessage, getCouponErrors, type CouponFormState } from "@/features/coupons/utils/coupon-form";
import { Skeleton } from "@fe/components/ui/skeleton";
import { useCoupon, useUpdateCoupon } from "@/features/coupons/hooks/use-coupon.ts";
import { updateCouponSchema } from "@/features/coupons/schemas/coupon.schema";
import { CouponType, CouponScope } from "@/features/coupons/types/coupon";

function PageSkeleton() {
  return (
    <div className="p-6 mx-auto space-y-6">
      <Skeleton className="h-8 w-32" />
      <div className="rounded-xl border bg-card">
        <div className="px-6 py-4 border-b">
          <Skeleton className="h-6 w-48" />
        </div>
        <div className="p-6 space-y-4">
          {Array.from({ length: 8 }).map((_, i) => (
            <div key={i} className="space-y-1.5">
              <Skeleton className="h-4 w-24" />
              <Skeleton className="h-10 w-full" />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

export default function CouponEditPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { data: coupon, isLoading } = useCoupon(id!);
  const updateCoupon = useUpdateCoupon();

  const [form, setForm] = useState<CouponFormState>({
    code: "",
    discountType: CouponType.FIXED,
    discountValue: 0,
    minOrderAmount: 0,
    maxDiscountAmount: null,
    usageLimit: null,
    usageLimitPerUser: 1,
    scope: CouponScope.ALL,
    validFrom: "",
    validUntil: null,
    description: "",
    courseIds: [],
  });

  const [errors, setErrors] = useState<Record<string, string | undefined>>({});

  useEffect(() => {
    if (coupon) {
      setForm({
        code: coupon.code,
        discountType: coupon.discountType as CouponType,
        discountValue: coupon.discountValue,
        minOrderAmount: coupon.minOrderAmount,
        maxDiscountAmount: coupon.maxDiscountAmount,
        usageLimit: coupon.usageLimit,
        usageLimitPerUser: coupon.usageLimitPerUser,
        scope: coupon.scope as CouponScope,
        validFrom: coupon.validFrom ? new Date(coupon.validFrom).toISOString().split("T")[0] : "",
        validUntil: coupon.validUntil ? new Date(coupon.validUntil).toISOString().split("T")[0] : null,
        description: coupon.description ?? "",
        courseIds: coupon.courses?.map((c) => String(c.id)) ?? [],
      });
    }
  }, [coupon]);

  const setField = <K extends keyof CouponFormState>(key: K, value: CouponFormState[K]) => {
    setForm((prev) => ({ ...prev, [key]: value }));
    setErrors((prev) => ({ ...prev, [key]: undefined }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const result = updateCouponSchema.safeParse(form);
    if (!result.success) {
      setErrors(getCouponErrors(result.error.issues));
      return;
    }

    const tid = toast.loading("Đang cập nhật mã giảm giá...");
    try {
      await updateCoupon.mutateAsync({
        id: id!,
        data: {
          code: result.data.code.toUpperCase(),
          discountType: result.data.discountType,
          discountValue: result.data.discountValue,
          minOrderAmount: result.data.minOrderAmount,
          maxDiscountAmount: result.data.maxDiscountAmount ?? undefined,
          usageLimit: result.data.usageLimit ?? undefined,
          usageLimitPerUser: result.data.usageLimitPerUser,
          scope: result.data.scope,
          validFrom: result.data.validFrom,
          validUntil: result.data.validUntil ?? undefined,
          description: result.data.description ?? undefined,
          courseIds: result.data.courseIds,
        },
      });
      toast.success("Cập nhật mã giảm giá thành công!", { id: tid });
      navigate(`/coupons/${id}`);
    } catch (error) {
      toast.error(getCouponErrorMessage(error, "Có lỗi xảy ra khi cập nhật mã giảm giá"), { id: tid });
    }
  };

  if (isLoading) return <PageSkeleton />;

  if (!coupon) {
    return (
      <div className="p-6">
        <p>Không tìm thấy mã giảm giá</p>
      </div>
    );
  }

  return (
    <div className="p-6 mx-auto space-y-6">
      <Button variant="ghost" size="sm" onClick={() => navigate(`/coupons/${id}`)} className="-ml-2">
        <ArrowLeft className="size-4" />
        Quay lại chi tiết
      </Button>

      <div className="rounded-xl border bg-card">
        <div className="px-6 py-4 border-b">
          <h1 className="text-xl font-bold">Chỉnh sửa mã giảm giá</h1>
          <p className="text-sm text-muted-foreground mt-1">
            Cập nhật thông tin mã giảm giá <span className="font-mono font-medium">{coupon.code}</span>.
          </p>
        </div>

        <CouponForm
          form={form}
          errors={errors}
          setField={setField}
          onSubmit={handleSubmit}
          onCancel={() => navigate(`/coupons/${id}`)}
          isPending={updateCoupon.isPending}
          submitLabel="Cập nhật"
          pendingLabel="Đang lưu..."
        />
      </div>
    </div>
  );
}
