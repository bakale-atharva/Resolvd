import { spawn } from "node:child_process";
import { tmpdir } from "node:os";

const LOCAL_HOSTS = new Set(["localhost", "127.0.0.1"]);
const MAX_ANSWER_LENGTH = 100_000;

// Lead details can come from anyone, so Claude gets no tools to act with.
const ARGS = [
  "-p",
  "--safe-mode",
  "--tools",
  "",
  "--strict-mcp-config",
  "--no-session-persistence",
  "--output-format",
  "text",
  "--system-prompt",
  "You analyze sales leads. Follow the requested output format exactly.",
];

/** True for a request sent by the app's own page, opened on this computer. */
export function isLocalRequest(request: Request): boolean {
  const host = request.headers.get("host");
  const origin = request.headers.get("origin");
  if (!host || !origin) return false;
  try {
    const url = new URL(origin);
    return url.host === host && LOCAL_HOSTS.has(url.hostname);
  } catch {
    return false;
  }
}

/** Asks the Claude Code installed and signed in on this computer. */
export function runLocalClaude(
  prompt: string,
  {
    command = ["claude"],
    timeoutMs = 120_000,
  }: { command?: readonly string[]; timeoutMs?: number } = {},
): Promise<string> {
  const env = { ...process.env };
  // With a key set, Claude Code would bill it instead of the subscription.
  delete env.ANTHROPIC_API_KEY;
  delete env.ANTHROPIC_AUTH_TOKEN;

  return new Promise((resolve, reject) => {
    const child = spawn(command[0], [...command.slice(1), ...ARGS], {
      cwd: tmpdir(),
      env,
      stdio: ["pipe", "pipe", "ignore"],
      timeout: timeoutMs,
      windowsHide: true,
    });
    let answer = "";
    child.stdout.setEncoding("utf8");
    child.stdout.on("data", (chunk: string) => {
      answer += chunk;
      if (answer.length > MAX_ANSWER_LENGTH) child.kill();
    });
    child.on("error", reject);
    child.on("close", (code) => {
      if (code === 0) resolve(answer);
      else reject(new Error(`Claude stopped with code ${code}`));
    });
    // Claude may exit before reading everything; `close` reports that.
    child.stdin.on("error", () => {});
    child.stdin.end(prompt);
  });
}
