import type { CvDocument } from "./merge.ts";

const CV_JSON_FORMAT = "cv-guider-cv";
const CV_JSON_VERSION = 1;

// the photo stays out: it's for the PDF, and its data URL is no use to other tools
function cvToJson({ photo: _, ...cv }: CvDocument): string {
  const document = { format: CV_JSON_FORMAT, version: CV_JSON_VERSION, ...cv };
  return `${JSON.stringify(document, null, 2)}\n`;
}

export { CV_JSON_FORMAT, CV_JSON_VERSION, cvToJson };
