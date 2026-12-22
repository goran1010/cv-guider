import { useId, useState } from "react";
import {
  cvFileName,
  cvToJson,
  cvToMarkdown,
  cvToText,
  languageName,
  type CvDocument,
  type CvFileExtension,
  type CvPreferences,
} from "../../core/index.ts";
import { downloadFile } from "../../utils/files.ts";
import { Button } from "../sharedComponents/Button.tsx";
import { Notice } from "../sharedComponents/Notice.tsx";
import { Segments } from "../sharedComponents/Segments.tsx";
import { useIsWide } from "../../customHooks/useIsWide.ts";
import { SuggestionDecision, type DecisionProps } from "./SuggestionCard.tsx";
import { panelId, tabId, type CvTab } from "./useCvTab.ts";
import { renderPdf, usePdfPreview } from "./usePdf.ts";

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
  | { kind: "pdf-failed" }
  | { kind: "preparing-word" }
  | { kind: "word-failed" };

const WORD_TYPE =
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document";

// Below this, Chrome's PDF toolbar makes the whole viewer scroll sideways. It needs 515 px
// at least, and about 585 with the buttons a signed-in Chrome adds.
const TOOLBAR_WIDTH = 600;

const headingClass =
  "text-sm font-semibold tracking-wide text-stone-600 uppercase";

const frameColor = (isSuggestion: boolean) =>
  isSuggestion
    ? "border-indigo-700 ring-1 ring-indigo-700"
    : "border-stone-200";

interface PdfPanelProps {
  preview: ReturnType<typeof usePdfPreview>;
  toolbar: boolean;
  isSuggestion: boolean;
}

function PdfPanel({ preview, toolbar, isSuggestion }: PdfPanelProps) {
  const frameClass = `h-[80dvh] w-full rounded-lg border bg-stone-100 lg:h-auto lg:flex-1 ${frameColor(isSuggestion)}`;
  if (preview.failed) {
    return (
      <p role="status" className="text-sm text-stone-600">
        The PDF couldn't be made. Reload the page to try again; the plain text
        preview still works.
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
  // while the AI's version waits for a decision
  suggestion:
    | {
        isShown: boolean;
        onShow: (isShown: boolean) => void;
        // while it can't be made beside the preview
        decision: DecisionProps | undefined;
      }
    | undefined;
  // a made-up person's CV, which is only to look at
  isExample?: boolean;
}

const VERSIONS = [
  { value: "own", label: "Your CV" },
  { value: "suggestion", label: "The AI's version" },
] as const;

export function CvPreview({
  cv,
  length,
  checks,
  tab,
  suggestion,
  isExample = false,
}: CvPreviewProps) {
  const isSuggestion = suggestion?.isShown === true;
  // Android Chrome, for one, can only download a PDF
  const canShowPdf = navigator.pdfViewerEnabled;
  const downloadId = useId();
  const previewId = useId();
  const [previewRef, fitsToolbar] = useIsWide<HTMLDivElement>(TOOLBAR_WIDTH);
  const [view, setView] = useState<View>(canShowPdf ? "pdf" : "text");
  const preview = usePdfPreview(
    cv,
    isSuggestion ? "suggestion" : "own",
    view === "pdf" && canShowPdf,
  );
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

  async function downloadWord() {
    setNotice({ kind: "preparing-word" });
    try {
      const { renderCvDocx } = await import("../CvDocx/cvDocx.ts");
      downloadFile(fileName("docx"), await renderCvDocx(cv), WORD_TYPE);
      setNotice(null);
    } catch (error) {
      console.error(error);
      setNotice({ kind: "word-failed" });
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
      {suggestion !== undefined && (
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2 rounded-lg border border-indigo-200 bg-indigo-50 p-3 text-sm text-indigo-950">
          <Segments
            legend="Which version to show"
            options={VERSIONS}
            value={isSuggestion ? "suggestion" : "own"}
            onChange={(version) => {
              suggestion.onShow(version === "suggestion");
            }}
          />
          <p className="min-w-40 flex-1">
            {isSuggestion
              ? "The AI's suggestion. Your CV hasn't changed."
              : "Your CV as it is. The AI's version is waiting."}
          </p>
          {isSuggestion && suggestion.decision !== undefined && (
            <div className="flex flex-wrap gap-2">
              <SuggestionDecision {...suggestion.decision} />
            </div>
          )}
        </div>
      )}
      <div
        role="group"
        aria-labelledby={downloadId}
        hidden={isSuggestion || isExample}
      >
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
          <Button
            onClick={() => {
              void downloadWord();
            }}
          >
            Word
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
          Saved as {fileName("pdf")} and so on. Send the PDF unless a form asks
          for Word; the Word file has real headings and lists, which screen
          readers use. Plain text suits application forms; JSON is for other
          tools.
        </p>
        <p role="status" className="mt-1 text-xs font-medium text-stone-700">
          {notice?.kind === "copied" && notice.text === text && "Copied."}
          {notice?.kind === "copy-failed" &&
            "This browser didn't allow copying. Select the text in the plain text preview instead."}
          {notice?.kind === "preparing" && "Making the PDF…"}
          {notice?.kind === "pdf-failed" &&
            "The PDF couldn't be made. Reload the page and try again, or download another format."}
          {notice?.kind === "preparing-word" && "Making the Word file…"}
          {notice?.kind === "word-failed" &&
            "The Word file couldn't be made. Reload the page and try again, or download another format."}
        </p>
      </div>
      <div ref={previewRef} className="flex min-h-0 flex-1 flex-col gap-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 id={previewId} className={headingClass}>
            {isSuggestion ? "Preview: the AI's version" : "Preview"}
          </h2>
          <Segments
            legend="Show the preview as"
            options={VIEWS}
            value={view}
            onChange={setView}
          />
        </div>
        {view === "pdf" && pages > MAX_PAGES[length] && (
          <Notice tone="warning">
            This CV runs to {pages} pages, and it's set to{" "}
            {MAX_PAGES[length] === 1 ? "one" : MAX_PAGES[length]}. Leave out or
            shorten what matters least for the role.
          </Notice>
        )}
        {view === "text" ? (
          // it scrolls, so the keyboard has to be able to reach it
          <pre
            tabIndex={0}
            role="region"
            aria-label="Plain text preview"
            className={`min-h-0 overflow-y-auto rounded-lg border bg-white p-4 font-mono text-xs leading-relaxed break-words whitespace-pre-wrap text-stone-800 ${frameColor(isSuggestion)}`}
          >
            {text.trim() === "" ? "Nothing to show yet." : text}
          </pre>
        ) : canShowPdf ? (
          <PdfPanel
            preview={preview}
            toolbar={fitsToolbar}
            isSuggestion={isSuggestion}
          />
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
