import { describe, expect, it } from "vitest";
import { prepareLeadImport } from "../leadCsv";

// Made-up leads only: this repo is public.
const HEADER =
  "name,email,phone,fit_score,category,website,address,reason,first_line,contact_route,source,post_url,author,service";

function file(rows: string[], name = "leads.csv", header = HEADER) {
  return { name, text: [header, ...rows].join("\r\n") };
}

describe("prepareLeadImport", () => {
  it("maps every column to its lead field", () => {
    const result = prepareLeadImport([
      file([
        "Bright Smile,Hello@BrightSmile.example,+353 1 555 0100,8,Dental clinic,https://brightsmile.example,12 Harbour Road,No online booking,Saw your clinic.,email,maps,https://maps.example/1,Pat Example,AI agents",
      ]),
    ]);
    expect(result.problems).toEqual([]);
    expect(result.leads).toEqual([
      {
        file: "leads.csv",
        row: 2,
        lead: {
          name: "Bright Smile",
          email: "hello@brightsmile.example",
          phone: "+353 1 555 0100",
          fitScore: 8,
          category: "Dental clinic",
          website: "https://brightsmile.example",
          address: "12 Harbour Road",
          reason: "No online booking",
          firstLine: "Saw your clinic.",
          contactRoute: "email",
          foundOn: "maps",
          postUrl: "https://maps.example/1",
          author: "Pat Example",
          service: "AI agents",
        },
      },
    ]);
  });

  it("ignores the hidden marker at the start of the file", () => {
    const { leads } = prepareLeadImport([
      { name: "a.csv", text: "\uFEFFname,email\nPat,pat@a.example" },
    ]);
    expect(leads[0].lead).toEqual({ name: "Pat", email: "pat@a.example" });
  });

  it("handles quotes, commas and line breaks inside a cell", () => {
    const { leads } = prepareLeadImport([
      {
        name: "a.csv",
        text: 'name,email,reason\n"Smith, ""Bo"" & Co",bo@a.example,"Line one\nLine two"\nPat,pat@a.example,Plain\n',
      },
    ]);
    expect(leads.map((l) => [l.row, l.lead.name, l.lead.reason])).toEqual([
      [2, 'Smith, "Bo" & Co', "Line one\nLine two"],
      [3, "Pat", "Plain"],
    ]);
  });

  it("leaves out empty cells and skips blank lines", () => {
    const { leads, problems } = prepareLeadImport([
      { name: "a.csv", text: "name,email,phone\n\nPat,pat@a.example,\n\n" },
    ]);
    expect(problems).toEqual([]);
    expect(leads).toEqual([
      {
        file: "a.csv",
        row: 3,
        lead: { name: "Pat", email: "pat@a.example" },
      },
    ]);
  });

  it.each([
    ["Pat,,8,maps", "No email address"],
    ["Pat,not-an-email,8,maps", "Email address is not valid"],
    ["Pat,pat@a.example,high,maps", "Fit score must be a number"],
    ["Pat,pat@a.example,8,yelp", 'Source must be "maps" or "hn"'],
    ["Pat,pat@a.example,8", "Has 3 columns instead of 4"],
    [`${"x".repeat(201)},pat@a.example,8,maps`, "Name is too long"],
  ])("lists a bad row with its number and reason: %s", (row, reason) => {
    const { leads, problems } = prepareLeadImport([
      file(["Ok,ok@a.example,7,hn", row], "a.csv", "name,email,fit_score,source"),
    ]);
    expect(leads.map((l) => l.lead.email)).toEqual(["ok@a.example"]);
    expect(problems).toEqual([{ file: "a.csv", row: 3, reason }]);
  });

  it("reports a repeated email, even in another file", () => {
    const { leads, problems } = prepareLeadImport([
      file(["Pat,pat@a.example"], "a.csv", "name,email"),
      file(["Patricia,PAT@a.example"], "b.csv", "name,email"),
    ]);
    expect(leads).toHaveLength(1);
    expect(problems).toEqual([
      { file: "b.csv", row: 2, reason: "Same email as row 2 of a.csv" },
    ]);
  });

  it("reports a file without an email column, or without rows", () => {
    const { leads, problems } = prepareLeadImport([
      { name: "a.csv", text: "name,phone\nPat,123" },
      { name: "b.csv", text: "" },
      { name: "c.csv", text: "name,email\n" },
    ]);
    expect(leads).toEqual([]);
    expect(problems).toEqual([
      { file: "a.csv", row: 1, reason: "No email column" },
      { file: "b.csv", row: 1, reason: "The file is empty" },
      { file: "c.csv", row: 1, reason: "The file has no leads" },
    ]);
  });

  it("reports a quote that is never closed", () => {
    const { problems } = prepareLeadImport([
      { name: "a.csv", text: 'name,email\nPat,pat@a.example\n"Bo,bo@a.example\nCy,cy@a.example' },
    ]);
    expect(problems).toEqual([
      { file: "a.csv", row: 3, reason: "A quote is opened but never closed" },
    ]);
  });
});
