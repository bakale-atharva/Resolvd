/* eslint-disable */
/**
 * Generated `api` utility.
 *
 * THIS CODE IS AUTOMATICALLY GENERATED.
 *
 * To regenerate, run `npx convex dev`.
 * @module
 */

import type * as activity from "../activity.js";
import type * as agent from "../agent.js";
import type * as articles from "../articles.js";
import type * as billing from "../billing.js";
import type * as crawler from "../crawler.js";
import type * as crawlerNode from "../crawlerNode.js";
import type * as documents from "../documents.js";
import type * as documentsNode from "../documentsNode.js";
import type * as http from "../http.js";
import type * as inbox from "../inbox.js";
import type * as leadAnalysis from "../leadAnalysis.js";
import type * as leads from "../leads.js";
import type * as lib_aggregates from "../lib/aggregates.js";
import type * as lib_aiModels from "../lib/aiModels.js";
import type * as lib_auth from "../lib/auth.js";
import type * as lib_leadAnalysis from "../lib/leadAnalysis.js";
import type * as lib_leadRules from "../lib/leadRules.js";
import type * as lib_leads from "../lib/leads.js";
import type * as lib_plans from "../lib/plans.js";
import type * as lib_quota from "../lib/quota.js";
import type * as lib_rateLimits from "../lib/rateLimits.js";
import type * as lib_ssrf from "../lib/ssrf.js";
import type * as lib_widgetDefaults from "../lib/widgetDefaults.js";
import type * as memberships from "../memberships.js";
import type * as presence from "../presence.js";
import type * as rag from "../rag.js";
import type * as seed from "../seed.js";
import type * as widget from "../widget.js";
import type * as widgetConfig from "../widgetConfig.js";
import type * as workspaces from "../workspaces.js";

import type {
  ApiFromModules,
  FilterApi,
  FunctionReference,
} from "convex/server";

declare const fullApi: ApiFromModules<{
  activity: typeof activity;
  agent: typeof agent;
  articles: typeof articles;
  billing: typeof billing;
  crawler: typeof crawler;
  crawlerNode: typeof crawlerNode;
  documents: typeof documents;
  documentsNode: typeof documentsNode;
  http: typeof http;
  inbox: typeof inbox;
  leadAnalysis: typeof leadAnalysis;
  leads: typeof leads;
  "lib/aggregates": typeof lib_aggregates;
  "lib/aiModels": typeof lib_aiModels;
  "lib/auth": typeof lib_auth;
  "lib/leadAnalysis": typeof lib_leadAnalysis;
  "lib/leadRules": typeof lib_leadRules;
  "lib/leads": typeof lib_leads;
  "lib/plans": typeof lib_plans;
  "lib/quota": typeof lib_quota;
  "lib/rateLimits": typeof lib_rateLimits;
  "lib/ssrf": typeof lib_ssrf;
  "lib/widgetDefaults": typeof lib_widgetDefaults;
  memberships: typeof memberships;
  presence: typeof presence;
  rag: typeof rag;
  seed: typeof seed;
  widget: typeof widget;
  widgetConfig: typeof widgetConfig;
  workspaces: typeof workspaces;
}>;

/**
 * A utility for referencing Convex functions in your app's public API.
 *
 * Usage:
 * ```js
 * const myFunctionReference = api.myModule.myFunction;
 * ```
 */
export declare const api: FilterApi<
  typeof fullApi,
  FunctionReference<any, "public">
>;

/**
 * A utility for referencing Convex functions in your app's internal API.
 *
 * Usage:
 * ```js
 * const myFunctionReference = internal.myModule.myFunction;
 * ```
 */
export declare const internal: FilterApi<
  typeof fullApi,
  FunctionReference<any, "internal">
>;

export declare const components: {
  agent: import("@convex-dev/agent/_generated/component.js").ComponentApi<"agent">;
  rag: import("@convex-dev/rag/_generated/component.js").ComponentApi<"rag">;
  presence: import("@convex-dev/presence/_generated/component.js").ComponentApi<"presence">;
  rateLimiter: import("@convex-dev/rate-limiter/_generated/component.js").ComponentApi<"rateLimiter">;
  workpool: import("@convex-dev/workpool/_generated/component.js").ComponentApi<"workpool">;
  aggregate: import("@convex-dev/aggregate/_generated/component.js").ComponentApi<"aggregate">;
  conversationsByUnread: import("@convex-dev/aggregate/_generated/component.js").ComponentApi<"conversationsByUnread">;
  conversationsByAssignee: import("@convex-dev/aggregate/_generated/component.js").ComponentApi<"conversationsByAssignee">;
  leadsByStatus: import("@convex-dev/aggregate/_generated/component.js").ComponentApi<"leadsByStatus">;
  articlesByWorkspace: import("@convex-dev/aggregate/_generated/component.js").ComponentApi<"articlesByWorkspace">;
  kbSourcesByType: import("@convex-dev/aggregate/_generated/component.js").ComponentApi<"kbSourcesByType">;
};
