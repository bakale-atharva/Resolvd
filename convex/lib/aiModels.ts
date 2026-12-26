import { wrapLanguageModel } from "ai";

type Model = Parameters<typeof wrapLanguageModel>[0]["model"];

/**
 * A model that hands the request to `backup` when it can't start answering.
 * Free models are often rate-limited or withdrawn without notice.
 */
export function withFallback(model: Model, backup: Model) {
  const wrappedBackup = wrapLanguageModel({ model: backup, middleware: [] });
  const report = (error: unknown) =>
    console.warn(
      `AI model failed, trying ${wrappedBackup.modelId}:`,
      error instanceof Error ? error.message : error,
    );
  return wrapLanguageModel({
    model,
    middleware: {
      wrapGenerate: async ({ doGenerate, params }) => {
        try {
          return await doGenerate();
        } catch (error) {
          if (params.abortSignal?.aborted) throw error;
          report(error);
          return await wrappedBackup.doGenerate(params);
        }
      },
      wrapStream: async ({ doStream, params }) => {
        try {
          return await doStream();
        } catch (error) {
          if (params.abortSignal?.aborted) throw error;
          report(error);
          return await wrappedBackup.doStream(params);
        }
      },
    },
  });
}
