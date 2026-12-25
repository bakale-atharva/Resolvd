import type { ReactNode } from "react";

export function FigureStrip({
  figures,
}: {
  figures: { label: string; value: ReactNode }[];
}) {
  return (
    <dl className="grid grid-cols-2 gap-px border-b border-rule bg-rule @3xl/main:auto-cols-fr @3xl/main:grid-flow-col @3xl/main:grid-cols-none">
      {figures.map((figure) => (
        <div
          key={figure.label}
          className="bg-background px-3 py-4 odd:last:col-span-2 @3xl/main:px-6 @3xl/main:odd:last:col-span-1"
        >
          <dt className="signal-label">{figure.label}</dt>
          <dd className="data mt-3 truncate text-[28px] leading-none tracking-[-0.02em]">
            {figure.value}
          </dd>
        </div>
      ))}
    </dl>
  );
}
