import type { ReactNode } from "react";
import { Button } from "@fe/components/ui/button";
import { Skeleton } from "@fe/components/ui/skeleton";

export function ExamFormCard({ title, children }: { title: ReactNode; children: ReactNode }) {
  return (
    <div className="rounded-xl border bg-card">
      <div className="px-6 py-4 border-b">
        <h3 className="font-semibold">{title}</h3>
      </div>
      <div className="p-6 space-y-4">{children}</div>
    </div>
  );
}

export function ExamFormSkeleton({ rows }: { rows: number }) {
  return (
    <div className="p-6 mx-auto space-y-6">
      <Skeleton className="h-8 w-32" />
      <ExamFormCard title={<Skeleton className="h-6 w-48" />}>
        {Array.from({ length: rows }, (_, index) => (
          <div key={index} className="space-y-1.5">
            <Skeleton className="h-4 w-24" />
            <Skeleton className="h-10 w-full" />
          </div>
        ))}
      </ExamFormCard>
    </div>
  );
}

export function ExamFormActions({
  onCancel,
  isPending,
  label,
  pendingLabel,
  variant = "outline",
}: {
  onCancel: () => void;
  isPending: boolean;
  label: string;
  pendingLabel: string;
  variant?: "default" | "outline";
}) {
  return (
    <div className="flex justify-end gap-3">
      <Button type="button" variant="outline" onClick={onCancel} disabled={isPending}>
        Hủy
      </Button>
      <Button type="submit" variant={variant} disabled={isPending}>
        {isPending ? pendingLabel : label}
      </Button>
    </div>
  );
}
