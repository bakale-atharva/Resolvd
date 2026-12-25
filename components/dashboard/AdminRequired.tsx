import Link from "next/link";
import { StateFrame } from "@/components/datamatics/StateFrame";
import { buttonVariants } from "@/components/ui/button";

export function AdminRequired({ children }: { children: string }) {
  return (
    <div className="px-3 py-8 @3xl/main:px-6">
      <StateFrame
        title="Admins only"
        body={children}
        action={
          <Link
            href="/dashboard"
            className={buttonVariants({ variant: "outline" })}
          >
            Back to overview
          </Link>
        }
      />
    </div>
  );
}
