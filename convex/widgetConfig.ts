import { ConvexError, v } from "convex/values";
import type { Doc, Id } from "./_generated/dataModel";
import type { MutationCtx } from "./_generated/server";
import { mutation, query } from "./_generated/server";
import { requireWorkspaceAdmin } from "./lib/auth";
import { getPlan } from "./lib/plans";
import {
  defaultWidgetSettings,
  WIDGET_LIMITS,
  type WidgetSettings,
} from "./lib/widgetDefaults";

const HEX_COLOR = /^#[0-9a-fA-F]{6}$/;

/** Every editable widget setting, sent as one object by the customizer. */
const widgetSettingsValidator = v.object({
  primaryColor: v.string(),
  backgroundColor: v.string(),
  textColor: v.string(),
  borderRadius: v.number(),
  marginBottom: v.number(),
  marginSide: v.number(),
  position: v.union(v.literal("bottom-right"), v.literal("bottom-left")),
  title: v.string(),
  subtitle: v.string(),
  soundEnabled: v.boolean(),
  proactiveEnabled: v.boolean(),
  proactiveDelaySeconds: v.number(),
  proactiveMessage: v.string(),
  leadGateEnabled: v.boolean(),
  leadGateFields: v.object({
    name: v.boolean(),
    email: v.boolean(),
    phone: v.boolean(),
  }),
  faqs: v.array(
    v.object({
      question: v.string(),
      answer: v.optional(v.string()),
    }),
  ),
  hideBranding: v.boolean(),
});

function canHideBranding(workspace: Doc<"workspaces">): boolean {
  return getPlan(workspace).removeBranding;
}

function assertInRange(
  label: string,
  value: number,
  range: { min: number; max: number },
) {
  if (!Number.isFinite(value) || value < range.min || value > range.max) {
    throw new ConvexError(`${label} must be between ${range.min} and ${range.max}`);
  }
}

/** Validates and normalises settings; throws a user-facing ConvexError. */
export function normalizeWidgetSettings(
  input: WidgetSettings,
  workspace: Doc<"workspaces">,
): WidgetSettings {
  for (const [label, color] of [
    ["Primary color", input.primaryColor],
    ["Background color", input.backgroundColor],
    ["Text color", input.textColor],
  ] as const) {
    if (!HEX_COLOR.test(color)) {
      throw new ConvexError(`${label} must be a 6-digit hex color like #14532d`);
    }
  }

  assertInRange("Corner radius", input.borderRadius, WIDGET_LIMITS.borderRadius);
  assertInRange("Bottom margin", input.marginBottom, WIDGET_LIMITS.margin);
  assertInRange("Side margin", input.marginSide, WIDGET_LIMITS.margin);
  assertInRange(
    "Proactive delay",
    input.proactiveDelaySeconds,
    WIDGET_LIMITS.proactiveDelay,
  );

  const title = input.title.trim();
  const subtitle = input.subtitle.trim();
  const proactiveMessage = input.proactiveMessage.trim();
  if (!title) throw new ConvexError("Title is required");
  if (title.length > WIDGET_LIMITS.titleMax) {
    throw new ConvexError(`Title must be ${WIDGET_LIMITS.titleMax} characters or fewer`);
  }
  if (subtitle.length > WIDGET_LIMITS.subtitleMax) {
    throw new ConvexError(
      `Subtitle must be ${WIDGET_LIMITS.subtitleMax} characters or fewer`,
    );
  }
  if (proactiveMessage.length > WIDGET_LIMITS.proactiveMessageMax) {
    throw new ConvexError(
      `Proactive message must be ${WIDGET_LIMITS.proactiveMessageMax} characters or fewer`,
    );
  }
  if (input.proactiveEnabled && !proactiveMessage) {
    throw new ConvexError("Add a proactive message or turn proactive messages off");
  }

  const { name, email, phone } = input.leadGateFields;
  if (input.leadGateEnabled && !name && !email && !phone) {
    throw new ConvexError("The lead capture form needs at least one field");
  }

  if (input.faqs.length > WIDGET_LIMITS.faqMax) {
    throw new ConvexError(`You can add up to ${WIDGET_LIMITS.faqMax} quick FAQs`);
  }
  const faqs = input.faqs
    .map((faq) => ({
      question: faq.question.trim(),
      answer: faq.answer?.trim() || undefined,
    }))
    .filter((faq) => faq.question.length > 0);
  for (const faq of faqs) {
    if (faq.question.length > WIDGET_LIMITS.faqQuestionMax) {
      throw new ConvexError(
        `FAQ questions must be ${WIDGET_LIMITS.faqQuestionMax} characters or fewer`,
      );
    }
    if ((faq.answer?.length ?? 0) > WIDGET_LIMITS.faqAnswerMax) {
      throw new ConvexError(
        `FAQ answers must be ${WIDGET_LIMITS.faqAnswerMax} characters or fewer`,
      );
    }
  }

  if (input.hideBranding && !canHideBranding(workspace)) {
    throw new ConvexError("Removing Resolvd branding requires the Pro or Scale plan");
  }

  return {
    ...input,
    primaryColor: input.primaryColor.toLowerCase(),
    backgroundColor: input.backgroundColor.toLowerCase(),
    textColor: input.textColor.toLowerCase(),
    borderRadius: Math.round(input.borderRadius),
    marginBottom: Math.round(input.marginBottom),
    marginSide: Math.round(input.marginSide),
    proactiveDelaySeconds: Math.round(input.proactiveDelaySeconds),
    title,
    subtitle,
    proactiveMessage,
    faqs: faqs.map((faq) =>
      faq.answer ? faq : { question: faq.question },
    ),
  };
}

