"use client";

import { useAuth } from "@clerk/nextjs";
import { useMutation, useQuery } from "convex/react";
import { ConvexError } from "convex/values";
import {
  ArrowLeft,
  Check,
  Copy,
  ImagePlus,
  Loader2,
  Plus,
  ShieldAlert,
  Trash2,
  Undo2,
} from "lucide-react";
import Link from "next/link";
import {
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type ChangeEvent,
} from "react";
import {
  ColorField,
  Field,
  INPUT_CLASS,
  RangeField,
  Section,
  SegmentedControl,
  Toggle,
} from "@/components/customizer/controls";
import type { WidgetConfigResult, WidgetDraft } from "@/components/customizer/types";
import { WidgetPreview } from "@/components/customizer/WidgetPreview";
import { Button } from "@/components/ui/button";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import { WIDGET_LIMITS } from "@/convex/lib/widgetDefaults";
import { cn } from "@/lib/utils";

type PanelTab = "appearance" | "behaviour" | "install";

type LogoState =
  | { kind: "saved" }
  | { kind: "new"; storageId: Id<"_storage">; previewUrl: string }
  | { kind: "removed" };

const noopSubscribe = () => () => {};

/** Mirrors the server's normalisation so a saved draft reads as clean. */
function normalizeForCompare(settings: WidgetDraft): string {
  return JSON.stringify({
    ...settings,
    primaryColor: settings.primaryColor.toLowerCase(),
    backgroundColor: settings.backgroundColor.toLowerCase(),
    textColor: settings.textColor.toLowerCase(),
    title: settings.title.trim(),
    subtitle: settings.subtitle.trim(),
    proactiveMessage: settings.proactiveMessage.trim(),
    faqs: settings.faqs
      .map((f) => ({ question: f.question.trim(), answer: f.answer?.trim() || undefined }))
      .filter((f) => f.question),
  });
}

export default function CustomizerPage() {
  const { isLoaded, orgRole } = useAuth();
  const currentWorkspace = useQuery(api.workspaces.getCurrentWorkspace);
  const effectiveRole = currentWorkspace?.role ?? orgRole;
  const isAdmin = effectiveRole === "org:admin";
  const config = useQuery(
    api.widgetConfig.getWidgetConfig,
    currentWorkspace?.workspace && isAdmin ? {} : "skip",
  );

  if (!isLoaded || currentWorkspace === undefined) {
    return <PageLoading />;
  }

  if (!isAdmin) {
    return (
      <div className="mx-auto max-w-lg py-12">
        <div className="rounded-xl border border-border bg-card p-8 text-center">
          <div className="mx-auto flex h-10 w-10 items-center justify-center rounded-lg bg-destructive/10 text-destructive">
            <ShieldAlert className="h-5 w-5" />
          </div>
          <h1 className="mt-4 text-lg font-semibold text-foreground">
            Admin access required
          </h1>
          <p className="mt-2 text-sm text-muted-foreground">
            Only <span className="font-mono text-foreground">org:admin</span>{" "}
            members can change how the widget looks and behaves.
          </p>
          <div className="mt-6">
            <Link href="/dashboard">
              <Button variant="outline" size="sm" className="gap-2">
                <ArrowLeft className="h-4 w-4" />
                Back to overview
              </Button>
            </Link>
          </div>
        </div>
      </div>
    );
  }

  if (config === undefined) return <PageLoading />;

  return <CustomizerEditor config={config} />;
}

function PageLoading() {
  return (
    <div className="flex min-h-[50vh] items-center justify-center gap-2.5 text-sm text-muted-foreground">
      <Loader2 className="h-4 w-4 animate-spin text-primary" />
      Loading customizer...
    </div>
  );
}

