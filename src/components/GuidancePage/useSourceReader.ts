import { useRef, useState } from "react";
import { useAiTask, type AiTaskStatus } from "../../customHooks/useAiTask.ts";
import {
  analyzeResource,
  applyAnalysis,
  type AiSettings,
  type AnalyzeResourceResult,
  type PartRead,
  type Resource,
} from "../../core/index.ts";
import { useWorkspaceStore } from "../../customHooks/useWorkspace.ts";

export type ReadableSource = Resource & { content: string };

export function isReadable(resource: Resource): resource is ReadableSource {
  return resource.origin === "user" && resource.content !== undefined;
}

export interface SourceReader {
  isBusy: boolean;
  // what came out of the last one, for people who can't see the list appear
  announcement: string;
  statusOf: (resource: Resource) => AiTaskStatus;
  read: (resource: ReadableSource, settings: AiSettings) => void;
  cancel: () => void;
}

// Has the AI read one source at a time, which is also what fits Groq's free minute.
// Leaving the page stops it, and the source stays as it was.
export function useSourceReader(): SourceReader {
  const store = useWorkspaceStore();
  const [resourceId, setResourceId] = useState<string>();
  const [announcement, setAnnouncement] = useState("");
  // what a run had read before it failed or was cancelled, to go on from there
  const unfinished = useRef<{ text: string; read: readonly PartRead[] }>(null);
  const { status, run, cancel } = useAiTask((result: AnalyzeResourceResult) => {
    unfinished.current = null;
    store.update((workspace) => applyAnalysis(workspace, result));
    const { length } = result.guidelines;
    setAnnouncement(
      `The AI took ${String(length)} ${length === 1 ? "guideline" : "guidelines"} from ${result.resource.title}.`,
    );
  });

  return {
    isBusy: status.state === "running",
    announcement,
    statusOf: ({ id }) => (id === resourceId ? status : { state: "idle" }),
    read: (resource, settings) => {
      setResourceId(resource.id);
      setAnnouncement("");
      const text = resource.content;
      const read =
        unfinished.current?.text === text ? unfinished.current.read : [];
      void run(settings, (client, signal, onStep) =>
        analyzeResource(
          client,
          { resource, text },
          {
            signal,
            read,
            onPart: (progress) => {
              unfinished.current = { text, read: progress.read };
              onStep({ number: progress.read.length + 1, of: progress.parts });
            },
          },
        ),
      );
    },
    cancel,
  };
}
