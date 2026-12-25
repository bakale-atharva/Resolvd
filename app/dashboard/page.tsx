"use client";

import { OrganizationList, useAuth, useOrganization } from "@clerk/nextjs";
import { useMutation, useQuery } from "convex/react";
import Link from "next/link";
import { useState } from "react";
import { ActivityBand } from "@/components/datamatics/ActivityBand";
import { FigureStrip } from "@/components/datamatics/FigureStrip";
import { PageHeader, SettingsSection } from "@/components/datamatics/PageHeader";
import { PageSkeleton } from "@/components/datamatics/Skeleton";
import { StateFrame } from "@/components/datamatics/StateFrame";
import {
  ERROR_TEXT,
  GUTTER,
  HELP_TEXT,
  INPUT,
  SELECT,
  TEXTAREA,
} from "@/components/datamatics/styles";
import { Button, buttonVariants } from "@/components/ui/button";
import type { Doc } from "@/convex/_generated/dataModel";
import { api } from "@/convex/_generated/api";

const MODEL_OPTIONS = [
  { value: "openrouter/free", label: "Free Models Router — Auto (Free)" },
  { value: "google/gemma-4-31b-it:free", label: "Google Gemma 4 31B (Free)" },
  {
    value: "google/gemma-4-26b-a4b-it:free",
    label: "Google Gemma 4 26B A4B (Free)",
  },
  {
    value: "nvidia/nemotron-3.5-lightning:free",
    label: "NVIDIA Nemotron 3.5 Lightning (Free)",
  },
  {
    value: "nvidia/nemotron-3-ultra-550b-a55b:free",
    label: "NVIDIA Nemotron 3 Ultra (Free)",
  },
  {
    value: "baidu/ernie-5.5-flash-preview:free",
    label: "Baidu ERNIE 5.5 Flash (Free)",
  },
];

export default function DashboardPage() {
  const { isLoaded: authLoaded, orgRole } = useAuth();
  const { organization, isLoaded: orgLoaded } = useOrganization();
  const currentWorkspace = useQuery(api.workspaces.getCurrentWorkspace);
  const provisionWorkspace = useMutation(api.workspaces.provisionWorkspace);

  const [provisioning, setProvisioning] = useState(false);
  const [provisionError, setProvisionError] = useState<string | null>(null);

  if (!authLoaded || !orgLoaded || currentWorkspace === undefined) {
    return <PageSkeleton />;
  }

  // State 1: no active Clerk organization
  if (!organization) {
    return (
      <>
        <PageHeader
          title="Pick a workspace"
          description="Each workspace belongs to one organization and keeps its own knowledge base, chat widget and team."
        />
        <div className={`py-8 ${GUTTER}`}>
          <OrganizationList
            hidePersonal
            afterSelectOrganizationUrl="/dashboard"
            afterCreateOrganizationUrl="/dashboard"
          />
        </div>
      </>
    );
  }

  // State 2: the organization exists but its Convex workspace does not yet
  if (currentWorkspace === null) {
    const handleProvision = async () => {
      setProvisioning(true);
      setProvisionError(null);
      try {
        await provisionWorkspace({
          name: organization.name,
          slug: organization.slug ?? undefined,
        });
      } catch (err) {
        setProvisionError(
          err instanceof Error
            ? err.message
            : "Couldn't set up the workspace. Try again.",
        );
      } finally {
        setProvisioning(false);
      }
    };

    return (
      <div className={`py-8 ${GUTTER}`}>
        <StateFrame
          tone="upgrade"
          title={`Set up ${organization.name}`}
          body={
            orgRole === "org:admin" ? (
              <>
                This creates the workspace, its chat widget and its team roles.
                {provisionError && (
                  <p role="alert" className={`mt-3 ${ERROR_TEXT}`}>
                    {provisionError}
                  </p>
                )}
              </>
            ) : (
              "Only an admin can set up this workspace. Ask yours to open the dashboard once."
            )
          }
          action={
            orgRole === "org:admin" && (
              <Button onClick={handleProvision} disabled={provisioning}>
                {provisioning ? "Setting up" : "Set up workspace"}
              </Button>
            )
          }
        />
      </div>
    );
  }

  // State 3: a working workspace
  const { workspace, role } = currentWorkspace;
  const isAdmin = role === "org:admin";

  return (
    <>
      <PageHeader
        title={workspace.name}
        meta={
          <>
            {workspace.planTier} plan
            <br />
            {workspace.subscriptionStatus.replace("_", " ")}
          </>
        }
        actions={
          isAdmin && (
            <Link
              href="/dashboard/team"
              className={buttonVariants({ variant: "outline" })}
            >
              Manage team
            </Link>
          )
        }
        signal={<ActivityBand />}
      />
      <WorkspaceFigures />
      <WorkspaceSettingsForm
        key={`${workspace._id}-${workspace.updatedAt}`}
        workspace={workspace}
        isAdmin={isAdmin}
      />
    </>
  );
}

