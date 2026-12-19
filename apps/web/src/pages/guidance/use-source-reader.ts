import {
  analyzeResource,
  applyAnalysis,
  type AiSettings,
  type AnalyzeResourceResult,
  type Resource,
} from "@cv-guider/core";
import { useState } from "react";
import { useAiTask, type AiTaskStatus } from "../../ai/use-ai-task.ts";
import { useWorkspaceStore } from "../../workspace/hooks.ts";

export type ReadableSource = Resource & { content: string };

export function isReadable(resource: Resource): resource is ReadableSource {
  return resource.origin === "user" && resource.content !== undefined;
}

export interface SourceReader {
  isBusy: boolean;
  statusOf: (resource: Resource) => AiTaskStatus;
  read: (resource: ReadableSource, settings: AiSettings) => void;
  cancel: () => void;
}

// Has the AI read one source at a time, which is also what fits Groq's free minute.
// Leaving the page stops it, and the source stays as it was.
export function useSourceReader(): SourceReader {
  const store = useWorkspaceStore();
  const [resourceId, setResourceId] = useState<string>();
  const { status, run, cancel } = useAiTask((result: AnalyzeResourceResult) => {
    store.update((workspace) => applyAnalysis(workspace, result));
  });

  return {
    isBusy: status.state === "running",
    statusOf: ({ id }) => (id === resourceId ? status : { state: "idle" }),
    read: (resource, settings) => {
      setResourceId(resource.id);
      void run(settings, (client, signal) =>
        analyzeResource(
          client,
          { resource, text: resource.content },
          { signal },
        ),
      );
    },
    cancel,
  };
}
