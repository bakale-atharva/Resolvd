"use client";

import { useMutation, useQuery } from "convex/react";
import { useEffect, useMemo, useRef, useState } from "react";
import { QuotaUpgradeBanner } from "@/components/billing/QuotaUpgradeBanner";
import { formatDay } from "@/components/datamatics/format";
import { Overlay } from "@/components/datamatics/Overlay";
import { Segmented } from "@/components/datamatics/Segmented";
import { SkeletonRows } from "@/components/datamatics/Skeleton";
import { StateFrame } from "@/components/datamatics/StateFrame";
import {
  ERROR_TEXT,
  GUTTER,
  HELP_TEXT,
  INPUT,
  ROW_ACTION,
  ROW_MUTED,
  SELECT,
  TABLE,
  TABLE_HEAD,
  TABLE_ROW,
  TEXTAREA,
} from "@/components/datamatics/styles";
import { useRowKeys } from "@/components/datamatics/useRowKeys";
import { Button } from "@/components/ui/button";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import { cn } from "@/lib/utils";
import { MarkdownPreview } from "./MarkdownPreview";

interface ArticleFormState {
  articleId?: Id<"articles">;
  title: string;
  slug: string;
  category: string;
  contentMarkdown: string;
  coverStorageId?: Id<"_storage"> | null;
  coverPreviewUrl?: string | null;
  isPopular: boolean;
  isPublished: boolean;
}

const EMPTY_FORM: ArticleFormState = {
  title: "",
  slug: "",
  category: "Getting Started",
  contentMarkdown: "",
  coverStorageId: undefined,
  coverPreviewUrl: null,
  isPopular: false,
  isPublished: true,
};

const COLUMNS =
  "grid grid-cols-[minmax(0,1fr)_auto] gap-4 @3xl/main:grid-cols-[minmax(0,2fr)_minmax(0,1fr)_90px_72px_72px]";
const FROM_MEDIUM = "hidden @3xl/main:block";

