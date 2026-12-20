import {
  cvFileName,
  cvToJson,
  cvToMarkdown,
  cvToText,
  languageName,
  type CvDocument,
  type CvFileExtension,
  type CvPreferences,
} from "@cv-guider/core";
import { useId, useState } from "react";
import { downloadFile } from "../../files.ts";
import { Button } from "../../ui/Button.tsx";
import { Notice } from "../../ui/Notice.tsx";
import { useIsWide } from "../../ui/use-is-wide.ts";
import { panelId, tabId, type CvTab } from "./use-cv-tab.ts";
import { renderPdf, usePdfPreview } from "./use-pdf.ts";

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

type View = "pdf" | "text";

const VIEWS: { value: View; label: string }[] = [
  { value: "pdf", label: "PDF" },
  { value: "text", label: "Plain text" },
];

type DownloadNotice =
  | { kind: "copied"; text: string }
  | { kind: "copy-failed" }
  | { kind: "preparing" }
  | { kind: "pdf-failed" };

// Below this, Chrome's PDF toolbar makes the whole viewer scroll sideways. It needs 515 px
// at least, and about 585 with the buttons a signed-in Chrome adds.
const TOOLBAR_WIDTH = 600;

const headingClass =
  "text-sm font-semibold tracking-wide text-stone-600 uppercase";

const frameClass =
  "h-[80dvh] w-full rounded-lg border border-stone-200 bg-stone-100 lg:h-auto lg:flex-1";

interface PdfPanelProps {
  preview: ReturnType<typeof usePdfPreview>;
  toolbar: boolean;
}

function PdfPanel({ preview, toolbar }: PdfPanelProps) {
  if (preview.failed) {
    return (
      <p role="status" className="text-sm text-stone-600">
        The PDF couldn't be made. The plain text preview still works.
      </p>
    );
  }
  if (preview.pdf === null) {
    return (
      <p
        role="status"
        className={`${frameClass} grid place-items-center text-sm text-stone-600`}
      >
        Making the PDF…
      </p>
    );
  }
  return (
    <>
      {/* navpanes=0 keeps Chrome's thumbnail sidebar from taking half the frame. The
          viewer reads these only when it loads, hence the key. */}
      <iframe
        key={String(toolbar)}
        title="PDF preview"
        src={`${preview.pdf.url}#navpanes=0${toolbar ? "" : "&toolbar=0"}`}
        className={frameClass}
      />
      <p className="flex justify-between gap-2 text-xs text-stone-500">
        <span>{!preview.current && "Updating…"}</span>
        <a
          href={preview.pdf.url}
          target="_blank"
          rel="noopener"
          className="text-accent-800 hover:underline"
        >
          Open in a new tab
        </a>
      </p>
    </>
  );
}

const MAX_PAGES: Record<CvPreferences["length"], number> = {
  "one-page": 1,
  "two-pages": 2,
  auto: Infinity,
};

interface CvPreviewProps {
  cv: CvDocument;
  length: CvPreferences["length"];
  // how many things in its texts are for the person to check
  checks: number;
  // the open tab where the preview is one of them, and nothing where it's always in view
  tab: CvTab | undefined;
}

