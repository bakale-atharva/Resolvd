"use client";

import { useMutation } from "convex/react";
import { ConvexError } from "convex/values";
import { useState } from "react";
import { padCount } from "@/components/datamatics/format";
import { Overlay } from "@/components/datamatics/Overlay";
import { ERROR_TEXT, HELP_TEXT } from "@/components/datamatics/styles";
import { TickBar } from "@/components/datamatics/TickBar";
import { Button } from "@/components/ui/button";
import { api } from "@/convex/_generated/api";
import { MAX_IMPORT_ROWS } from "@/convex/lib/leadRules";
import {
  prepareLeadImport,
  type ImportProblem,
  type PreparedLead,
} from "@/lib/leadCsv";

type Stage =
  | { step: "pick"; error?: string }
  | {
      step: "preview";
      fileCount: number;
      leads: PreparedLead[];
      problems: ImportProblem[];
      error?: string;
    }
  | { step: "importing"; done: number; total: number }
  | {
      step: "finished";
      created: number;
      updated: number;
      problems: ImportProblem[];
    };

function leadCount(count: number) {
  return `${count.toLocaleString("en-GB")} lead${count === 1 ? "" : "s"}`;
}

function countByService(leads: PreparedLead[]) {
  const counts = new Map<string, number>();
  for (const { lead } of leads) {
    const service = lead.service ?? "No service";
    counts.set(service, (counts.get(service) ?? 0) + 1);
  }
  return [...counts].sort(([a], [b]) => a.localeCompare(b));
}

