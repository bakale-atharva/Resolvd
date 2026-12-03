import type { FunctionReturnType } from "convex/server";
import type { api } from "@/convex/_generated/api";

export type WidgetConfigResult = FunctionReturnType<
  typeof api.widgetConfig.getWidgetConfig
>;
export type WidgetDraft = WidgetConfigResult["settings"];
