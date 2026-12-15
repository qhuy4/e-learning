import mascot from "../assets/piemind-mascot.webp";
import { cn } from "@fe/lib/utils";

export function PortalBrand({
  subtitle,
  className,
}: {
  subtitle: string;
  className?: string;
}) {
  return (
    <span className={cn("inline-flex items-center gap-2.5", className)}>
      <img
        src={mascot}
        alt=""
        width={36}
        height={36}
        className="size-9 shrink-0 object-contain"
      />
      <span className="flex flex-col items-start gap-1">
        <span className="text-[15px] font-bold leading-none">PiEMind</span>
        <span className="text-[11px] font-medium leading-none text-muted-foreground">
          {subtitle}
        </span>
      </span>
    </span>
  );
}
