import type { FunctionArgs } from "convex/server";
import type { api } from "@/convex/_generated/api";
import {
  findImportProblem,
  type LeadTextField,
} from "../convex/lib/leadRules";

export type ImportLead = FunctionArgs<
  typeof api.leads.importLeads
>["rows"][number];

export interface PreparedLead {
  file: string;
  /** Row as a spreadsheet numbers it: the header is row 1. */
  row: number;
  lead: ImportLead;
}

export interface ImportProblem {
  file: string;
  row: number;
  reason: string;
}

const TEXT_COLUMNS: Record<string, LeadTextField> = {
  name: "name",
  email: "email",
  phone: "phone",
  category: "category",
  website: "website",
  address: "address",
  reason: "reason",
  first_line: "firstLine",
  contact_route: "contactRoute",
  post_url: "postUrl",
  author: "author",
  service: "service",
};

/** Splits CSV text into records per RFC 4180. */
function parseCsv(text: string): { records: string[][]; unclosedAt?: number } {
  const records: string[][] = [];
  let record: string[] = [];
  let cell = "";
  let quoted = false;

  for (let i = 0; i < text.length; i++) {
    const char = text[i];
    if (quoted) {
      if (char !== '"') {
        cell += char;
      } else if (text[i + 1] === '"') {
        cell += '"';
        i++;
      } else {
        quoted = false;
      }
    } else if (char === '"' && cell === "") {
      quoted = true;
    } else if (char === ",") {
      record.push(cell);
      cell = "";
    } else if (char === "\n" || char === "\r") {
      if (char === "\r" && text[i + 1] === "\n") i++;
      records.push([...record, cell]);
      record = [];
      cell = "";
    } else {
      cell += char;
    }
  }

  if (quoted) return { records, unclosedAt: records.length + 1 };
  if (cell !== "" || record.length > 0) records.push([...record, cell]);
  return { records };
}

function readLead(
  headers: string[],
  cells: string[],
): { lead: ImportLead } | { reason: string } {
  if (cells.length !== headers.length) {
    return {
      reason: `Has ${cells.length} column${cells.length === 1 ? "" : "s"} instead of ${headers.length}`,
    };
  }
  const lead: ImportLead = {};
  for (const [i, header] of headers.entries()) {
    const value = cells[i].trim();
    if (!value) continue;
    if (header === "fit_score") {
      lead.fitScore = Number(value);
    } else if (header === "source") {
      if (value !== "maps" && value !== "hn") {
        return { reason: 'Source must be "maps" or "hn"' };
      }
      lead.foundOn = value;
    } else if (Object.hasOwn(TEXT_COLUMNS, header)) {
      const field = TEXT_COLUMNS[header];
      lead[field] = field === "email" ? value.toLowerCase() : value;
    }
  }
  const reason = findImportProblem(lead);
  return reason ? { reason } : { lead };
}

/** Reads lead CSV files into importable leads, listing every row left out. */
export function prepareLeadImport(files: { name: string; text: string }[]): {
  leads: PreparedLead[];
  problems: ImportProblem[];
} {
  const leads: PreparedLead[] = [];
  const problems: ImportProblem[] = [];
  const seen = new Map<string, PreparedLead>();

  for (const { name: file, text } of files) {
    const { records, unclosedAt } = parseCsv(text.replace(/^\uFEFF/, ""));
    const isBlank = (record: string[]) =>
      record.length === 1 && record[0].trim() === "";

    if (unclosedAt === undefined && records.every(isBlank)) {
      problems.push({ file, row: 1, reason: "The file is empty" });
      continue;
    }
    const headers = (records[0] ?? []).map((h) => h.trim().toLowerCase());
    if (records.length > 0 && !headers.includes("email")) {
      problems.push({ file, row: 1, reason: "No email column" });
      continue;
    }

    let rowCount = 0;
    for (const [index, cells] of records.entries()) {
      if (index === 0 || isBlank(cells)) continue;
      rowCount++;
      const row = index + 1;
      const result = readLead(headers, cells);
      if ("reason" in result) {
        problems.push({ file, row, reason: result.reason });
        continue;
      }
      const email = result.lead.email!;
      const first = seen.get(email);
      if (first) {
        problems.push({
          file,
          row,
          reason: `Same email as row ${first.row} of ${first.file}`,
        });
        continue;
      }
      const prepared = { file, row, lead: result.lead };
      seen.set(email, prepared);
      leads.push(prepared);
    }

    if (unclosedAt !== undefined) {
      problems.push({
        file,
        row: unclosedAt,
        reason: "A quote is opened but never closed",
      });
    } else if (rowCount === 0) {
      problems.push({ file, row: 1, reason: "The file has no leads" });
    }
  }

  return { leads, problems };
}
