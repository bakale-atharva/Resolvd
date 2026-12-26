import type { OptimisticLocalStore } from "convex/browser";
import { api } from "@/convex/_generated/api";
import type { Lead } from "./leadMeta";

/** Changes a lead in every cached list page, so an edit shows at once. */
export function patchCachedLead(
  store: OptimisticLocalStore,
  leadId: Lead["_id"],
  patch: (lead: Lead) => Lead,
) {
  for (const { args, value } of store.getAllQueries(api.leads.listLeads)) {
    if (!value) continue;
    store.setQuery(api.leads.listLeads, args, {
      ...value,
      page: value.page.map((lead) => (lead._id === leadId ? patch(lead) : lead)),
    });
  }
}
