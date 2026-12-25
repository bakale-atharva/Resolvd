import Link from "next/link";
import { Suspense, type ReactNode } from "react";
import { ResolvdLogo } from "@/components/brand/ResolvdLogo";

/** One 400px column with the mark on top. */
export function AuthFrame({ children }: { children: ReactNode }) {
  return (
    <main className="flex min-h-dvh flex-col items-center justify-center px-4 py-12">
      <div className="flex w-full max-w-[400px] flex-col items-center gap-8">
        <Link href="/" aria-label="Resolvd home">
          <ResolvdLogo />
        </Link>
        <Suspense>{children}</Suspense>
      </div>
    </main>
  );
}
