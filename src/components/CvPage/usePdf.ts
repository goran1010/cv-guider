import { useEffect, useState } from "react";
import type { CvDocument } from "../../core/index.ts";
import { pdfPageCount } from "../CvPdf/utils/pageCount.ts";

// long enough to skip the renders between keystrokes
const SETTLE_MS = 500;

export async function renderPdf(cv: CvDocument): Promise<Blob> {
  const { renderCvPdf } = await import("../CvPdf/utils/render.tsx");
  return renderCvPdf(cv);
}

export interface RenderedPdf {
  // the CV it was made from, as JSON: a CV object can change identity without
  // changing, and the JSON export leaves out the photo
  source: string;
  version: string;
  blob: Blob;
  url: string;
  pages: number | undefined;
}

async function renderCounted(cv: CvDocument) {
  const blob = await renderPdf(cv);
  return { blob, pages: await pdfPageCount(blob) };
}

// While enabled, renders the CV to a PDF once edits settle. The last PDF of the same
// version stays available while the next one renders.
export function usePdfPreview(
  cv: CvDocument,
  version: string,
  enabled: boolean,
) {
  const source = JSON.stringify(cv);
  const [latest, setLatest] = useState<RenderedPdf | null>(null);
  const pdf = latest?.version === version ? latest : null;
  const [failed, setFailed] = useState<string | null>(null);
  const current = pdf?.source === source;
  const first = pdf === null;

  useEffect(() => {
    if (!enabled || current || failed === source) return;
    let cancelled = false;
    const timer = setTimeout(
      () => {
        renderCounted(cv).then(
          ({ blob, pages }) => {
            if (cancelled) return;
            setLatest({
              source,
              version,
              blob,
              pages,
              url: URL.createObjectURL(blob),
            });
          },
          (error: unknown) => {
            console.error(error);
            if (!cancelled) setFailed(source);
          },
        );
      },
      first ? 0 : SETTLE_MS,
    );
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [cv, source, version, enabled, current, failed, first]);

  useEffect(() => {
    if (latest === null) return;
    const { url } = latest;
    return () => {
      URL.revokeObjectURL(url);
    };
  }, [latest]);

  return { pdf, current, failed: failed === source };
}
