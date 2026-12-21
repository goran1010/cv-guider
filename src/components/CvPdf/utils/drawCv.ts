import type { CvDocument } from "../../../core/index.ts";

// enough for the size it's shown at on a screen with twice the pixels
const WIDTH = 800;

// the last picture of each CV, with what the CV said then
const drawn = new Map<string, { source: string; url: string }>();

export function lastPicture(id: string): string | undefined {
  return drawn.get(id)?.url;
}

let queue: Promise<unknown> = Promise.resolve();

// Draws a CV's first page, unless its last picture still fits. One at a time, so that a
// list of them doesn't hold up the page. Nothing comes back for one that's no longer
// wanted when its turn comes.
export function drawCv(
  id: string,
  cv: CvDocument,
  signal: AbortSignal,
): Promise<string | undefined> {
  const source = JSON.stringify(cv);
  const drawing = queue.then(async () => {
    if (signal.aborted) return undefined;
    const last = drawn.get(id);
    if (last?.source === source) return last.url;
    const [{ renderCvPdf }, { pictureOf }] = await Promise.all([
      import("./render.tsx"),
      import("./picture.ts"),
    ]);
    const url = await pictureOf(await renderCvPdf(cv), WIDTH);
    drawn.set(id, { source, url });
    return url;
  });
  queue = drawing.catch(() => undefined);
  return drawing;
}