async function getConfigDoc(ctx: MutationCtx, workspaceId: Id<"workspaces">) {
  return await ctx.db
    .query("widgetConfigs")
    .withIndex("by_workspaceId", (q) => q.eq("workspaceId", workspaceId))
    .unique();
}

/** Admin view of the widget configuration for the active workspace. */
export const getWidgetConfig = query({
  args: {},
  handler: async (ctx) => {
    const { workspace } = await requireWorkspaceAdmin(ctx);
    const config = await ctx.db
      .query("widgetConfigs")
      .withIndex("by_workspaceId", (q) => q.eq("workspaceId", workspace._id))
      .unique();

    const settings: WidgetSettings = config
      ? {
          primaryColor: config.primaryColor,
          backgroundColor: config.backgroundColor,
          textColor: config.textColor,
          borderRadius: config.borderRadius,
          marginBottom: config.marginBottom,
          marginSide: config.marginSide,
          position: config.position,
          title: config.title,
          subtitle: config.subtitle,
          soundEnabled: config.soundEnabled,
          proactiveEnabled: config.proactiveEnabled,
          proactiveDelaySeconds: config.proactiveDelaySeconds,
          proactiveMessage: config.proactiveMessage,
          leadGateEnabled: config.leadGateEnabled,
          leadGateFields: config.leadGateFields,
          faqs: config.faqs,
          hideBranding: config.hideBranding,
        }
      : defaultWidgetSettings(workspace.name);

    return {
      workspaceId: workspace._id,
      workspaceName: workspace.name,
      planTier: workspace.planTier,
      canHideBranding: canHideBranding(workspace),
      settings,
      logoStorageId: config?.logoStorageId ?? null,
      logoUrl: config?.logoStorageId
        ? await ctx.storage.getUrl(config.logoStorageId)
        : null,
      updatedAt: config?.updatedAt ?? null,
    };
  },
});

/** Admin view of widget installation snippet metadata & latest live ping. */
export const getWidgetInstallStatus = query({
  args: {},
  handler: async (ctx) => {
    const { workspace } = await requireWorkspaceAdmin(ctx);
    const config = await ctx.db
      .query("widgetConfigs")
      .withIndex("by_workspaceId", (q) => q.eq("workspaceId", workspace._id))
      .unique();

    return {
      workspaceId: workspace._id,
      workspaceName: workspace.name,
      workspaceSlug: workspace.slug,
      lastPingAt: config?.lastPingAt ?? null,
      lastPingOrigin: config?.lastPingOrigin ?? null,
    };
  },
});

/** Short-lived upload URL for a widget logo image (admin only). */
export const generateLogoUploadUrl = mutation({
  args: {},
  handler: async (ctx) => {
    await requireWorkspaceAdmin(ctx);
    return await ctx.storage.generateUploadUrl();
  },
});

/**
 * Saves the full widget configuration for the active workspace (admin only).
 * `logoStorageId`: omit to keep the current logo, `null` to remove it, or a
 * freshly uploaded storage ID to replace it. Replaced logos are deleted.
 */
export const updateWidgetConfig = mutation({
  args: {
    settings: widgetSettingsValidator,
    logoStorageId: v.optional(v.union(v.id("_storage"), v.null())),
  },
  handler: async (ctx, args) => {
    const { workspace } = await requireWorkspaceAdmin(ctx);
    const settings = normalizeWidgetSettings(args.settings, workspace);
    const existing = await getConfigDoc(ctx, workspace._id);
    const currentLogo = existing?.logoStorageId;

    let nextLogo = currentLogo;
    if (args.logoStorageId === null) {
      nextLogo = undefined;
    } else if (args.logoStorageId !== undefined && args.logoStorageId !== currentLogo) {
      const meta = await ctx.db.system.get("_storage", args.logoStorageId);
      if (!meta) throw new ConvexError("Uploaded logo not found");
      // Throwing rolls back the mutation, so rejected uploads are left orphaned
      // in storage rather than deleted here.
      if (!meta.contentType?.startsWith("image/")) {
        throw new ConvexError("Logo must be an image file");
      }
      if (meta.size > WIDGET_LIMITS.logoMaxBytes) {
        throw new ConvexError("Logo must be 2 MB or smaller");
      }
      nextLogo = args.logoStorageId;
    }

    const now = Date.now();
    if (existing) {
      await ctx.db.replace(existing._id, {
        workspaceId: workspace._id,
        ...settings,
        ...(nextLogo ? { logoStorageId: nextLogo } : {}),
        updatedAt: now,
      });
    } else {
      await ctx.db.insert("widgetConfigs", {
        workspaceId: workspace._id,
        ...settings,
        ...(nextLogo ? { logoStorageId: nextLogo } : {}),
        updatedAt: now,
      });
    }

    if (currentLogo && currentLogo !== nextLogo) {
      await ctx.storage.delete(currentLogo);
    }

    return { updatedAt: now };
  },
});
