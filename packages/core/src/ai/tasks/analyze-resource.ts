import type { Guideline } from "../../schemas/guideline.ts";
import type { Resource } from "../../schemas/resource.ts";
import type { LlmClient, TokenUsage } from "../client.ts";
import { fromAnalyzeResourceWire } from "../map.ts";
import { ANALYZE_RESOURCE_SYSTEM_PROMPT } from "../prompts/analyze-resource.ts";
import { analyzeResourceWireSchema } from "../wire.ts";
import { dataBlock } from "./blocks.ts";

// In characters, about 4,500 tokens: room for the prompt and the reply in Groq's free
// 8,000 a minute. More wouldn't help where it fits either: a reply stays about as long
// whatever it's given, so a text of twice the length loses its main points.
export const SOURCE_TEXT_LIMIT = 18_000;

export interface AnalyzeResourceInput {
  resource: Resource;
  // the source's text, which the resource itself doesn't always keep
  text: string;
  textLimit?: number;
}

export interface AnalyzeResourceOptions {
  signal?: AbortSignal;
  now?: string;
}

export interface AnalyzeResourceResult {
  resource: Resource;
  guidelines: Guideline[];
  // less than the text has when it was over the limit and only its start was read
  charactersRead: number;
  // quotes the source doesn't contain, taken off their guidelines
  droppedQuotes: string[];
  usage: TokenUsage;
  attempts: number;
}

// cut at the end of a paragraph or line when there's one in the last fifth
function cutText(text: string, limit: number): string {
  if (text.length <= limit) return text;
  const start = text.slice(0, limit);
  const end = Math.max(start.lastIndexOf("\n\n"), start.lastIndexOf("\n"));
  return start.slice(0, end > limit * 0.8 ? end : limit);
}

// quotation marks, dashes, spacing and case vary when text is copied by a model, and
// the message shows it "<" as another character
function comparable(text: string): string {
  return text
    .toLowerCase()
    .replaceAll("\u2039", "<")
    .replaceAll(/[\u2018\u2019\u201c\u201d"'`]/g, "")
    .replaceAll(/[\u2010-\u2015-]+/g, "-")
    .replaceAll(/\s+/g, " ")
    .trim();
}

// an ellipsis joins passages, each of which has to be there
export function quoteAppears(quote: string, text: string): boolean {
  const source = comparable(text);
  const passages = quote
    .split(/\[?(?:\u2026|\.\.\.)\]?/)
    .map((passage) => comparable(passage).replace(/[.,;:!?]+$/, ""))
    .filter((passage) => passage !== "");
  return (
    passages.length > 0 && passages.every((passage) => source.includes(passage))
  );
}

export function analyzeResourceUserMessage(
  { resource, text }: AnalyzeResourceInput,
  now: string,
): string {
  const { kind, title, author, published } = resource;
  return [
    "Take the CV advice from this source.",
    dataBlock("about", {
      kind,
      title,
      author,
      published,
      today: now.slice(0, 10),
    }),
    // plain text rather than JSON, so quotes can be copied as they stand
    `<source>\n${text.replaceAll("<", "\u2039")}\n</source>`,
  ].join("\n\n");
}

export async function analyzeResource(
  client: LlmClient,
  input: AnalyzeResourceInput,
  { signal, now = new Date().toISOString() }: AnalyzeResourceOptions = {},
): Promise<AnalyzeResourceResult> {
  const text = cutText(input.text, input.textLimit ?? SOURCE_TEXT_LIMIT);
  const { data, usage, attempts } = await client.completeJson({
    task: "analyzeResource",
    system: ANALYZE_RESOURCE_SYSTEM_PROMPT,
    user: analyzeResourceUserMessage({ ...input, text }, now),
    schema: analyzeResourceWireSchema,
    ...(signal === undefined ? {} : { signal }),
  });

  const droppedQuotes: string[] = [];
  const guidelines = data.guidelines.map((guideline) => {
    const { quote } = guideline;
    if (quote === null || quoteAppears(quote, text)) return guideline;
    droppedQuotes.push(quote);
    return { ...guideline, quote: null };
  });

  return {
    ...fromAnalyzeResourceWire(input.resource, { ...data, guidelines }, now),
    charactersRead: text.length,
    droppedQuotes,
    usage,
    attempts,
  };
}
