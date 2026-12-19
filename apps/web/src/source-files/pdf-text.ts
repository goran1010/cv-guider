import { getDocument, PDFWorker } from "pdfjs-dist/legacy/build/pdf.mjs";

export interface PdfText {
  text: string;
  pages: number;
}

type PdfDocument = Awaited<ReturnType<typeof getDocument>["promise"]>;

// Lines as they stand on the page, with a blank one where there's a gap between them.
async function pageText(
  document: PdfDocument,
  pageNumber: number,
): Promise<string> {
  const page = await document.getPage(pageNumber);
  const { items } = await page.getTextContent();
  let text = "";
  let previousY: number | undefined;
  let isLineStart = true;
  for (const item of items) {
    if (!("str" in item)) continue;
    const y = Number(item.transform[5]);
    if (isLineStart && item.str.trim() !== "") {
      const gap = previousY === undefined ? 0 : Math.abs(previousY - y);
      if (gap > item.height * 1.8) text += "\n";
      previousY = y;
      isLineStart = false;
    }
    text += item.str;
    if (item.hasEOL) {
      text += "\n";
      isLineStart = true;
    }
  }
  page.cleanup();
  return text;
}

async function readPages(
  file: Uint8Array<ArrayBuffer>,
  worker: PDFWorker,
  maxPages: number,
): Promise<PdfText> {
  // the document takes the bytes over, so it gets a copy
  const document = await getDocument({
    data: file.slice(),
    worker,
    useWasm: false,
  }).promise;
  const pages = document.numPages;
  const texts: string[] = [];
  if (pages <= maxPages) {
    for (let number = 1; number <= pages; number++) {
      texts.push(await pageText(document, number));
    }
  }
  return { text: texts.join("\n\n"), pages };
}

// No text comes back for a document with more than maxPages.
export async function pdfText(
  file: Uint8Array<ArrayBuffer>,
  { signal, maxPages }: { signal: AbortSignal; maxPages: number },
): Promise<PdfText> {
  const worker = new PDFWorker();
  const stopped = new Promise<never>((_, reject) => {
    signal.addEventListener(
      "abort",
      () => {
        reject(new Error("stopped"));
      },
      { once: true },
    );
  });
  try {
    return await Promise.race([readPages(file, worker, maxPages), stopped]);
  } finally {
    // closing the document would wait for an answer, which a stuck worker never gives
    worker.destroy();
  }
}
