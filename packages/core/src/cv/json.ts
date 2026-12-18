import type { CvDocument } from "./merge.ts";

export const CV_JSON_FORMAT = "cv-guider-cv";
export const CV_JSON_VERSION = 1;

// the photo stays out: it's for the PDF, and its data URL is no use to other tools
export function cvToJson({ photo: _, ...cv }: CvDocument): string {
  const document = { format: CV_JSON_FORMAT, version: CV_JSON_VERSION, ...cv };
  return `${JSON.stringify(document, null, 2)}\n`;
}
