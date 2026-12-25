"use client";

import { useAuth } from "@clerk/nextjs";
import { useQuery } from "convex/react";
import Link from "next/link";
import { useState } from "react";
import { AdminRequired } from "@/components/dashboard/AdminRequired";
import { PageHeader } from "@/components/datamatics/PageHeader";
import { PageSkeleton } from "@/components/datamatics/Skeleton";
import { StateFrame } from "@/components/datamatics/StateFrame";
import { GUTTER } from "@/components/datamatics/styles";
import { Tabs } from "@/components/datamatics/Tabs";
import { ArticlesTab } from "@/components/knowledge-base/ArticlesTab";
import { CrawlerTab } from "@/components/knowledge-base/CrawlerTab";
import { DocumentsTab } from "@/components/knowledge-base/DocumentsTab";
import { buttonVariants } from "@/components/ui/button";
import { api } from "@/convex/_generated/api";

type KbTab = "articles" | "documents" | "crawler";

export default function KnowledgeBasePage() {
  const { isLoaded, orgRole } = useAuth();
  const currentWorkspace = useQuery(api.workspaces.getCurrentWorkspace);
  const [activeTab, setActiveTab] = useState<KbTab>("articles");
  const args = currentWorkspace?.workspace ? {} : "skip";
  const articles = useQuery(api.articles.listArticles, args);
  const documents = useQuery(api.documents.listDocuments, args);
  const websites = useQuery(api.crawler.listWebsiteSources, args);

  if (!isLoaded || currentWorkspace === undefined) return <PageSkeleton />;

  if ((currentWorkspace?.role ?? orgRole) !== "org:admin") {
    return (
      <AdminRequired>
        Ask an admin to add articles, documents or websites.
      </AdminRequired>
    );
  }

  if (!currentWorkspace?.workspace) {
    return (
      <div className={`py-8 ${GUTTER}`}>
        <StateFrame
          title="Set up the workspace first"
          body="The knowledge base opens once this organization has a workspace."
          action={
            <Link href="/dashboard" className={buttonVariants()}>
              Go to overview
            </Link>
          }
        />
      </div>
    );
  }

  return (
    <>
      <PageHeader
        title="Knowledge base"
        description="What the AI assistant answers from: your articles, uploaded documents and crawled websites."
      />
      <Tabs
        label="Knowledge base sources"
        value={activeTab}
        onChange={setActiveTab}
        className={GUTTER}
        options={[
          { value: "articles", label: "Articles", count: articles?.length },
          { value: "documents", label: "Documents", count: documents?.length },
          { value: "crawler", label: "Websites", count: websites?.length },
        ]}
      />
      {activeTab === "articles" && <ArticlesTab />}
      {activeTab === "documents" && <DocumentsTab />}
      {activeTab === "crawler" && <CrawlerTab />}
    </>
  );
}
