import { Suspense } from "react";
import { EmbedWidget } from "@/components/widget/EmbedWidget";
import type { Id } from "@/convex/_generated/dataModel";

async function EmbedWidgetLoader({
  params,
}: {
  params: Promise<{ workspaceId: string }>;
}) {
  const { workspaceId } = await params;
  return <EmbedWidget workspaceId={workspaceId as Id<"workspaces">} />;
}

export default function EmbedWidgetPage({
  params,
}: {
  params: Promise<{ workspaceId: string }>;
}) {
  return (
    <Suspense
      fallback={
        <div
          role="status"
          aria-label="Loading chat"
          className="h-dvh w-full bg-background"
        />
      }
    >
      <EmbedWidgetLoader params={params} />
    </Suspense>
  );
}