function CustomizerEditor({ config }: { config: WidgetConfigResult }) {
  const updateConfig = useMutation(api.widgetConfig.updateWidgetConfig);
  const generateUploadUrl = useMutation(api.widgetConfig.generateLogoUploadUrl);

  const [draft, setDraft] = useState<WidgetDraft>(config.settings);
  const [logo, setLogo] = useState<LogoState>({ kind: "saved" });
  const [panel, setPanel] = useState<PanelTab>("appearance");
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [savedAt, setSavedAt] = useState<number | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const isDirty =
    logo.kind !== "saved" ||
    normalizeForCompare(draft) !== normalizeForCompare(config.settings);

  const previewLogoUrl =
    logo.kind === "new" ? logo.previewUrl : logo.kind === "removed" ? null : config.logoUrl;

  function update<K extends keyof WidgetDraft>(key: K, value: WidgetDraft[K]) {
    setDraft((d) => ({ ...d, [key]: value }));
    setSavedAt(null);
  }

  async function handleSave() {
    setSaving(true);
    setError(null);
    try {
      await updateConfig({
        settings: draft,
        ...(logo.kind === "new" ? { logoStorageId: logo.storageId } : {}),
        ...(logo.kind === "removed" ? { logoStorageId: null } : {}),
      });
      setLogo({ kind: "saved" });
      setSavedAt(Date.now());
    } catch (err) {
      setError(
        err instanceof ConvexError ? String(err.data) : "Could not save. Please try again.",
      );
    } finally {
      setSaving(false);
    }
  }

  function handleDiscard() {
    setDraft(config.settings);
    setLogo({ kind: "saved" });
    setError(null);
  }

  async function handleLogoPick(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      setError("Logo must be an image file.");
      return;
    }
    if (file.size > WIDGET_LIMITS.logoMaxBytes) {
      setError("Logo must be 2 MB or smaller.");
      return;
    }
    setUploading(true);
    setError(null);
    try {
      const uploadUrl = await generateUploadUrl();
      const res = await fetch(uploadUrl, {
        method: "POST",
        headers: { "Content-Type": file.type },
        body: file,
      });
      if (!res.ok) throw new Error("Upload failed");
      const { storageId } = (await res.json()) as { storageId: Id<"_storage"> };
      setLogo({ kind: "new", storageId, previewUrl: URL.createObjectURL(file) });
    } catch {
      setError("Logo upload failed. Please try again.");
    } finally {
      setUploading(false);
    }
  }

  // Keep refs fresh for the keyboard shortcut without re-binding listeners.
  const saveRef = useRef(handleSave);
  const dirtyRef = useRef(isDirty);
  useEffect(() => {
    saveRef.current = handleSave;
    dirtyRef.current = isDirty;
  });

  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "s") {
        e.preventDefault();
        if (dirtyRef.current) void saveRef.current();
      }
    }
    function onBeforeUnload(e: BeforeUnloadEvent) {
      if (dirtyRef.current) e.preventDefault();
    }
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("beforeunload", onBeforeUnload);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("beforeunload", onBeforeUnload);
    };
  }, []);

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-[-0.02em] text-foreground">
            Widget Customizer
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Shape how the chat widget looks and behaves on your site. Changes
            preview live and go out when you save.
          </p>
        </div>
        <div className="flex items-center gap-2">
          {savedAt && !isDirty && (
            <span className="inline-flex items-center gap-1 text-xs text-muted-foreground">
              <Check className="h-3.5 w-3.5 text-primary" />
              Saved
            </span>
          )}
          {isDirty && (
            <Button variant="ghost" onClick={handleDiscard} disabled={saving} className="gap-1.5">
              <Undo2 className="h-4 w-4" />
              Discard
            </Button>
          )}
          <Button onClick={handleSave} disabled={!isDirty || saving || uploading} className="gap-1.5">
            {saving && <Loader2 className="h-4 w-4 animate-spin" />}
            Save changes
          </Button>
        </div>
      </div>

      {error && (
        <div
          role="alert"
          className="rounded-lg border border-destructive/30 bg-destructive/5 px-4 py-2.5 text-sm text-destructive"
        >
          {error}
        </div>
      )}

      <div className="grid gap-5 xl:grid-cols-[400px_1fr]">
        {/* Controls */}
        <div className="overflow-hidden rounded-xl border border-border bg-card xl:max-h-[calc(100vh-13rem)] xl:overflow-y-auto">
          <div
            role="tablist"
            aria-label="Customizer sections"
            className="sticky top-0 z-10 grid grid-cols-3 border-b border-border bg-card"
          >
            {(
              [
                ["appearance", "Appearance"],
                ["behaviour", "Behaviour"],
                ["install", "Install"],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                role="tab"
                aria-selected={panel === key}
                onClick={() => setPanel(key)}
                className={cn(
                  "border-b-2 px-3 py-3 text-sm font-medium transition-colors",
                  panel === key
                    ? "border-primary text-foreground"
                    : "border-transparent text-muted-foreground hover:text-foreground",
                )}
              >
                {label}
              </button>
            ))}
          </div>

          {panel === "appearance" && (
            <>
              <Section title="Brand" description="Shown in the widget header.">
                <div className="flex items-center gap-3">
                  <div
                    className="flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-lg"
                    style={{ backgroundColor: draft.primaryColor }}
                  >
                    {previewLogoUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element -- blob/storage URLs
                      <img src={previewLogoUrl} alt="Widget logo" className="h-full w-full object-cover" />
                    ) : (
                      <span className="text-lg font-semibold text-white">
                        {draft.title.trim().charAt(0).toUpperCase() || "R"}
                      </span>
                    )}
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept="image/png,image/jpeg,image/webp,image/svg+xml,image/gif"
                      className="hidden"
                      onChange={handleLogoPick}
                    />
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => fileInputRef.current?.click()}
                      disabled={uploading}
                      className="gap-1.5"
                    >
                      {uploading ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <ImagePlus className="h-3.5 w-3.5" />
                      )}
                      {previewLogoUrl ? "Replace logo" : "Upload logo"}
                    </Button>
                    {previewLogoUrl && (
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() =>
                          setLogo(config.logoUrl ? { kind: "removed" } : { kind: "saved" })
                        }
                      >
                        Remove
                      </Button>
                    )}
                  </div>
                </div>
                <p className="-mt-2 text-[11px] text-muted-foreground">
                  Square image, up to 2 MB.
                </p>
                <Field label="Title" counter={{ value: draft.title.length, max: WIDGET_LIMITS.titleMax }}>
                  {(id) => (
                    <input
                      id={id}
                      className={INPUT_CLASS}
                      value={draft.title}
                      onChange={(e) => update("title", e.target.value)}
                    />
                  )}
                </Field>
                <Field
                  label="Subtitle"
                  counter={{ value: draft.subtitle.length, max: WIDGET_LIMITS.subtitleMax }}
                >
                  {(id) => (
                    <input
                      id={id}
                      className={INPUT_CLASS}
                      value={draft.subtitle}
                      onChange={(e) => update("subtitle", e.target.value)}
                    />
                  )}
                </Field>
              </Section>

              <Section title="Colors">
                <ColorField
                  label="Primary"
                  value={draft.primaryColor}
                  onChange={(v) => update("primaryColor", v)}
                />
                <div className="grid grid-cols-2 gap-3">
                  <ColorField
                    label="Background"
                    value={draft.backgroundColor}
                    onChange={(v) => update("backgroundColor", v)}
                  />
                  <ColorField
                    label="Text"
                    value={draft.textColor}
                    onChange={(v) => update("textColor", v)}
                  />
                </div>
              </Section>

              <Section title="Layout" description="Where the launcher sits on your page.">
                <SegmentedControl
                  label="Position"
                  value={draft.position}
                  options={[
                    { value: "bottom-left", label: "Bottom left" },
                    { value: "bottom-right", label: "Bottom right" },
                  ]}
                  onChange={(v) => update("position", v)}
                />
                <RangeField
                  label="Corner radius"
                  value={draft.borderRadius}
                  {...WIDGET_LIMITS.borderRadius}
                  onChange={(v) => update("borderRadius", v)}
                />
                <RangeField
                  label="Bottom margin"
                  value={draft.marginBottom}
                  {...WIDGET_LIMITS.margin}
                  onChange={(v) => update("marginBottom", v)}
                />
                <RangeField
                  label="Side margin"
                  value={draft.marginSide}
                  {...WIDGET_LIMITS.margin}
                  onChange={(v) => update("marginSide", v)}
                />
              </Section>

              <Section title="Branding">
                <Toggle
                  label="Hide “Powered by Resolvd”"
                  description={
                    config.canHideBranding
                      ? "Remove the footer credit from the widget."
                      : "Available on the Pro and Scale plans."
                  }
                  badge={config.canHideBranding ? undefined : "Pro"}
                  checked={draft.hideBranding}
                  disabled={!config.canHideBranding}
                  onChange={(v) => update("hideBranding", v)}
                />
              </Section>
            </>
          )}

          {panel === "behaviour" && (
            <>
              <Section
                title="Proactive message"
                description="Nudge visitors after they've spent time on the page."
              >
                <Toggle
                  label="Show proactive message"
                  checked={draft.proactiveEnabled}
                  onChange={(v) => update("proactiveEnabled", v)}
                />
                {draft.proactiveEnabled && (
                  <>
                    <RangeField
                      label="Show after"
                      unit="s"
                      value={draft.proactiveDelaySeconds}
                      {...WIDGET_LIMITS.proactiveDelay}
                      onChange={(v) => update("proactiveDelaySeconds", v)}
                    />
                    <Field
                      label="Message"
                      counter={{
                        value: draft.proactiveMessage.length,
                        max: WIDGET_LIMITS.proactiveMessageMax,
                      }}
                      hint="Close the preview panel to see the bubble."
                    >
                      {(id) => (
                        <textarea
                          id={id}
                          className={cn(INPUT_CLASS, "h-20 resize-none py-2")}
                          value={draft.proactiveMessage}
                          onChange={(e) => update("proactiveMessage", e.target.value)}
                        />
                      )}
                    </Field>
                  </>
                )}
                <Toggle
                  label="Notification sound"
                  description="Play a soft chime when the proactive message appears."
                  checked={draft.soundEnabled}
                  onChange={(v) => update("soundEnabled", v)}
                />
              </Section>

              <Section
                title="Lead capture"
                description="Ask visitors for contact details before they chat. Submissions land in Leads."
              >
                <Toggle
                  label="Require contact details"
                  checked={draft.leadGateEnabled}
                  onChange={(v) => update("leadGateEnabled", v)}
                />
                {draft.leadGateEnabled && (
                  <fieldset className="space-y-2">
                    <legend className="mb-1 text-xs font-medium text-foreground">
                      Fields to collect
                    </legend>
                    {(["name", "email", "phone"] as const).map((field) => (
                      <label key={field} className="flex items-center gap-2 text-sm capitalize">
                        <input
                          type="checkbox"
                          checked={draft.leadGateFields[field]}
                          onChange={(e) =>
                            update("leadGateFields", {
                              ...draft.leadGateFields,
                              [field]: e.target.checked,
                            })
                          }
                          className="h-4 w-4 rounded border-border accent-primary"
                        />
                        {field}
                      </label>
                    ))}
                    {!Object.values(draft.leadGateFields).some(Boolean) && (
                      <p className="text-[11px] text-destructive">Pick at least one field.</p>
                    )}
                  </fieldset>
                )}
              </Section>

              <Section
                title="Quick FAQs"
                description="Shown as chips on the widget home. With an answer, it's shown instantly; without one, the question is sent to the AI."
              >
                <div className="space-y-3">
                  {draft.faqs.map((faq, index) => (
                    <div key={index} className="space-y-2 rounded-lg border border-border p-3">
                      <div className="flex items-center gap-2">
                        <input
                          aria-label={`FAQ ${index + 1} question`}
                          className={INPUT_CLASS}
                          placeholder="Question"
                          maxLength={WIDGET_LIMITS.faqQuestionMax}
                          value={faq.question}
                          onChange={(e) =>
                            update(
                              "faqs",
                              draft.faqs.map((f, i) =>
                                i === index ? { ...f, question: e.target.value } : f,
                              ),
                            )
                          }
                        />
                        <button
                          type="button"
                          aria-label={`Remove FAQ ${index + 1}`}
                          onClick={() =>
                            update(
                              "faqs",
                              draft.faqs.filter((_, i) => i !== index),
                            )
                          }
                          className="rounded-md p-2 text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                      <textarea
                        aria-label={`FAQ ${index + 1} answer`}
                        className={cn(INPUT_CLASS, "h-16 resize-none py-2")}
                        placeholder="Answer (optional)"
                        maxLength={WIDGET_LIMITS.faqAnswerMax}
                        value={faq.answer ?? ""}
                        onChange={(e) =>
                          update(
                            "faqs",
                            draft.faqs.map((f, i) =>
                              i === index ? { ...f, answer: e.target.value } : f,
                            ),
                          )
                        }
                      />
                    </div>
                  ))}
                  {draft.faqs.length < WIDGET_LIMITS.faqMax && (
                    <Button
                      variant="outline"
                      size="sm"
                      className="gap-1.5"
                      onClick={() => update("faqs", [...draft.faqs, { question: "" }])}
                    >
                      <Plus className="h-3.5 w-3.5" />
                      Add FAQ
                    </Button>
                  )}
                  <p className="text-[11px] tabular-nums text-muted-foreground">
                    {draft.faqs.length} of {WIDGET_LIMITS.faqMax}
                  </p>
                </div>
              </Section>
            </>
          )}

          {panel === "install" && <InstallPanel workspaceId={config.workspaceId} />}
        </div>

        {/* Live preview */}
        <div className="overflow-hidden rounded-xl border border-border bg-card xl:sticky xl:top-0 xl:self-start">
          <WidgetPreview
            workspaceId={config.workspaceId}
            draft={draft}
            logoUrl={previewLogoUrl}
          />
        </div>
      </div>
    </div>
  );
}

