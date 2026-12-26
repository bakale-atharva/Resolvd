"use client";

import { useAction, useConvex, useMutation } from "convex/react";
import { ConvexError } from "convex/values";
import { useState } from "react";
import { formatDay } from "@/components/datamatics/format";
import { ERROR_TEXT } from "@/components/datamatics/styles";
import { Button } from "@/components/ui/button";
import { api } from "@/convex/_generated/api";
import type { Lead } from "./leadMeta";

const FIT_LABELS = {
  strong: "Strong fit",
  possible: "Possible fit",
  weak: "Weak fit",
} as const;

/** The local Claude is only reachable when the app runs on this computer. */
const HAS_LOCAL_CLAUDE = process.env.NODE_ENV === "development";

class LocalClaudeError extends Error {}

export function LeadAnalysis({ lead }: { lead: Lead }) {
  const convex = useConvex();
  const analyzeLead = useAction(api.leadAnalysis.analyzeLead);
  const saveLocalAnswer = useMutation(api.leadAnalysis.saveLocalAnswer);
  const [running, setRunning] = useState<"free" | "claude" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const { analysis } = lead;

  async function askLocalClaude() {
    const prompt = await convex.query(api.leadAnalysis.getPrompt, {
      leadId: lead._id,
    });
    const response = await fetch("/api/local-claude", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ prompt }),
    });
    if (!response.ok) throw new LocalClaudeError();
    const { answer } = (await response.json()) as { answer: string };
    await saveLocalAnswer({ leadId: lead._id, answer });
  }

  async function run(engine: "free" | "claude") {
    setRunning(engine);
    setError(null);
    try {
      if (engine === "claude") await askLocalClaude();
      else await analyzeLead({ leadId: lead._id });
    } catch (err) {
      setError(
        err instanceof ConvexError
          ? String(err.data)
          : err instanceof LocalClaudeError
            ? "Your Claude didn't answer. Run claude in a terminal to check it is signed in, then try again."
            : "Couldn't analyze the lead. Check your connection and try again.",
      );
    } finally {
      setRunning(null);
    }
  }

  return (
    <>
      {analysis && (
        <div className="mb-4 space-y-2">
          <p className="font-semibold">{FIT_LABELS[analysis.fit]}</p>
          <p>{analysis.summary}</p>
          <p>
            <span className="text-muted-foreground">Angle: </span>
            {analysis.angle}
          </p>
          <p>
            <span className="text-muted-foreground">Next step: </span>
            {analysis.nextStep}
          </p>
          <p className="data text-[12px] break-all text-muted-foreground">
            {formatDay(analysis.createdAt)} · {analysis.model}
          </p>
        </div>
      )}
      <div className="flex flex-wrap items-center gap-2">
        <Button
          variant="outline"
          size="sm"
          disabled={running !== null}
          onClick={() => run("free")}
        >
          {running === "free" ? "Analyzing" : analysis ? "Analyze again" : "Analyze"}
        </Button>
        {HAS_LOCAL_CLAUDE && (
          <Button
            variant="ghost"
            size="sm"
            disabled={running !== null}
            onClick={() => run("claude")}
          >
            {running === "claude" ? "Asking your Claude" : "Use my Claude"}
          </Button>
        )}
      </div>
      <p role="status" className="sr-only">
        {running && "Analyzing the lead"}
      </p>
      {error && (
        <p role="alert" className={`${ERROR_TEXT} mt-2`}>
          {error}
        </p>
      )}
    </>
  );
}
