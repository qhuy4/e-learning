import type { ComponentProps } from "react";
import { cn } from "@fe/lib/utils";
import { Button } from "../ui/button";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "../ui/select";
import "./studio.css";

export function BlogButton({
  className,
  variant = "default",
  ...props
}: ComponentProps<typeof Button>) {
  return (
    <Button
      {...props}
      variant={variant}
      className={cn(`blog-studio-button--${variant}`, className)}
    />
  );
}

type SelectOption = { value: string; label: string };

export function BlogSelect({
  label,
  value,
  onChange,
  options,
  disabled,
  className,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  options: SelectOption[];
  disabled?: boolean;
  className?: string;
}) {
  return (
    <Select
      items={options}
      value={value}
      onValueChange={onChange}
      disabled={disabled}
    >
      <SelectTrigger
        aria-label={label}
        className={cn("blog-studio-select min-w-0", className)}
      >
        <SelectValue className="min-w-0" />
      </SelectTrigger>
      <SelectContent
        className="blog-studio-menu rounded-xl border p-1"
        align="start"
        sideOffset={6}
        alignItemWithTrigger={false}
      >
        <SelectGroup className="p-0">
          {options.map((option) => (
            <SelectItem
              key={option.value}
              value={option.value}
              className="min-h-8 py-1.5 pl-2.5"
            >
              <span className="whitespace-normal [overflow-wrap:anywhere]">
                {option.label}
              </span>
            </SelectItem>
          ))}
        </SelectGroup>
      </SelectContent>
    </Select>
  );
}