function InstallPanel({ workspaceId }: { workspaceId: string }) {
  const origin = useSyncExternalStore(
    noopSubscribe,
    () => window.location.origin,
    () => "",
  );
  const [copied, setCopied] = useState(false);
  const snippet = `<script src="${origin}/widget.js" data-workspace-id="${workspaceId}" defer></script>`;

  async function handleCopy() {
    await navigator.clipboard.writeText(snippet);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  }

  return (
    <Section
      title="Embed snippet"
      description="Paste this before the closing </body> tag on every page that should show the widget. Saved changes apply without touching the snippet."
    >
      <div className="relative">
        <pre className="overflow-x-auto whitespace-pre-wrap break-all rounded-lg border border-border bg-muted/50 p-3 pr-12 font-mono text-xs leading-relaxed text-foreground">
          {snippet}
        </pre>
        <button
          type="button"
          onClick={handleCopy}
          aria-label="Copy embed snippet"
          className="absolute right-2 top-2 rounded-md p-1.5 text-muted-foreground hover:bg-background hover:text-foreground"
        >
          {copied ? <Check className="h-4 w-4 text-primary" /> : <Copy className="h-4 w-4" />}
        </button>
      </div>
      <Link
        href={`/demo-host?workspaceId=${workspaceId}`}
        className="inline-flex text-xs font-medium text-primary hover:underline"
      >
        Try it on the demo host page →
      </Link>
    </Section>
  );
}
