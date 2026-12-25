"use client";

import { useAction, useMutation, useQuery } from "convex/react";
import { useEffect, useRef, useState } from "react";
import { QuotaUpgradeBanner } from "@/components/billing/QuotaUpgradeBanner";
import { SettingsSection } from "@/components/datamatics/PageHeader";
import { Segmented } from "@/components/datamatics/Segmented";
import { SkeletonRows } from "@/components/datamatics/Skeleton";
import {
  ERROR_TEXT,
  GUTTER,
  HELP_TEXT,
  INPUT,
  TABLE_ROW,
} from "@/components/datamatics/styles";
import { Button } from "@/components/ui/button";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import type { RetrievalMatch } from "@/convex/rag";
import { cn } from "@/lib/utils";
import { SourceState } from "./SourceState";

type SourceFilter = "all" | "article" | "document" | "website";

const COLUMNS =
  "grid min-h-11 grid-cols-[minmax(0,1fr)_auto_auto] gap-4 py-1.5 @3xl/main:grid-cols-[minmax(0,1fr)_120px_90px_72px]";

export function DocumentsTab() {
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => {
    void Promise.resolve().then(() => setNow(Date.now()));
  }, []);
  const usage = useQuery(
    api.billing.getUsageAndPlan,
    now !== null ? { now } : "skip",
  );
  const kbAtLimit =
    usage !== undefined &&
    usage.usage.kbItems.limit !== null &&
    usage.usage.kbItems.used >= usage.usage.kbItems.limit;

  const documents = useQuery(api.documents.listDocuments);
  const generateUploadUrl = useMutation(api.documents.generateUploadUrl);
  const createDocumentSource = useMutation(api.documents.createDocumentSource);
  const deleteDocumentSource = useMutation(api.documents.deleteDocumentSource);
  const testRetrieval = useAction(api.rag.testRetrieval);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);

  const [queryText, setQueryText] = useState("");
  const [sourceFilter, setSourceFilter] = useState<SourceFilter>("all");
  const [searching, setSearching] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);
  const [matches, setMatches] = useState<RetrievalMatch[] | null>(null);

  const uploadFiles = async (files: FileList | File[]) => {
    const fileList = Array.from(files);
    if (fileList.length === 0) return;

    setUploading(true);
    setUploadError(null);

    try {
      for (const file of fileList) {
        const lower = file.name.toLowerCase();
        if (
          !lower.endsWith(".md") &&
          !lower.endsWith(".txt") &&
          !lower.endsWith(".pdf")
        ) {
          throw new Error(
            `Unsupported file "${file.name}". Only .md, .txt, and .pdf files are supported.`,
          );
        }

        const postUrl = await generateUploadUrl();
        const mimeType =
          file.type ||
          (lower.endsWith(".pdf")
            ? "application/pdf"
            : lower.endsWith(".md")
              ? "text/markdown"
              : "text/plain");

        const res = await fetch(postUrl, {
          method: "POST",
          headers: { "Content-Type": mimeType },
          body: file,
        });

        if (!res.ok) {
          throw new Error(`Upload failed for "${file.name}"`);
        }

        const { storageId } = (await res.json()) as {
          storageId: Id<"_storage">;
        };

        await createDocumentSource({
          name: file.name,
          storageId,
          mimeType,
        });
      }
    } catch (err) {
      setUploadError(
        err instanceof Error ? err.message : "Failed to upload document",
      );
    } finally {
      setUploading(false);
      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }
    }
  };

  const handleSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = queryText.trim();
    if (!trimmed) return;

    setSearching(true);
    setSearchError(null);

    try {
      const results = await testRetrieval({
        query: trimmed,
        limit: 6,
        ...(sourceFilter !== "all" ? { sourceType: sourceFilter } : {}),
      });
      setMatches(results);
    } catch (err) {
      setSearchError(
        err instanceof Error ? err.message : "Retrieval search failed",
      );
    } finally {
      setSearching(false);
    }
  };

  const limitError = uploadError?.includes("Plan limit reached")
    ? uploadError
    : null;

  return (
    <>
      <SettingsSection
        title="Upload documents"
        description="Markdown, plain text or PDF. Each file is split into passages the AI can quote."
      >
        <div className="space-y-4">
          {(kbAtLimit || limitError) && (
            <QuotaUpgradeBanner
              variant="limit"
              title="Knowledge base limit reached"
              description={
                limitError ??
                `The ${usage?.planName ?? "current"} plan holds ${usage?.usage.kbItems.limit ?? 10} articles and documents.`
              }
            />
          )}
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setDragging(true);
            }}
            onDragLeave={() => setDragging(false)}
            onDrop={(e) => {
              e.preventDefault();
              setDragging(false);
              if (e.dataTransfer.files.length > 0) {
                void uploadFiles(e.dataTransfer.files);
              }
            }}
            className={cn(
              "flex flex-wrap items-center justify-between gap-4 border border-dashed p-5",
              dragging ? "border-foreground bg-tile" : "border-input",
            )}
          >
            <input
              ref={fileInputRef}
              type="file"
              multiple
              aria-label="Document files"
              accept=".md,.txt,.pdf,text/markdown,text/plain,application/pdf"
              className="hidden"
              onChange={(e) => {
                if (e.target.files) void uploadFiles(e.target.files);
              }}
            />
            <p className="text-sm">
              Drop files here{" "}
              <span className="data text-[12px] text-muted-foreground">
                .md .txt .pdf
              </span>
            </p>
            <Button
              type="button"
              variant="outline"
              disabled={uploading}
              onClick={() => fileInputRef.current?.click()}
            >
              {uploading ? "Uploading" : "Choose files"}
            </Button>
          </div>
          {uploadError && !limitError && (
            <p role="alert" className={ERROR_TEXT}>
              {uploadError}
            </p>
          )}
        </div>
      </SettingsSection>

      <section className="border-b border-rule">
        <h2 className={cn("signal-label border-b border-rule pt-6 pb-3", GUTTER)}>
          Documents
          {documents && ` / ${String(documents.length).padStart(2, "0")}`}
        </h2>
        {documents === undefined ? (
          <SkeletonRows
            rows={3}
            className={COLUMNS}
            columns={["w-40", "w-20", "w-14"]}
          />
        ) : documents.length === 0 ? (
          <p className={cn(HELP_TEXT, "py-5", GUTTER)}>
            No documents yet. Upload one above.
          </p>
        ) : (
          <div role="list" aria-label="Documents">
            {documents.map((doc) => (
              <div
                key={doc._id}
                role="listitem"
                className={cn(TABLE_ROW, COLUMNS)}
              >
                <div className="min-w-0">
                  <div className="truncate text-sm">{doc.name}</div>
                  {doc.errorMessage && (
                    <div className={ERROR_TEXT}>{doc.errorMessage}</div>
                  )}
                </div>
                <SourceState status={doc.status} />
                <span className="data hidden text-[12px] text-muted-foreground @3xl/main:block">
                  {doc.chunkCount !== undefined &&
                    `${doc.chunkCount} passage${doc.chunkCount === 1 ? "" : "s"}`}
                </span>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() =>
                    void deleteDocumentSource({ sourceId: doc._id })
                  }
                  className="text-destructive hover:text-destructive"
                  aria-label={`Delete ${doc.name}`}
                >
                  Delete
                </Button>
              </div>
            ))}
          </div>
        )}
      </section>

      <SettingsSection
        title="Test a question"
        description="See which passages the AI would find in your articles, documents and websites."
      >
        <form onSubmit={handleSearch} className="space-y-3">
          <div className="flex gap-2">
            <input
              type="text"
              aria-label="Customer question"
              value={queryText}
              onChange={(e) => setQueryText(e.target.value)}
              placeholder="How do I cancel my plan?"
              className={INPUT}
            />
            <Button type="submit" disabled={searching || !queryText.trim()}>
              {searching ? "Searching" : "Search"}
            </Button>
          </div>
          <Segmented
            label="Source"
            name="retrieval-source"
            value={sourceFilter}
            onChange={setSourceFilter}
            className="max-w-full overflow-x-auto"
            options={[
              { value: "all", label: "All" },
              { value: "article", label: "Articles" },
              { value: "document", label: "Docs", ariaLabel: "Documents" },
              { value: "website", label: "Web", ariaLabel: "Websites" },
            ]}
          />
        </form>
        {searchError && (
          <p role="alert" className={cn(ERROR_TEXT, "mt-4")}>
            {searchError}
          </p>
        )}
        {matches !== null && (
          <div aria-live="polite" className="mt-6">
            <h3 className="signal-label border-b border-rule pb-3">
              Passages / {String(matches.length).padStart(2, "0")}
            </h3>
            {matches.length === 0 ? (
              <p className={cn(HELP_TEXT, "pt-4")}>
                Nothing found. The AI would have no source for this answer.
              </p>
            ) : (
              matches.map((match, idx) => (
                <article
                  key={`${match.entryId}-${idx}`}
                  className="border-b border-border py-4"
                >
                  <div className="flex items-baseline justify-between gap-4">
                    <h4 className="truncate text-sm font-medium">
                      {match.title}
                    </h4>
                    <span className="data shrink-0 text-[12px]">
                      {(match.score * 100).toFixed(1)}%
                    </span>
                  </div>
                  <div className="data truncate text-[11px] leading-5 text-muted-foreground">
                    {match.sourceType}
                    {match.url && ` · ${match.url}`}
                  </div>
                  <p className="mt-2 line-clamp-4 max-w-[72ch] text-sm leading-6 whitespace-pre-wrap">
                    {match.text}
                  </p>
                </article>
              ))
            )}
          </div>
        )}
      </SettingsSection>
    </>
  );
}
