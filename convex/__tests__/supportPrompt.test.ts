import { describe, expect, test } from "vitest";
import { buildSystemInstructions } from "../agent";

describe("support assistant instructions", () => {
  test("forbid guessing when nothing was found", () => {
    const text = buildSystemInstructions({
      workspaceName: "Acme",
      contextBlocks: [],
    });
    expect(text).toContain("You have no information about Acme");
    expect(text).toMatch(/do not .*steps, code, links/i);
  });

  test("give the articles when some were found", () => {
    const text = buildSystemInstructions({
      workspaceName: "Acme",
      contextBlocks: ["[1] Setup\nPaste the script."],
    });
    expect(text).toContain("Paste the script.");
    expect(text).not.toContain("You have no information about");
  });
});
