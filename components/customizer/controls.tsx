"use client";

import { useId, type ReactNode } from "react";
import { Segmented } from "@/components/datamatics/Segmented";
import { INPUT } from "@/components/datamatics/styles";
import { cn } from "@/lib/utils";

export const INPUT_CLASS = INPUT;

export function Section({
  title,
  description,
  children,
}: {
  title: string;
  description?: string;
  children: ReactNode;
}) {
  return (
    <section className="space-y-5 border-b border-rule px-3 py-6 @3xl/main:px-6">
      <div>
        <h2 className="text-[17px] leading-6 font-semibold tracking-[-0.02em]">
          {title}
        </h2>
        {description && (
          <p className="mt-1 text-[13px] leading-5 text-muted-foreground">{description}</p>
        )}
      </div>
      {children}
    </section>
  );
}

export function Field({
  label,
  hint,
  counter,
  children,
}: {
  label: string;
  hint?: string;
  counter?: { value: number; max: number };
  children: (id: string) => ReactNode;
}) {
  const id = useId();
  return (
    <div className="space-y-2">
      <div className="flex items-baseline justify-between gap-2">
        <label htmlFor={id} className="signal-label">
          {label}
        </label>
        {counter && (
          <span
            className={cn(
              "data text-[11px]",
              counter.value > counter.max
                ? "text-destructive"
                : "text-muted-foreground",
            )}
          >
            {counter.value}/{counter.max}
          </span>
        )}
      </div>
      {children(id)}
      {hint && <p className="text-[13px] leading-5 text-muted-foreground">{hint}</p>}
    </div>
  );
}

const HEX = /^#[0-9a-fA-F]{6}$/;

export function ColorField({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
}) {
  const valid = HEX.test(value);
  return (
    <Field label={label}>
      {(id) => (
        <div className="flex items-center gap-2">
          <input
            type="color"
            aria-label={`${label} picker`}
            value={valid ? value : "#000000"}
            onChange={(e) => onChange(e.target.value)}
            className="h-9 w-10 shrink-0 cursor-pointer border border-input bg-popover p-1"
          />
          <input
            id={id}
            value={value}
            onChange={(e) => onChange(e.target.value.trim())}
            maxLength={7}
            spellCheck={false}
            aria-invalid={!valid}
            className={cn(INPUT_CLASS, "font-mono uppercase")}
          />
        </div>
      )}
    </Field>
  );
}

export function RangeField({
  label,
  value,
  min,
  max,
  unit = "px",
  onChange,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  unit?: string;
  onChange: (value: number) => void;
}) {
  return (
    <Field label={label}>
      {(id) => (
        <div className="flex items-center gap-3">
          <input
            id={id}
            type="range"
            min={min}
            max={max}
            value={value}
            onChange={(e) => onChange(Number(e.target.value))}
            className="h-1.5 flex-1 cursor-pointer accent-foreground"
          />
          <span className="data w-12 text-right text-[12px]">
            {value}
            {unit}
          </span>
        </div>
      )}
    </Field>
  );
}

export function Toggle({
  label,
  description,
  checked,
  disabled,
  onChange,
}: {
  label: string;
  description?: string;
  checked: boolean;
  disabled?: boolean;
  onChange: (checked: boolean) => void;
}) {
  const id = useId();
  return (
    <div className="flex items-start justify-between gap-4">
      <div className="min-w-0">
        <label
          htmlFor={id}
          className={cn(
            "text-sm",
            disabled && "opacity-60",
          )}
        >
          {label}
        </label>
        {description && (
          <p className="mt-0.5 text-xs text-muted-foreground">{description}</p>
        )}
      </div>
      <button
        id={id}
        type="button"
        role="switch"
        aria-checked={checked}
        disabled={disabled}
        onClick={() => onChange(!checked)}
        className={cn(
          "mt-0.5 inline-flex h-5 w-9 shrink-0 cursor-pointer items-center border transition-colors disabled:cursor-not-allowed disabled:opacity-50",
          checked ? "border-foreground bg-foreground" : "border-input",
        )}
      >
        <span
          className={cn(
            "inline-block size-3 transition-transform",
            checked
              ? "translate-x-[19px] bg-background"
              : "translate-x-[3px] bg-foreground",
          )}
        />
      </button>
    </div>
  );
}

export function SegmentedControl<T extends string>({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: T;
  options: { value: T; label: string }[];
  onChange: (value: T) => void;
}) {
  return (
    <div className="space-y-2">
      <span className="signal-label block">{label}</span>
      <Segmented
        label={label}
        name={`customizer-${label}`}
        value={value}
        options={options}
        onChange={onChange}
      />
    </div>
  );
}
