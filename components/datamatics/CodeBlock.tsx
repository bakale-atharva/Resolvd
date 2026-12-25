"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";

/** Code on a quiet square with its own copy button. */
export function CodeBlock({ code, label }: { code: string; label: string }) {
  const [state, setState] = useState<"idle" | "copied" | "failed">("idle");

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(code);
      setState("copied");
    } catch {
      setState("failed");
    }
    setTimeout(() => setState("idle"), 1800);
  }

  return (
    <div className="min-w-0 border border-rule">
      <div className="flex min-h-10 items-center justify-between gap-3 border-b border-rule pr-1.5 pl-3">
        <span className="data truncate text-[11px] text-muted-foreground">
          {label}
        </span>
        <Button type="button" variant="ghost" size="sm" onClick={handleCopy}>
          <span aria-live="polite">
            {state === "copied"
              ? "Copied"
              : state === "failed"
                ? "Couldn't copy"
                : "Copy"}
          </span>
        </Button>
      </div>
      <pre className="overflow-x-auto bg-muted p-4 font-mono text-xs leading-6">
        <code>{code}</code>
      </pre>
    </div>
  );
}
