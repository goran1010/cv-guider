import type { CvDocument } from "@cv-guider/core";
import { useEffect, useState } from "react";
import { pdfPageCount } from "../../pdf/page-count.ts";

// long enough to skip the renders between keystrokes
const SETTLE_MS = 500;

export async function renderPdf(cv: CvDocument): Promise<Blob> {
  const { renderCvPdf } = await import("../../pdf/render.tsx");
  return renderCvPdf(cv);
}

export interface RenderedPdf {
  // the CV it was made from, as JSON: a CV object can change identity without
  // changing, and the JSON export leaves out the photo
  source: string;
  blob: Blob;
  url: string;
  pages: number | undefined;
}

async function renderCounted(cv: CvDocument) {
  const blob = await renderPdf(cv);
  return { blob, pages: await pdfPageCount(blob) };
}

// While enabled, renders the CV to a PDF once edits settle. The last PDF stays
// available while the next one renders.
export function usePdfPreview(cv: CvDocument, enabled: boolean) {
  const source = JSON.stringify(cv);
  const [pdf, setPdf] = useState<RenderedPdf | null>(null);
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
            setPdf({ source, blob, pages, url: URL.createObjectURL(blob) });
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
  }, [cv, source, enabled, current, failed, first]);

  useEffect(() => {
    if (pdf === null) return;
    const { url } = pdf;
    return () => {
      URL.revokeObjectURL(url);
    };
  }, [pdf]);

  return { pdf, current, failed: failed === source };
}
