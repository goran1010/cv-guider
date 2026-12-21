import { fromImportCvWire, type ImportedCv } from "../../cvImport/fromReply.ts";
import type { CvToImport } from "../../cvImport/personalDetails.ts";
import { numberPieces } from "../../cvImport/pieces.ts";
import type { LlmClient, TokenUsage } from "../client.ts";
import { IMPORT_CV_SYSTEM_PROMPT } from "../prompts/importCv.ts";
import { importCvWireSchema } from "../wire.ts";

// In characters, about five pages. Gemini reads that much whole; for Groq's free plan
// cvTextIssue warns earlier.
export const CV_TEXT_LIMIT = 15_000;

export interface ImportCvResult extends ImportedCv {
  usage: TokenUsage;
  attempts: number;
}

export function importCvUserMessage(numbered: string): string {
  return `Sort this CV into the form.\n\n<cv>\n${numbered.replaceAll("<", "\u2039")}\n</cv>`;
}

// Sends the text without the person's name and contact details, which the app has put
// into the basics.
export async function importCv(
  client: LlmClient,
  cv: CvToImport,
  { signal }: { signal?: AbortSignal } = {},
): Promise<ImportCvResult> {
  const { pieces, text } = numberPieces(cv.text);
  const { data, usage, attempts } = await client.completeJson({
    task: "importCv",
    system: IMPORT_CV_SYSTEM_PROMPT,
    user: importCvUserMessage(text),
    schema: importCvWireSchema,
    ...(signal === undefined ? {} : { signal }),
  });
  return { ...fromImportCvWire(data, cv, pieces), usage, attempts };
}
