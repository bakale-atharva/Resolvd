import type { ClerkProvider } from "@clerk/nextjs";
import type { ComponentProps } from "react";

/** Clerk's screens drawn with the app's own tokens, so they follow the theme. */
export const clerkAppearance: ComponentProps<
  typeof ClerkProvider
>["appearance"] = {
  cssLayerName: "clerk",
  variables: {
    colorPrimary: "var(--primary)",
    colorPrimaryForeground: "var(--primary-foreground)",
    colorForeground: "var(--foreground)",
    colorMutedForeground: "var(--muted-foreground)",
    colorMuted: "var(--muted)",
    colorBackground: "var(--popover)",
    colorInput: "var(--popover)",
    colorInputForeground: "var(--foreground)",
    colorBorder: "var(--foreground)",
    colorRing: "var(--ring)",
    colorNeutral: "var(--foreground)",
    colorDanger: "var(--destructive)",
    colorSuccess: "var(--state-completed)",
    colorWarning: "var(--state-unstarted)",
    colorShadow: "transparent",
    colorModalBackdrop: "rgb(0 0 0 / 0.6)",
    borderRadius: "2px",
    fontFamily: "var(--font-geist)",
    fontFamilyButtons: "var(--font-geist)",
  },
  elements: {
    cardBox: "shadow-none border border-rule",
    card: "shadow-none",
    popoverBox: "shadow-none border border-rule",
    userButtonPopoverCard: "shadow-none border border-rule",
    organizationSwitcherPopoverCard: "shadow-none border border-rule",
    formButtonPrimary: "shadow-none",
    avatarImage: "grayscale",
  },
};