export function CvPreview({ cv, length, checks, tab }: CvPreviewProps) {
  // Android Chrome, for one, can only download a PDF
  const canShowPdf = navigator.pdfViewerEnabled;
  const downloadId = useId();
  const previewId = useId();
  const viewName = useId();
  const [previewRef, fitsToolbar] = useIsWide<HTMLDivElement>(TOOLBAR_WIDTH);
  const [view, setView] = useState<View>(canShowPdf ? "pdf" : "text");
  const preview = usePdfPreview(cv, view === "pdf" && canShowPdf);
  const pages = preview.pdf?.pages ?? 0;
  const [notice, setNotice] = useState<DownloadNotice | null>(null);
  const text = cvToText(cv);
  const fileName = (extension: CvFileExtension) =>
    cvFileName(cv.name, languageName(cv.language), extension);

  async function downloadPdf() {
    setNotice({ kind: "preparing" });
    try {
      const blob =
        preview.pdf !== null && preview.current
          ? preview.pdf.blob
          : await renderPdf(cv);
      downloadFile(fileName("pdf"), blob, "application/pdf");
      setNotice(null);
    } catch (error) {
      console.error(error);
      setNotice({ kind: "pdf-failed" });
    }
  }

  async function copy() {
    try {
      await navigator.clipboard.writeText(text);
      setNotice({ kind: "copied", text });
    } catch {
      setNotice({ kind: "copy-failed" });
    }
  }

  return (
    // 6rem is the header and the page's padding, so all of it shows before any scrolling
    <div
      id={panelId("preview")}
      role={tab === undefined ? "complementary" : "tabpanel"}
      aria-labelledby={tab === undefined ? previewId : tabId("preview")}
      hidden={tab !== undefined && tab !== "preview"}
      className="flex flex-col gap-4 max-lg:pt-4 lg:sticky lg:top-4 lg:h-[calc(100dvh-6rem)] lg:min-w-0 lg:flex-1 xl:flex-[1.08]"
    >
      <div role="group" aria-labelledby={downloadId}>
        <h2 id={downloadId} className={headingClass}>
          Download
        </h2>
        {checks > 0 && (
          <p className="mt-2 text-sm text-amber-900">
            {checks === 1 ? "1 thing" : `${String(checks)} things`} to check
            before you send it, marked where{" "}
            {checks === 1 ? "it is" : "they are"}.
          </p>
        )}
        <div className="mt-2 flex flex-wrap gap-2">
          <Button
            onClick={() => {
              void downloadPdf();
            }}
          >
            PDF
          </Button>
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
          Saved as {fileName("pdf")} and so on. Plain text suits application
          forms; JSON is for other tools.
        </p>
        <p role="status" className="mt-1 text-xs font-medium text-stone-700">
          {notice?.kind === "copied" && notice.text === text && "Copied."}
          {notice?.kind === "copy-failed" &&
            "This browser didn't allow copying. Select the text in the plain text preview instead."}
          {notice?.kind === "preparing" && "Making the PDF…"}
          {notice?.kind === "pdf-failed" &&
            "The PDF couldn't be made. Try again, or download another format."}
        </p>
      </div>
      <div ref={previewRef} className="flex min-h-0 flex-1 flex-col gap-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 id={previewId} className={headingClass}>
            Preview
          </h2>
          <fieldset className="flex rounded-md border border-stone-300 bg-white p-0.5 text-sm">
            <legend className="sr-only">Show the preview as</legend>
            {VIEWS.map(({ value, label }) => (
              <label
                key={value}
                className="rounded px-2.5 py-0.5 text-stone-700 has-checked:bg-stone-800 has-checked:text-white has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-accent-700"
              >
                <input
                  type="radio"
                  name={viewName}
                  value={value}
                  checked={view === value}
                  onChange={() => {
                    setView(value);
                  }}
                  className="sr-only"
                />
                {label}
              </label>
            ))}
          </fieldset>
        </div>
        {view === "pdf" && pages > MAX_PAGES[length] && (
          <Notice tone="warning">
            This CV runs to {pages} pages, and it's set to{" "}
            {MAX_PAGES[length] === 1 ? "one" : MAX_PAGES[length]}. Leave out or
            shorten what matters least for the role.
          </Notice>
        )}
        {view === "text" ? (
          <pre className="min-h-0 overflow-y-auto rounded-lg border border-stone-200 bg-white p-4 font-mono text-xs leading-relaxed break-words whitespace-pre-wrap text-stone-800">
            {text.trim() === "" ? "Nothing to show yet." : text}
          </pre>
        ) : canShowPdf ? (
          <PdfPanel preview={preview} toolbar={fitsToolbar} />
        ) : (
          <p className="text-sm text-stone-600">
            This browser can't show a PDF inside the page. Download it to see
            it.
          </p>
        )}
      </div>
    </div>
  );
}
