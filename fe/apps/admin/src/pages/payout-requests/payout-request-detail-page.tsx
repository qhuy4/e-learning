import { PayoutDetailsCard } from "@/features/earnings/components/payout-details-card";
import { useParams, useNavigate } from "react-router-dom";
import { ArrowLeft, CheckCircle, XCircle, DollarSign } from "lucide-react";
import { Button } from "@fe/components/ui/button.tsx";
import { usePayout, useUpdatePayoutStatus } from "@/features/earnings/hooks/use-earnings";
import {
  PayoutStatus,
} from "@/features/earnings/types/earnings";
import { toast } from "sonner";

export default function PayoutRequestDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { data: payout, isLoading, isError } = usePayout(id ?? "");
  const updateStatusMutation = useUpdatePayoutStatus();

  if (isLoading) {
    return (
      <div className="p-6 space-y-4">
        <div className="h-8 w-48 bg-muted animate-pulse rounded" />
        <div className="h-64 bg-muted animate-pulse rounded-xl" />
      </div>
    );
  }

  if (isError || !payout) {
    return (
      <div className="p-6 text-center">
        <p className="text-muted-foreground">Không tìm thấy yêu cầu rút tiền.</p>
        <Button variant="ghost" className="mt-4" onClick={() => navigate("/payout-requests")}>
          <ArrowLeft className="mr-2 h-4 w-4" /> Quay lại danh sách
        </Button>
      </div>
    );
  }

  const currentStatus = payout.status as PayoutStatus;

  const handleApprove = () => {
    updateStatusMutation.mutate(
      { id: payout.id, data: { status: PayoutStatus.APPROVED } },
      {
        onSuccess: () => toast.success("Đã duyệt yêu cầu rút tiền"),
        onError: () => toast.error("Không thể duyệt yêu cầu"),
      },
    );
  };

  const handleReject = () => {
    updateStatusMutation.mutate(
      { id: payout.id, data: { status: PayoutStatus.REJECTED } },
      {
        onSuccess: () => toast.success("Đã từ chối yêu cầu rút tiền"),
        onError: () => toast.error("Không thể từ chối yêu cầu"),
      },
    );
  };

  const handleMarkPaid = () => {
    updateStatusMutation.mutate(
      {
        id: payout.id,
        data: {
          status: PayoutStatus.PAID,
          paidAt: new Date().toISOString(),
        },
      },
      {
        onSuccess: () => toast.success("Đã đánh dấu đã thanh toán"),
        onError: () => toast.error("Không thể cập nhật"),
      },
    );
  };

  return (
    <div className="p-6 space-y-6">
      <div className="flex items-center justify-between">
        <Button variant="ghost" size="sm" onClick={() => navigate("/payout-requests")}>
          <ArrowLeft className="mr-2 h-4 w-4" /> Quay lại
        </Button>
        <div className="flex gap-2">
          {currentStatus === PayoutStatus.PENDING && (
            <>
              <Button
                size="sm"
                variant="outline"
                onClick={handleReject}
                disabled={updateStatusMutation.isPending}
              >
                <XCircle className="mr-2 h-4 w-4" /> Từ chối
              </Button>
              <Button
                size="sm"
                onClick={handleApprove}
                disabled={updateStatusMutation.isPending}
              >
                <CheckCircle className="mr-2 h-4 w-4" /> Duyệt
              </Button>
            </>
          )}
          {currentStatus === PayoutStatus.APPROVED && (
            <Button
              size="sm"
              onClick={handleMarkPaid}
              disabled={updateStatusMutation.isPending}
            >
              <DollarSign className="mr-2 h-4 w-4" /> Đã thanh toán
            </Button>
          )}
        </div>
      </div>

      <PayoutDetailsCard payout={payout} request />

    </div>
  );
}
