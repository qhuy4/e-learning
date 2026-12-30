import type { ReactNode } from "react";
import { Check, type LucideIcon } from "lucide-react";

interface ChecklistItem {
  icon: LucideIcon;
  label: string;
  state: string;
  ok: boolean;
  action: ReactNode;
}

export function PracticeChecklist({ items, children }: { items: ChecklistItem[]; children: ReactNode }) {
  return (
    <section className="rounded-2xl border border-border bg-card p-6 shadow-sm">
      <h2 className="text-base font-extrabold text-foreground">Danh sách kiểm tra</h2>
      <ul className="mt-4 space-y-3">
        {items.map((item) => (
          <li
            key={item.label}
            className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-muted/30 px-4 py-3"
          >
            <div className="flex min-w-0 items-center gap-3">
              <span
                className={`flex size-8 shrink-0 items-center justify-center rounded-lg ${
                  item.ok ? "bg-emerald-50 text-emerald-600" : "bg-card text-muted-foreground"
                }`}
              >
                <item.icon className="size-4" />
              </span>
              <div className="min-w-0">
                <p className="text-sm font-bold text-foreground">{item.label}</p>
                <p
                  className={`text-xs font-semibold ${
                    item.ok ? "text-emerald-600" : "text-muted-foreground"
                  }`}
                >
                  {item.state}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              {item.ok && (
                <span className="flex size-6 items-center justify-center rounded-full bg-emerald-100 text-emerald-600">
                  <Check className="size-3.5" />
                </span>
              )}
              {item.action}
            </div>
          </li>
        ))}
      </ul>
      {children}
    </section>
  );
}