function WorkspaceFigures() {
  const inbox = useQuery(api.inbox.getInboxCounts);
  const leads = useQuery(api.leads.getLeadCounts, {});
  return (
    <FigureStrip
      figures={[
        { label: "Conversations", value: inbox?.all ?? "–" },
        { label: "Unread", value: inbox?.unread ?? "–" },
        { label: "Leads", value: leads?.total ?? "–" },
        { label: "New leads", value: leads?.new ?? "–" },
      ]}
    />
  );
}

function WorkspaceSettingsForm({
  workspace,
  isAdmin,
}: {
  workspace: Doc<"workspaces">;
  isAdmin: boolean;
}) {
  const updateSettings = useMutation(api.workspaces.updateWorkspaceSettings);
  const [name, setName] = useState(workspace.name);
  const [aiModel, setAiModel] = useState(workspace.aiModel);
  const [systemPrompt, setSystemPrompt] = useState(
    workspace.systemPrompt ?? "",
  );
  const [saving, setSaving] = useState(false);
  const [saveMessage, setSaveMessage] = useState<string | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setSaveMessage(null);
    setSaveError(null);
    try {
      await updateSettings({
        name,
        aiModel,
        systemPrompt: systemPrompt.trim() || undefined,
      });
      setSaveMessage("Saved");
    } catch (err) {
      setSaveError(
        err instanceof Error ? err.message : "Unable to update settings.",
      );
    } finally {
      setSaving(false);
    }
  };

  const locked = !isAdmin || saving;

  return (
    <form onSubmit={handleSaveSettings}>
      <SettingsSection
        title="Workspace"
        description={
          isAdmin
            ? "The name your team sees."
            : "Only admins can change these settings."
        }
      >
        <div className="max-w-xl space-y-5">
          <label className="block space-y-2">
            <span className="signal-label block">Name</span>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              disabled={locked}
              className={INPUT}
            />
          </label>
          <div className="space-y-2">
            <span className="signal-label block">Slug</span>
            <p className="data text-[12px] leading-6 break-all">
              {workspace.slug}
            </p>
          </div>
        </div>
      </SettingsSection>

      <SettingsSection
        title="AI assistant"
        description="The model that answers visitors, and how it should behave."
      >
        <div className="max-w-xl space-y-5">
          <label className="block space-y-2">
            <span className="signal-label block">Model</span>
            <select
              value={aiModel}
              onChange={(e) => setAiModel(e.target.value)}
              disabled={locked}
              className={SELECT}
            >
              {MODEL_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </label>
          <label className="block space-y-2">
            <span className="signal-label block">Instructions</span>
            <textarea
              rows={5}
              value={systemPrompt}
              onChange={(e) => setSystemPrompt(e.target.value)}
              disabled={locked}
              placeholder="Answer briefly, using only our documentation. Pass billing disputes to a person."
              className={TEXTAREA}
            />
          </label>
          {isAdmin && (
            <div className="flex flex-wrap items-center gap-3">
              <Button type="submit" disabled={saving}>
                {saving ? "Saving" : "Save changes"}
              </Button>
              <span role="status" className={HELP_TEXT}>
                {saveMessage}
              </span>
              {saveError && (
                <span role="alert" className={ERROR_TEXT}>
                  {saveError}
                </span>
              )}
            </div>
          )}
        </div>
      </SettingsSection>
    </form>
  );
}
