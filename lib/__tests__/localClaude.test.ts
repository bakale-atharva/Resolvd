// @vitest-environment node
import { describe, expect, it } from "vitest";
import { isLocalRequest, runLocalClaude } from "../localClaude";

/** Stands in for Claude, so tests never contact the real one. */
const stub = (script: string) => [process.execPath, "-e", script, "--"] as const;

describe("local Claude", () => {
  it("sends the prompt on standard input and returns the answer", async () => {
    const echo = 'process.stdin.on("data", (d) => process.stdout.write("got " + d))';
    expect(await runLocalClaude("a & b", { command: stub(echo) })).toBe("got a & b");
  });

  it("runs without tools or an API key", async () => {
    process.env.ANTHROPIC_API_KEY = "made-up";
    const show =
      "process.stdout.write(JSON.stringify([process.argv.slice(1), process.env.ANTHROPIC_API_KEY ?? null]))";
    const [args, key] = JSON.parse(
      await runLocalClaude("Hi", { command: stub(show) }),
    );
    delete process.env.ANTHROPIC_API_KEY;
    expect(args[args.indexOf("--tools") + 1]).toBe("");
    expect(args).toContain("--strict-mcp-config");
    expect(key).toBeNull();
  });

  it("fails when Claude fails, is missing or takes too long", async () => {
    await expect(
      runLocalClaude("Hi", { command: stub("process.exit(1)") }),
    ).rejects.toThrow();
    await expect(
      runLocalClaude("Hi", { command: ["no-such-program-here"] }),
    ).rejects.toThrow();
    await expect(
      runLocalClaude("Hi", {
        command: stub("setTimeout(() => {}, 5000)"),
        timeoutMs: 100,
      }),
    ).rejects.toThrow();
  });

  it("only accepts requests from the app's own page on this computer", () => {
    const request = (host: string, origin?: string) =>
      new Request("http://localhost:3000/api/local-claude", {
        method: "POST",
        headers: { host, ...(origin ? { origin } : {}) },
      });
    expect(isLocalRequest(request("localhost:3000", "http://localhost:3000"))).toBe(true);
    expect(isLocalRequest(request("localhost:3000", "https://evil.example"))).toBe(false);
    expect(isLocalRequest(request("localhost:3000"))).toBe(false);
    expect(isLocalRequest(request("evil.example", "http://evil.example"))).toBe(false);
    expect(isLocalRequest(request("192.168.1.5:3000", "http://192.168.1.5:3000"))).toBe(false);
  });
});