function Problems({ problems }: { problems: ImportProblem[] }) {
  if (problems.length === 0) return null;
  return (
    <section className="border-t border-rule">
      <h3 className="signal-label px-5 pt-5 pb-3">
        <span className="text-foreground">Rows left out</span> /{" "}
        {padCount(problems.length)}
      </h3>
      <ul className="max-h-60 overflow-y-auto border-t border-border">
        {problems.map((problem) => (
          <li
            key={`${problem.file}-${problem.row}-${problem.reason}`}
            className="grid gap-x-4 border-b border-border px-5 py-2.5 sm:grid-cols-[200px_minmax(0,1fr)]"
          >
            <span className="data truncate text-[12px] leading-6 text-muted-foreground">
              {problem.file} · row {problem.row}
            </span>
            <span className="text-sm leading-6">{problem.reason}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}

function ImportLeads({
  onClose,
  onBusyChange,
}: {
  onClose: () => void;
  onBusyChange: (busy: boolean) => void;
}) {
  const importLeads = useMutation(api.leads.importLeads);
  const [stage, setStage] = useState<Stage>({ step: "pick" });

  async function readFiles(list: FileList) {
    try {
      const files = await Promise.all(
        Array.from(list, async (file) => ({
          name: file.name,
          text: await file.text(),
        })),
      );
      setStage({
        step: "preview",
        fileCount: files.length,
        ...prepareLeadImport(files),
      });
    } catch {
      setStage({
        step: "pick",
        error: "Couldn't read those files. Check they are CSV files and try again.",
      });
    }
  }

  async function runImport(preview: Extract<Stage, { step: "preview" }>) {
    const { leads } = preview;
    const problems = [...preview.problems];
    let created = 0;
    let updated = 0;
    let done = 0;
    onBusyChange(true);
    try {
      while (done < leads.length) {
        setStage({ step: "importing", done, total: leads.length });
        const batch = leads.slice(done, done + MAX_IMPORT_ROWS);
        const result = await importLeads({ rows: batch.map((l) => l.lead) });
        created += result.created;
        updated += result.updated;
        for (const { index, reason } of result.skipped) {
          problems.push({ file: batch[index].file, row: batch[index].row, reason });
        }
        done += batch.length;
      }
      setStage({ step: "finished", created, updated, problems });
    } catch (err) {
      const reason = err instanceof ConvexError ? ` ${String(err.data)}` : "";
      setStage({
        ...preview,
        error: `The import stopped after ${done} of ${leads.length} rows.${reason} Import again to finish: leads already saved are updated, not added twice.`,
      });
    } finally {
      onBusyChange(false);
    }
  }

  const picker = (label: string, primary: boolean) => (
    <label
      className={`relative inline-flex h-9 cursor-pointer items-center border px-3.5 text-sm font-medium transition-colors has-focus-visible:outline-1 has-focus-visible:outline-offset-2 has-focus-visible:outline-ring ${
        primary
          ? "border-transparent bg-primary text-primary-foreground hover:bg-primary/85"
          : "border-rule hover:border-foreground"
      }`}
    >
      {label}
      <input
        type="file"
        accept=".csv,text/csv"
        multiple
        className="sr-only"
        onChange={(event) => {
          if (event.target.files?.length) void readFiles(event.target.files);
          event.target.value = "";
        }}
      />
    </label>
  );

  if (stage.step === "pick") {
    return (
      <div className="p-5">
        <p className="text-sm leading-6">
          Pick one or more CSV files. You see what is in them before anything is
          saved.
        </p>
        <p className={`${HELP_TEXT} mt-2`}>
          Each row needs an email. Other columns Resolvd reads: name, phone,
          service, fit_score, category, website, address, reason, first_line,
          contact_route, source (maps or hn), post_url and author.
        </p>
        {stage.error && (
          <p role="alert" className={`${ERROR_TEXT} mt-3`}>
            {stage.error}
          </p>
        )}
        <div className="mt-5">{picker("Choose files", true)}</div>
      </div>
    );
  }

  if (stage.step === "importing") {
    return (
      <div className="p-5" role="status">
        <p className="text-sm leading-6">Importing. Keep this window open.</p>
        <div className="mt-4 flex items-center gap-4">
          <TickBar
            label="Rows imported"
            value={stage.done}
            max={stage.total}
          />
          <span className="data text-[12px]">
            {stage.done}/{stage.total}
          </span>
        </div>
      </div>
    );
  }

  if (stage.step === "finished") {
    return (
      <>
        <dl className="grid grid-cols-2 divide-x divide-rule" role="status">
          {[
            ["Added", stage.created],
            ["Updated", stage.updated],
          ].map(([label, count]) => (
            <div key={label} className="px-5 py-4">
              <dt className="signal-label">{label}</dt>
              <dd className="data mt-3 text-[28px] leading-none tracking-[-0.02em]">
                {count}
              </dd>
            </div>
          ))}
        </dl>
        <Problems problems={stage.problems} />
        <div className="flex justify-end border-t border-border px-5 py-3">
          <Button onClick={onClose}>See leads</Button>
        </div>
      </>
    );
  }

  return (
    <>
      <h3 className="signal-label px-5 pt-5 pb-3">
        <span className="text-foreground">Ready to import</span> /{" "}
        {padCount(stage.leads.length)}
      </h3>
      {stage.leads.length > 0 ? (
        <dl className="border-t border-border">
          {countByService(stage.leads).map(([service, count]) => (
            <div
              key={service}
              className="flex min-h-10 items-center justify-between gap-4 border-b border-border px-5 text-sm"
            >
              <dt className="min-w-0 truncate">{service}</dt>
              <dd className="data text-[12px]">{count}</dd>
            </div>
          ))}
        </dl>
      ) : (
        <p className="px-5 pb-5 text-sm leading-6 text-muted-foreground">
          No rows can be imported from{" "}
          {stage.fileCount === 1 ? "this file" : "these files"}.
        </p>
      )}
      {stage.leads.length > 0 && (
        <p className={`${HELP_TEXT} px-5 py-4`}>
          If a lead with the same email already exists, its details are updated.
          Its status, notes, source and date stay as they are.
        </p>
      )}
      <Problems problems={stage.problems} />
      {stage.error && (
        <p role="alert" className={`${ERROR_TEXT} px-5 py-3`}>
          {stage.error}
        </p>
      )}
      <div className="flex flex-wrap justify-end gap-2 border-t border-border px-5 py-3">
        {picker("Choose other files", false)}
        <Button
          disabled={stage.leads.length === 0}
          onClick={() => runImport(stage)}
        >
          Import {leadCount(stage.leads.length)}
        </Button>
      </div>
    </>
  );
}

export function ImportLeadsDialog({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const [busy, setBusy] = useState(false);
  return (
    <Overlay
      open={open}
      // Closing part-way would leave the user unsure what was saved.
      onOpenChange={(next) => !next && !busy && onClose()}
      title="Import leads"
    >
      <ImportLeads onClose={onClose} onBusyChange={setBusy} />
    </Overlay>
  );
}
