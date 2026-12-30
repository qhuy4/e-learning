import { Badge } from "@fe/components/ui/badge";
import { Separator } from "@fe/components/ui/separator";
import { payoutStatusClassName, payoutStatusLabel, paymentMethodLabel, formatCurrency, type InstructorPayout, type PayoutStatus } from "../types/earnings";

function formatDate(date: Date | string | null) {
  if (!date) return "—";
  return new Date(date).toLocaleDateString("vi-VN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function PayoutDetailsCard({ payout, request = false }: { payout: InstructorPayout; request?: boolean }) {
  const currentStatus = payout.status as PayoutStatus;
  return (
    <div className="rounded-xl border bg-card p-6 space-y-5">
      <div>
        <h1 className="text-xl font-bold">{request ? "Yêu cầu rút tiền" : "Thanh toán"} #{payout.id}</h1>
        <Badge className={`mt-1 ${payoutStatusClassName[currentStatus]}`}>
          {payoutStatusLabel[currentStatus]}
        </Badge>
      </div>

      <Separator />

      <Section title="Thông tin giảng viên">
        <Field label="Giảng viên" value={payout.instructor?.name ?? "—"} />
        <Field label="Phương thức" value={paymentMethodLabel[payout.paymentMethod as keyof typeof paymentMethodLabel] ?? "—"} />
        <Field label={request ? "Tài khoản nhận" : "Tài khoản"} value={payout.payoutAccount?.accountHolderName ?? "—"} />
        {payout.payoutAccount?.bankName && (
          <Field label="Ngân hàng" value={payout.payoutAccount.bankName} />
        )}
        {request && payout.payoutAccount?.accountNumber && (
          <Field label="Số tài khoản" value={payout.payoutAccount.accountNumber} />
        )}
        {payout.payoutAccount?.paypalEmail && (
          <Field label="PayPal" value={payout.payoutAccount.paypalEmail} />
        )}
      </Section>

      <Separator />

      <Section title="Kỳ thanh toán">
        <Field label="Từ ngày" value={formatDate(payout.periodStart)} />
        <Field label="Đến ngày" value={formatDate(payout.periodEnd)} />
      </Section>

      <Separator />

      <Section title="Số tiền">
        <Field label="Tổng gross" value={formatCurrency(payout.totalGross)} />
        <Field label="Platform fee" value={formatCurrency(payout.totalPlatformFee)} />
        <Field label="Giảng viên nhận" value={formatCurrency(payout.totalInstructorAmount)} />
        <Field label="Tiền tệ" value={payout.currency} />
      </Section>

      <Separator />

      <Section title="Giao dịch">
        <Field label="Mã giao dịch" value={payout.transactionRef ?? "—"} />
        <Field label="Ghi chú" value={payout.note ?? "—"} />
        <Field label="Ngày tạo" value={formatDate(payout.createdAt)} />
        <Field label="Ngày thanh toán" value={formatDate(payout.paidAt)} />
      </Section>
    </div>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="space-y-2">
      <p className="text-sm font-semibold text-muted-foreground uppercase tracking-wide">{title}</p>
      <div className="space-y-1.5">{children}</div>
    </div>
  );
}

function Field({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-baseline justify-between gap-4">
      <span className="text-sm text-muted-foreground">{label}</span>
      <span className="text-sm font-medium text-right">{value}</span>
    </div>
  );
}
