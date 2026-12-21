import { getDocument } from "pdfjs-dist/legacy/build/pdf.mjs";
import "../../../utils/sourceFiles/pdfWorker.ts";

// a PDF's first page, as a data: URL
export async function pictureOf(pdf: Blob, width: number): Promise<string> {
  const loading = getDocument({
    data: new Uint8Array(await pdf.arrayBuffer()),
    useWasm: false,
  });
  try {
    const page = await (await loading.promise).getPage(1);
    const scale = width / page.getViewport({ scale: 1 }).width;
    const viewport = page.getViewport({ scale });
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(viewport.width);
    canvas.height = Math.round(viewport.height);
    await page.render({ canvas, viewport }).promise;
    return canvas.toDataURL("image/webp", 0.85);
  } finally {
    await loading.destroy();
  }
}
