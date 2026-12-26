import { generateText, streamText } from "ai";
import { MockLanguageModelV4 } from "ai/test";
import { describe, expect, it, vi } from "vitest";
import { withFallback } from "../lib/aiModels";

const usage = {
  inputTokens: { total: 1, noCache: 1, cacheRead: 0, cacheWrite: 0 },
  outputTokens: { total: 1, text: 1, reasoning: 0 },
};
const finishReason = { unified: "stop", raw: "stop" } as const;

function answering(text: string) {
  return new MockLanguageModelV4({
    doGenerate: async () => ({
      content: [{ type: "text", text }],
      finishReason,
      usage,
      warnings: [],
    }),
    doStream: async () => ({
      stream: new ReadableStream({
        start(controller) {
          controller.enqueue({ type: "stream-start", warnings: [] });
          controller.enqueue({ type: "text-start", id: "1" });
          controller.enqueue({ type: "text-delta", id: "1", delta: text });
          controller.enqueue({ type: "text-end", id: "1" });
          controller.enqueue({ type: "finish", finishReason, usage });
          controller.close();
        },
      }),
    }),
  });
}

function failing() {
  const fail = async () => {
    throw new Error("model is gone");
  };
  return new MockLanguageModelV4({ doGenerate: fail, doStream: fail });
}

describe("model fallback", () => {
  it("answers from the chosen model when it works", async () => {
    const backup = answering("backup");
    const model = withFallback(answering("chosen"), backup);
    expect((await generateText({ model, prompt: "Hi" })).text).toBe("chosen");
    expect(backup.doGenerateCalls).toHaveLength(0);
  });

  it("answers from the backup when the chosen model fails", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const model = withFallback(failing(), answering("backup"));
    expect((await generateText({ model, prompt: "Hi" })).text).toBe("backup");
    expect(await streamText({ model, prompt: "Hi" }).text).toBe("backup");
    warn.mockRestore();
  });
});
