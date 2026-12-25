import { ClerkProvider } from "@clerk/nextjs";
import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import { ThemeProvider } from "@/components/datamatics/ThemeProvider";
import { clerkAppearance } from "@/lib/clerkAppearance";
import { ConvexClientProvider } from "./ConvexClientProvider";
import "./globals.css";

const geist = Geist({
  variable: "--font-geist",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  applicationName: "Resolvd",
  title: {
    default: "Resolvd — AI Customer Support Platform",
    template: "%s | Resolvd",
  },
  description:
    "Multi-tenant AI customer support platform with an embeddable chat widget, RAG knowledge base, shared team inbox, and one-click human takeover.",
  openGraph: {
    title: "Resolvd — AI Customer Support Platform",
    description:
      "Multi-tenant AI customer support platform with an embeddable chat widget, RAG knowledge base, shared team inbox, and one-click human takeover. Inspired by Sonny Sangha, vibe coded using Claude & Antigravity.",
    siteName: "Resolvd",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: "Resolvd — AI Customer Support Platform",
    description:
      "Multi-tenant AI customer support platform with an embeddable chat widget, RAG knowledge base, shared team inbox, and one-click human takeover.",
  },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={`${geist.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col bg-background text-foreground">
        <ThemeProvider>
          <ClerkProvider appearance={clerkAppearance}>
            <ConvexClientProvider>{children}</ConvexClientProvider>
          </ClerkProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
