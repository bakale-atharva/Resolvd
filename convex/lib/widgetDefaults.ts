import type { Doc } from "../_generated/dataModel";

export type WidgetSettings = Omit<
  Doc<"widgetConfigs">,
  "_id" | "_creationTime" | "workspaceId" | "logoStorageId" | "updatedAt"
>;

/** Default widget appearance & behaviour for a freshly provisioned workspace. */
export function defaultWidgetSettings(workspaceName: string): WidgetSettings {
  return {
    primaryColor: "#14532d",
    backgroundColor: "#ffffff",
    textColor: "#111827",
    borderRadius: 16,
    marginBottom: 20,
    marginSide: 20,
    position: "bottom-right",
    title: `${workspaceName} Support`,
    subtitle: "Ask us anything or browse help articles.",
    soundEnabled: true,
    proactiveEnabled: false,
    proactiveDelaySeconds: 8,
    proactiveMessage: "Need a hand? Ask our team or AI assistant.",
    leadGateEnabled: false,
    leadGateFields: { name: true, email: true, phone: false },
    faqs: [],
    hideBranding: false,
  };
}

/** Limits shared by the server validator and the customizer UI. */
export const WIDGET_LIMITS = {
  titleMax: 60,
  subtitleMax: 120,
  proactiveMessageMax: 200,
  faqMax: 8,
  faqQuestionMax: 120,
  faqAnswerMax: 1000,
  borderRadius: { min: 0, max: 32 },
  margin: { min: 0, max: 120 },
  proactiveDelay: { min: 1, max: 120 },
  logoMaxBytes: 2 * 1024 * 1024,
} as const;
