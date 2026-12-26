import { auth } from "@clerk/nextjs/server";
import { isLocalRequest, runLocalClaude } from "@/lib/localClaude";

const MAX_PROMPT_LENGTH = 50_000;

/**
 * Passes a prompt to the Claude Code on this computer. Only exists while the
 * app runs locally with `next dev`, and only runs when someone asks for it.
 */
export async function POST(request: Request) {
  if (process.env.NODE_ENV !== "development" || !isLocalRequest(request)) {
    return new Response(null, { status: 404 });
  }
  const { userId } = await auth();
  if (!userId) return new Response(null, { status: 401 });

  const body: unknown = await request.json().catch(() => null);
  const prompt =
    typeof body === "object" && body !== null && "prompt" in body
      ? body.prompt
      : null;
  if (typeof prompt !== "string" || !prompt || prompt.length > MAX_PROMPT_LENGTH) {
    return new Response(null, { status: 400 });
  }

  try {
    return Response.json({ answer: await runLocalClaude(prompt) });
  } catch (error) {
    console.error("Local Claude failed:", error);
    return new Response(null, { status: 502 });
  }
}