export function ArticlesTab() {
  const [search, setSearch] = useState("");
  const [selectedCategory, setSelectedCategory] = useState<string>("");
  const [editorOpen, setEditorOpen] = useState(false);
  const [editorMode, setEditorMode] = useState<"split" | "write" | "preview">(
    "split",
  );
  const listRef = useRef<HTMLDivElement>(null);
  useRowKeys(listRef);
  const [form, setForm] = useState<ArticleFormState>(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [uploadingCover, setUploadingCover] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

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

  const articles = useQuery(api.articles.listArticles, {
    ...(search.trim() ? { search: search.trim() } : {}),
    ...(selectedCategory ? { category: selectedCategory } : {}),
  });

  const generateUploadUrl = useMutation(api.articles.generateUploadUrl);
  const createArticle = useMutation(api.articles.createArticle);
  const updateArticle = useMutation(api.articles.updateArticle);
  const deleteArticle = useMutation(api.articles.deleteArticle);

  const categories = useMemo(() => {
    if (!articles) return [];
    return Array.from(new Set(articles.map((a) => a.category))).sort();
  }, [articles]);

  const openNew = () => {
    setForm(EMPTY_FORM);
    setError(null);
    setEditorOpen(true);
  };

  const openEdit = (article: NonNullable<typeof articles>[number]) => {
    setForm({
      articleId: article._id,
      title: article.title,
      slug: article.slug,
      category: article.category,
      contentMarkdown: article.contentMarkdown,
      coverStorageId: article.coverStorageId,
      coverPreviewUrl: article.coverUrl,
      isPopular: article.isPopular,
      isPublished: article.isPublished,
    });
    setError(null);
    setEditorOpen(true);
  };

  const handleCoverUpload = async (file: File) => {
    setUploadingCover(true);
    setError(null);
    try {
      const postUrl = await generateUploadUrl();
      const res = await fetch(postUrl, {
        method: "POST",
        headers: { "Content-Type": file.type || "image/png" },
        body: file,
      });
      if (!res.ok) throw new Error("Failed to upload cover image");
      const { storageId } = (await res.json()) as {
        storageId: Id<"_storage">;
      };
      setForm((prev) => ({
        ...prev,
        coverStorageId: storageId,
        coverPreviewUrl: URL.createObjectURL(file),
      }));
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not upload cover image",
      );
    } finally {
      setUploadingCover(false);
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      if (form.articleId) {
        await updateArticle({
          articleId: form.articleId,
          title: form.title,
          slug: form.slug || undefined,
          category: form.category,
          contentMarkdown: form.contentMarkdown,
          coverStorageId: form.coverStorageId,
          isPopular: form.isPopular,
          isPublished: form.isPublished,
        });
      } else {
        await createArticle({
          title: form.title,
          slug: form.slug || undefined,
          category: form.category,
          contentMarkdown: form.contentMarkdown,
          coverStorageId: form.coverStorageId ?? undefined,
          isPopular: form.isPopular,
          isPublished: form.isPublished,
        });
      }
      setEditorOpen(false);
      setForm(EMPTY_FORM);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save article");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (articleId: Id<"articles">) => {
    setError(null);
    try {
      await deleteArticle({ articleId });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to delete article");
    }
  };

  const limitError = error?.includes("Plan limit reached") ? error : null;
  const plainError = limitError ? null : error;
  const filtered = Boolean(search.trim() || selectedCategory);

  return (
    <>
      <div className={cn("flex flex-wrap items-center gap-2 py-3", GUTTER)}>
        <input
          type="search"
          aria-label="Search articles by title"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search by title"
          className={cn(INPUT, "w-full @md/main:w-64")}
        />
        {(categories.length > 0 || selectedCategory) && (
          <select
            aria-label="Category"
            value={selectedCategory}
            onChange={(e) => setSelectedCategory(e.target.value)}
            className={cn(SELECT, "w-auto max-w-56")}
          >
            <option value="">All categories</option>
            {(categories.includes(selectedCategory) || !selectedCategory
              ? categories
              : [selectedCategory, ...categories]
            ).map((cat) => (
              <option key={cat} value={cat}>
                {cat}
              </option>
            ))}
          </select>
        )}
        <Button onClick={openNew} className="ml-auto">
          Write article
        </Button>
      </div>

      {(kbAtLimit || limitError) && (
        <div className={cn("pb-4", GUTTER)}>
          <QuotaUpgradeBanner
            variant="limit"
            title="Knowledge base limit reached"
            description={
              limitError ??
              `The ${usage?.planName ?? "current"} plan holds ${usage?.usage.kbItems.limit ?? 10} articles and documents.`
            }
          />
        </div>
      )}
      {plainError && !editorOpen && (
        <p role="alert" className={cn(ERROR_TEXT, "pb-3", GUTTER)}>
          {plainError}
        </p>
      )}

      <Overlay
        open={editorOpen}
        onOpenChange={setEditorOpen}
        frame="right"
        title={form.articleId ? "Edit article" : "New article"}
        description="Published articles appear in the help center, and the AI answers from them."
        className="sm:max-w-4xl"
      >
        <form onSubmit={handleSave} className="space-y-5">
          {error && (
            <p role="alert" className={ERROR_TEXT}>
              {error}
            </p>
          )}
          <div className="grid gap-5 sm:grid-cols-2">
            <label className="block space-y-2">
              <span className="signal-label block">Title</span>
              <input
                type="text"
                required
                value={form.title}
                onChange={(e) =>
                  setForm((prev) => ({ ...prev, title: e.target.value }))
                }
                placeholder="How to reset a password"
                className={INPUT}
              />
            </label>
            <label className="block space-y-2">
              <span className="signal-label block">Category</span>
              <input
                type="text"
                value={form.category}
                onChange={(e) =>
                  setForm((prev) => ({ ...prev, category: e.target.value }))
                }
                placeholder="Getting Started"
                className={INPUT}
              />
            </label>
            <label className="block space-y-2">
              <span className="signal-label block">Address</span>
              <input
                type="text"
                value={form.slug}
                onChange={(e) =>
                  setForm((prev) => ({ ...prev, slug: e.target.value }))
                }
                placeholder="Made from the title if left empty"
                className={INPUT}
              />
            </label>
            <div className="space-y-2">
              <span className="signal-label block">Cover image</span>
              <div className="flex flex-wrap items-center gap-2">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  aria-label="Cover image file"
                  className="hidden"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) void handleCoverUpload(file);
                  }}
                />
                {form.coverPreviewUrl && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={form.coverPreviewUrl}
                    alt="Cover preview"
                    className="h-9 w-14 border border-rule object-cover"
                  />
                )}
                <Button
                  type="button"
                  variant="outline"
                  disabled={uploadingCover}
                  onClick={() => fileInputRef.current?.click()}
                >
                  {uploadingCover
                    ? "Uploading"
                    : form.coverPreviewUrl
                      ? "Replace"
                      : "Upload"}
                </Button>
                {form.coverPreviewUrl && (
                  <Button
                    type="button"
                    variant="ghost"
                    onClick={() =>
                      setForm((prev) => ({
                        ...prev,
                        coverStorageId: null,
                        coverPreviewUrl: null,
                      }))
                    }
                  >
                    Remove
                  </Button>
                )}
              </div>
            </div>
          </div>

          <div className="space-y-2">
            <div className="flex flex-wrap items-end justify-between gap-2">
              <span className="signal-label">Content in Markdown</span>
              <Segmented
                label="Editor view"
                name="article-editor-view"
                value={editorMode}
                onChange={setEditorMode}
                options={[
                  { value: "split", label: "Split" },
                  { value: "write", label: "Write" },
                  { value: "preview", label: "Preview" },
                ]}
              />
            </div>
            <div
              className={cn(
                "grid gap-4",
                editorMode === "split" && "lg:grid-cols-2",
              )}
            >
              {editorMode !== "preview" && (
                <textarea
                  required
                  rows={14}
                  aria-label="Content in Markdown"
                  value={form.contentMarkdown}
                  onChange={(e) =>
                    setForm((prev) => ({
                      ...prev,
                      contentMarkdown: e.target.value,
                    }))
                  }
                  className={cn(TEXTAREA, "font-mono text-[13px]")}
                />
              )}
              {editorMode !== "write" && (
                <div className="max-h-[380px] min-h-[260px] overflow-y-auto border border-rule p-4">
                  <MarkdownPreview content={form.contentMarkdown} />
                </div>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-x-6 gap-y-3 border-t border-rule pt-5">
            <label className="flex cursor-pointer items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={form.isPublished}
                onChange={(e) =>
                  setForm((prev) => ({
                    ...prev,
                    isPublished: e.target.checked,
                  }))
                }
                className="size-4 accent-foreground"
              />
              Published
            </label>
            <label className="flex cursor-pointer items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={form.isPopular}
                onChange={(e) =>
                  setForm((prev) => ({ ...prev, isPopular: e.target.checked }))
                }
                className="size-4 accent-foreground"
              />
              Show under popular articles
            </label>
            <div className="ml-auto flex gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setEditorOpen(false)}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={saving}>
                {saving
                  ? "Saving"
                  : form.articleId
                    ? "Save changes"
                    : "Create article"}
              </Button>
            </div>
          </div>
        </form>
      </Overlay>

      {articles === undefined ? (
        <SkeletonRows
          rows={5}
          className={cn(COLUMNS, "h-11")}
          columns={["w-48", cn("w-24", FROM_MEDIUM), "w-14", cn("w-12", FROM_MEDIUM), cn("w-12", FROM_MEDIUM)]}
        />
      ) : articles.length === 0 ? (
        <div className={cn("py-6", GUTTER)}>
          <StateFrame
            title={filtered ? "No articles match" : "No articles yet"}
            body={
              filtered
                ? "Try another word or category."
                : "Write the answer to a question customers often ask. The AI can use it as soon as it is published."
            }
            action={
              !filtered && <Button onClick={openNew}>Write article</Button>
            }
          />
        </div>
      ) : (
        <div className={cn(TABLE, "border-t border-rule")}>
          <div className={cn(TABLE_HEAD, COLUMNS)}>
            <span>Title</span>
            <span className={FROM_MEDIUM}>Category</span>
            <span className={FROM_MEDIUM}>State</span>
            <span className={FROM_MEDIUM}>Updated</span>
            <span className="sr-only">Actions</span>
          </div>
          <div ref={listRef} role="list" aria-label="Articles">
            {articles.map((article) => (
              <div
                key={article._id}
                role="listitem"
                className={cn(TABLE_ROW, COLUMNS, "min-h-11 py-1.5")}
              >
                <button
                  type="button"
                  data-row
                  onClick={() => openEdit(article)}
                  className={cn(ROW_ACTION, "min-w-0")}
                >
                  <span className="block truncate text-sm">
                    {article.title}
                  </span>
                  <span
                    className={cn("data block truncate text-[11px]", ROW_MUTED)}
                  >
                    /{article.slug}
                    {article.isPopular && " · popular"}
                  </span>
                </button>
                <span
                  className={cn("truncate text-[13px]", ROW_MUTED, FROM_MEDIUM)}
                >
                  {article.category}
                </span>
                <span className={cn("text-[13px]", FROM_MEDIUM)}>
                  {article.isPublished ? "Published" : "Draft"}
                </span>
                <span
                  className={cn("data text-[12px]", ROW_MUTED, FROM_MEDIUM)}
                >
                  {formatDay(article.updatedAt)}
                </span>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => void handleDelete(article._id)}
                  aria-label={`Delete ${article.title}`}
                  className="relative z-10 text-destructive hover:text-destructive"
                >
                  Delete
                </Button>
              </div>
            ))}
          </div>
          <p className={cn(HELP_TEXT, "pt-3", GUTTER)}>
            Open an article to edit it.
          </p>
        </div>
      )}
    </>
  );
}
