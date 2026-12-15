import {
  cvFileName,
  cvToJson,
  cvToMarkdown,
  cvToText,
  languageName,
  type CvDocument,
  type CvFileExtension,
} from "@cv-guider/core";
import { useId, useState } from "react";
import { downloadFile } from "../../files.ts";
import { Button } from "../../ui/Button.tsx";

const FORMATS: {
  label: string;
  extension: CvFileExtension;
  type: string;
  render: (cv: CvDocument) => string;
}[] = [
  {
    label: "Markdown",
    extension: "md",
    type: "text/markdown;charset=utf-8",
    render: cvToMarkdown,
  },
  {
    label: "Plain text",
    extension: "txt",
    type: "text/plain;charset=utf-8",
    render: cvToText,
  },
  {
    label: "JSON",
    extension: "json",
    type: "application/json",
    render: cvToJson,
  },
];

export function CvPreview({ cv }: { cv: CvDocument }) {
  const downloadId = useId();
  const previewId = useId();
  // the text last copied, so "Copied" goes away once the CV changes
  const [copied, setCopied] = useState<string | null>(null);
  const [copyFailed, setCopyFailed] = useState(false);
  const text = cvToText(cv);
  const fileName = (extension: CvFileExtension) =>
    cvFileName(cv.name, languageName(cv.language), extension);

  async function copy() {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(text);
      setCopyFailed(false);
    } catch {
      setCopied(null);
      setCopyFailed(true);
    }
  }

  return (
    <aside
      aria-labelledby={previewId}
      className="flex flex-col gap-4 lg:sticky lg:top-4 lg:max-h-[calc(100dvh-2rem)] lg:w-[26rem] lg:shrink-0 lg:overflow-y-auto"
    >
      <div role="group" aria-labelledby={downloadId}>
        <h2
          id={downloadId}
          className="text-sm font-semibold tracking-wide text-stone-600 uppercase"
        >
          Download
        </h2>
        <div className="mt-2 flex flex-wrap gap-2">
          {FORMATS.map(({ label, extension, type, render }) => (
            <Button
              key={extension}
              onClick={() => {
                downloadFile(fileName(extension), render(cv), type);
              }}
            >
              {label}
            </Button>
          ))}
          <Button
            variant="quiet"
            onClick={() => {
              void copy();
            }}
          >
            Copy as plain text
          </Button>
        </div>
        <p className="mt-1 text-xs text-stone-500">
          Saved as {fileName("md")} and so on. Plain text suits application
          forms; JSON is for other tools.
        </p>
        <p role="status" className="mt-1 text-xs font-medium text-stone-700">
          {copyFailed
            ? "This browser didn't allow copying. Select the preview text instead."
            : copied === text && "Copied."}
        </p>
      </div>
      <div>
        <h2
          id={previewId}
          className="text-sm font-semibold tracking-wide text-stone-600 uppercase"
        >
          Preview
        </h2>
        <p className="mt-1 text-xs text-stone-500">As plain text.</p>
        <pre className="mt-2 rounded-lg border border-stone-200 bg-white p-4 font-mono text-xs leading-relaxed break-words whitespace-pre-wrap text-stone-800">
          {text.trim() === "" ? "Nothing to show yet." : text}
        </pre>
      </div>
    </aside>
  );
}
