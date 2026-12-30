import { useNavigate } from "react-router";
import { ArrowLeft } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@fe/components/ui/button";
import { CouponForm } from "@/features/coupons/components/coupon-form";
import { getCouponErrorMessage, getCouponErrors, type CouponFormState } from "@/features/coupons/utils/coupon-form";
import { useCreateCoupon } from "@/features/coupons/hooks/use-coupon.ts";
import { createCouponSchema } from "@/features/coupons/schemas/coupon.schema";
import { CouponType, CouponScope, CouponOwnerType } from "@/features/coupons/types/coupon";
import { useState } from "react";

function generateCode(): string {
  const chars = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789";
  let result = "";
  for (let i = 0; i < 8; i++) {
    result += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return result;
}

function emptyForm(): CouponFormState {
  return {
    code: generateCode(),
    discountType: CouponType.FIXED,
    discountValue: 0,
    minOrderAmount: 0,
    maxDiscountAmount: null,
    usageLimit: null,
    usageLimitPerUser: 1,
    scope: CouponScope.ALL,
    validFrom: new Date().toISOString().split("T")[0],
    validUntil: null,
    description: "",
    courseIds: [],
  };
}

export function CouponCreatePage() {
  const navigate = useNavigate();
  const createCoupon = useCreateCoupon();
  const [form, setForm] = useState(emptyForm);
  const [errors, setErrors] = useState<Record<string, string | undefined>>({});

  const setField = <K extends keyof CouponFormState>(key: K, value: CouponFormState[K]) => {
    setForm((prev) => ({ ...prev, [key]: value }));
    setErrors((prev) => ({ ...prev, [key]: undefined }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const result = createCouponSchema.safeParse(form);
    if (!result.success) {
      setErrors(getCouponErrors(result.error.issues));
      return;
    }

    const tid = toast.loading("Đang tạo mã giảm giá...");
    try {
      await createCoupon.mutateAsync({
        code: form.code.toUpperCase(),
        discountType: form.discountType,
        discountValue: form.discountValue,
        minOrderAmount: form.minOrderAmount,
        maxDiscountAmount: form.maxDiscountAmount ?? undefined,
        usageLimit: form.usageLimit ?? undefined,
        usageLimitPerUser: form.usageLimitPerUser,
        scope: form.scope,
        couponOwnerType: CouponOwnerType.ADMIN,
        validFrom: form.validFrom,
        validUntil: form.validUntil ?? undefined,
        description: form.description ?? undefined,
        courseIds: form.courseIds,
      });
      toast.success("Tạo mã giảm giá thành công!", { id: tid });
      navigate("/coupons");
    } catch (error) {
      toast.error(getCouponErrorMessage(error, "Có lỗi xảy ra khi tạo mã giảm giá"), { id: tid });
    }
  };

  return (
    <div className="p-6 mx-auto space-y-6">
      <Button variant="ghost" size="sm" onClick={() => navigate("/coupons")} className="-ml-2">
        <ArrowLeft className="size-4" />
        Quay lại danh sách
      </Button>

      <div className="rounded-xl border bg-card">
        <div className="px-6 py-4 border-b">
          <h1 className="text-xl font-bold">Tạo mã giảm giá mới</h1>
          <p className="text-sm text-muted-foreground mt-1">
            Nhập thông tin để tạo mã giảm giá mới.
          </p>
        </div>

        <CouponForm
          form={form}
          errors={errors}
          setField={setField}
          onSubmit={handleSubmit}
          onCancel={() => navigate("/coupons")}
          onGenerateCode={() => setField("code", generateCode())}
          isPending={createCoupon.isPending}
          submitLabel="Tạo mã giảm giá"
          pendingLabel="Đang tạo..."
        />
      </div>
    </div>
  );
}

export default CouponCreatePage;
