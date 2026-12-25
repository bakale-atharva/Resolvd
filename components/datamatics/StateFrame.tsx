import type { ReactNode } from "react";
import { cn } from "@/lib/utils";
import { ScanLines } from "./SignalBand";

const TONES = {
  empty: "border-rule",
  error: "border-destructive",
  upgrade: "border-foreground",
};

/** The one frame for empty, error and upgrade states: an empty band on top. */
export function StateFrame({
  title,
  body,
  action,
  tone = "empty",
  className,
}: {
  title: string;
  body: ReactNode;
  action?: ReactNode;
  tone?: keyof typeof TONES;
  className?: string;
}) {
  return (
    <div
      role={tone === "error" ? "alert" : undefined}
      className={cn("max-w-xl border", TONES[tone], className)}
    >
      <ScanLines className={cn("h-8 border-b opacity-60", TONES[tone])} />
      <div className="p-6">
        <h2 className="text-[20px] leading-7 font-semibold tracking-[-0.02em]">
          {title}
        </h2>
        <div className="mt-2 max-w-[60ch] text-sm leading-6 text-muted-foreground">
          {body}
        </div>
        {action && <div className="mt-5 flex flex-wrap gap-2">{action}</div>}
      </div>
    </div>
  );
}
