import type { ReactNode } from "react";
import { Badge } from "@fe/components/ui/badge";
import { PortalBrand } from "@fe/components/ui/portal-brand";
import { cn } from "@fe/lib/utils";

interface InstructorPublicLayoutProps {
  children: ReactNode;
  className?: string;
}

export function InstructorPublicLayout({
  children,
  className,
}: InstructorPublicLayoutProps) {
  return (
    <div className="min-h-svh bg-background">
      <header className="border-b">
        <div className="mx-auto flex h-16 max-w-5xl items-center gap-3 px-4 sm:px-6 lg:px-8">
          <PortalBrand subtitle="Cổng giảng viên" />
          <Badge variant="secondary" className="ml-auto">
            Giảng viên
          </Badge>
        </div>
      </header>
      <main
        className={cn(
          "mx-auto w-full px-4 py-8 sm:px-6 lg:px-8",
          className,
        )}
      >
        {children}
      </main>
    </div>
  );
}
