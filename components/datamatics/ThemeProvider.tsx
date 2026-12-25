"use client";

import { ThemeProvider as NextThemesProvider } from "next-themes";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";

export function ThemeProvider({ children }: { children: ReactNode }) {
  // The widget sits on customers' own sites, so our theme must not reach it.
  const isWidget = usePathname().startsWith("/embed");
  return (
    <NextThemesProvider
      attribute="class"
      defaultTheme="dark"
      enableSystem
      disableTransitionOnChange
      forcedTheme={isWidget ? "light" : undefined}
    >
      {children}
    </NextThemesProvider>
  );
}
