"use client";

import { useMutation, useQuery } from "convex/react";
import { useEffect, useState } from "react";
import { QuotaUpgradeBanner } from "@/components/billing/QuotaUpgradeBanner";
import { Overlay } from "@/components/datamatics/Overlay";
import { SettingsSection } from "@/components/datamatics/PageHeader";
import { SkeletonRows } from "@/components/datamatics/Skeleton";
import {
  ERROR_TEXT,
  GUTTER,
  HELP_TEXT,
  INPUT,
  SELECT,
  TABLE_ROW,
} from "@/components/datamatics/styles";
import { Button } from "@/components/ui/button";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import { cn } from "@/lib/utils";
import { SourceState } from "./SourceState";

const COLUMNS =
  "grid min-h-11 grid-cols-1 gap-2 py-2.5 @3xl/main:grid-cols-[minmax(0,1fr)_120px_110px_auto] @3xl/main:gap-4 @3xl/main:py-1.5";

export function CrawlerTab() {
  const sources = useQuery(api.crawler.listWebsiteSources);
  const startWebsiteCrawl = useMutation(api.crawler.startWebsiteCrawl);
  const recrawlWebsiteSource = useMutation(api.crawler.recrawlWebsiteSource);
  const deleteWebsiteSource = useMutation(api.crawler.deleteWebsiteSource);

  // `now` only picks the monthly usage bucket; the crawl cap is per job.
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => {
    void Promise.resolve().then(() => setNow(Date.now()));
  }, []);
  const usage = useQuery(
    api.billing.getUsageAndPlan,
    now !== null ? { now } : "skip",
  );
  const crawlCap = usage?.usage.crawlPagesPerJob.limit ?? 10;

  const [url, setUrl] = useState("");
  const [requestedMaxPages, setMaxPages] = useState(15);
  const maxPages = Math.min(requestedMaxPages, crawlCap);
  const [maxDepth, setMaxDepth] = useState(2);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [activeSourceId, setActiveSourceId] = useState<Id<"kbSources"> | null>(
    null,
  );

  const activePages = useQuery(
    api.crawler.listCrawlPages,
    activeSourceId ? { sourceId: activeSourceId } : "skip",
  );

  const activeSource = sources?.find((s) => s._id === activeSourceId) ?? null;

  const handleStartCrawl = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      const sourceId = await startWebsiteCrawl({
        url,
        maxPages,
        maxDepth,
      });
      setUrl("");
      setActiveSourceId(sourceId);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to start website crawl",
      );
    } finally {
      setSubmitting(false);
    }
  };

  const limitError = error?.includes("Plan limit reached") ? error : null;

  return (
    <>
      <SettingsSection
        title="Crawl a website"
        description="Reads the public pages on one site and adds each page to the knowledge base."
      >
        <form onSubmit={handleStartCrawl} className="space-y-5">
          {(limitError || (usage && requestedMaxPages > crawlCap)) && (
            <QuotaUpgradeBanner
              variant={limitError ? "limit" : "warning"}
              title={
                limitError
                  ? "Crawl limit reached"
                  : `${usage?.planName ?? "Free"} reads ${crawlCap} pages per crawl`
              }
              description={
                limitError ?? "Larger plans read more pages in each crawl."
              }
            />
          )}
          {error && !limitError && (
            <p role="alert" className={ERROR_TEXT}>
              {error}
            </p>
          )}
          <label className="block space-y-2">
            <span className="signal-label block">Start from</span>
            <input
              type="url"
              required
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              placeholder="https://docs.example.com"
              className={INPUT}
            />
          </label>
          <div className="flex flex-wrap items-end gap-4">
            <label className="block w-28 space-y-2">
              <span className="signal-label block">Pages</span>
              <input
                type="number"
                min={1}
                max={crawlCap}
                value={maxPages}
                onChange={(e) => setMaxPages(Number(e.target.value) || 1)}
                className={cn(INPUT, "data")}
              />
            </label>
            <label className="block w-56 space-y-2">
              <span className="signal-label block">Follow links</span>
              <select
                value={maxDepth}
                onChange={(e) => setMaxDepth(Number(e.target.value))}
                className={SELECT}
              >
                <option value={0}>This page only</option>
                <option value={1}>1 link away</option>
                <option value={2}>2 links away</option>
                <option value={3}>3 links away</option>
              </select>
            </label>
            <Button type="submit" disabled={submitting || !url.trim()}>
              {submitting ? "Starting" : "Start crawl"}
            </Button>
          </div>
        </form>
      </SettingsSection>

      <section>
        <h2 className={cn("signal-label border-b border-rule pt-6 pb-3", GUTTER)}>
          Websites
          {sources && ` / ${String(sources.length).padStart(2, "0")}`}
        </h2>
        {sources === undefined ? (
          <SkeletonRows
            rows={3}
            className={COLUMNS}
            columns={["w-48", "w-20", "w-16", "w-24"]}
          />
        ) : sources.length === 0 ? (
          <p className={cn(HELP_TEXT, "py-5", GUTTER)}>
            No websites yet. Start with your documentation or help center.
          </p>
        ) : (
          <div role="list" aria-label="Websites">
            {sources.map((source) => (
              <div
                key={source._id}
                role="listitem"
                className={cn(TABLE_ROW, COLUMNS)}
              >
                <div className="min-w-0">
                  <div className="truncate text-sm">{source.name}</div>
                  {source.url && (
                    <div className="data truncate text-[11px] text-muted-foreground">
                      {source.url}
                    </div>
                  )}
                </div>
                <SourceState status={source.status} />
                <span className="data text-[12px] text-muted-foreground">
                  {source.pagesCrawled ?? 0} / {source.pagesTotal ?? 1} pages
                </span>
                <div className="flex flex-wrap gap-1">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setActiveSourceId(source._id)}
                    aria-label={`Show pages from ${source.name}`}
                  >
                    Pages
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    disabled={source.status === "processing"}
                    onClick={() =>
                      void recrawlWebsiteSource({ sourceId: source._id })
                    }
                    aria-label={`Crawl ${source.name} again`}
                  >
                    Crawl again
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => {
                      if (activeSourceId === source._id) {
                        setActiveSourceId(null);
                      }
                      void deleteWebsiteSource({ sourceId: source._id });
                    }}
                    className="text-destructive hover:text-destructive"
                    aria-label={`Delete ${source.name}`}
                  >
                    Delete
                  </Button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      <Overlay
        open={activeSource !== null}
        onOpenChange={(open) => {
          if (!open) setActiveSourceId(null);
        }}
        frame="right"
        title="Pages"
        description={activeSource?.name}
      >
        {activePages === undefined ? (
          <SkeletonRows
            rows={5}
            className="flex h-11 justify-between"
            columns={["w-40", "w-16"]}
          />
        ) : activePages.length === 0 ? (
          <p className={HELP_TEXT}>No pages read yet.</p>
        ) : (
          <ul>
            {activePages.map((page) => (
              <li
                key={page._id}
                className="flex items-start justify-between gap-4 border-b border-border py-3"
              >
                <div className="min-w-0">
                  <p className="truncate text-sm">{page.title ?? page.url}</p>
                  <a
                    href={page.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="data block truncate text-[11px] leading-5 text-muted-foreground underline hover:text-foreground"
                  >
                    {page.url}
                  </a>
                  {page.errorMessage && (
                    <p className={ERROR_TEXT}>{page.errorMessage}</p>
                  )}
                </div>
                <SourceState status={page.status} />
              </li>
            ))}
          </ul>
        )}
      </Overlay>
    </>
  );
}
