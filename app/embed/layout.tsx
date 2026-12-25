import type { ReactNode } from "react";

/**
 * The widget sits on customers' own sites, so our dark theme must not reach
 * it: `.light` resets every colour token for everything inside.
 */
export default function EmbedLayout({ children }: { children: ReactNode }) {
  return <div className="light bg-background text-foreground">{children}</div>;
}
