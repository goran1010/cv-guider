import type { CvDocument } from "./merge.ts";

export const CV_JSON_FORMAT = "cv-guider-cv";
export const CV_JSON_VERSION = 1;

export function cvToJson(cv: CvDocument): string {
  const document = { format: CV_JSON_FORMAT, version: CV_JSON_VERSION, ...cv };
  return `${JSON.stringify(document, null, 2)}\n`;
}
