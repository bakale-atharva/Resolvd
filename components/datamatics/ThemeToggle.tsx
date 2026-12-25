"use client";

import { Moon, Sun } from "lucide-react";
import { useTheme } from "next-themes";
import { useId } from "react";
import { useIsHydrated } from "@/components/marketing/useIsHydrated";
import { Segmented } from "./Segmented";

export function ThemeToggle() {
  const { resolvedTheme, setTheme } = useTheme();
  const isHydrated = useIsHydrated();
  return (
    <Segmented
      label="Theme"
      name={`theme-${useId()}`}
      // The stored theme is only known in the browser.
      value={isHydrated ? resolvedTheme : undefined}
      onChange={setTheme}
      options={[
        {
          value: "light",
          label: <Sun className="size-3.5" aria-hidden />,
          ariaLabel: "Light",
        },
        {
          value: "dark",
          label: <Moon className="size-3.5" aria-hidden />,
          ariaLabel: "Dark",
        },
      ]}
    />
  );
}
