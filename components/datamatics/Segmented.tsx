"use client";

import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

/** Two to four exclusive options. Native radios give arrow-key support. */
export function Segmented<T extends string>({
  label,
  name,
  value,
  options,
  onChange,
  className,
}: {
  label: string;
  name: string;
  value: T | undefined;
  options: { value: T; label: ReactNode; ariaLabel?: string }[];
  onChange: (value: T) => void;
  className?: string;
}) {
  return (
    <div
      role="radiogroup"
      aria-label={label}
      className={cn("flex w-fit border border-rule", className)}
    >
      {options.map((option) => (
        <label
          key={option.value}
          className="data relative flex h-8 flex-1 cursor-pointer items-center justify-center px-3 text-[12px] whitespace-nowrap text-muted-foreground uppercase transition-colors hover:text-foreground has-checked:bg-foreground has-checked:text-background has-focus-visible:outline-1 has-focus-visible:outline-offset-2 has-focus-visible:outline-ring"
        >
          <input
            type="radio"
            name={name}
            value={option.value}
            checked={value === option.value}
            onChange={() => onChange(option.value)}
            aria-label={option.ariaLabel}
            className="absolute inset-0 cursor-pointer appearance-none outline-none"
          />
          {option.label}
        </label>
      ))}
    </div>
  );
}
