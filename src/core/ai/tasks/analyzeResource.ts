import type { Guideline } from "../../schemas/guideline.ts";
import type { Resource } from "../../schemas/resource.ts";
import type { LlmClient, TokenUsage } from "../client.ts";
import { fromAnalyzeResourceWire } from "../map.ts";
import {
  ANALYZE_RESOURCE_SYSTEM_PROMPT,
  partInstructions,
} from "../prompts/analyzeResource.ts";
import { splitText } from "../splitText.ts";
import {
  analyzeResourceWireSchema,
  type AnalyzeResourceWire,
} from "../wire.ts";
import { dataBlock } from "./blocks.ts";

// In characters, about 2,000 tokens. A reply stays about as long whatever it's given, so
// a long text read in one go loses its main points: one of 32,000 characters gave 7 of
// 19 in parts of up to 15,000, about 10 in parts of 10,000 and 13 in parts of 8,000,
// as many as its articles gave one by one. Smaller ones gave no more, and on Groq's free
// plan each takes a minute.
const SOURCE_PART_LIMIT = 8_000;

// About 30 pages, in ten parts.
const SOURCE_TEXT_LIMIT = 75_000;

function partsOf(text: string): number {
  return splitText(text, SOURCE_PART_LIMIT).length;
}

interface AnalyzeResourceInput {
  resource: Resource;
  // the source's text, which the resource itself doesn't always keep
  text: string;
}

interface PartRead {
  reply: AnalyzeResourceWire;
  // quotes the source doesn't contain, taken off their guidelines
  droppedQuotes: string[];
  usage: TokenUsage;
  attempts: number;
}

interface AnalysisProgress {
  read: readonly PartRead[];
  parts: number;
}

interface AnalyzeResourceOptions {
  signal?: AbortSignal | undefined;
  now?: string | undefined;
  partLimit?: number | undefined;
  // parts of the same text that a run had read before it failed
  read?: readonly PartRead[] | undefined;
  // called before each part
  onPart?: ((progress: AnalysisProgress) => void) | undefined;
}

interface AnalyzeResourceResult {
  resource: Resource;
  guidelines: Guideline[];
  parts: number;
  droppedQuotes: string[];
  usage: TokenUsage;
  attempts: number;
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
function quoteAppears(quote: string, text: string): boolean {
  const source = comparable(text);
  const passages = quote
    .split(/\[?(?:\u2026|\.\.\.)\]?/)
    .map((passage) => comparable(passage).replace(/[.,;:!?]+$/, ""))
    .filter((passage) => passage !== "");
  return (
    passages.length > 0 && passages.every((passage) => source.includes(passage))
  );
}

function analyzeResourceUserMessage(
  { resource, text }: AnalyzeResourceInput,
  now: string,
  { read, parts }: AnalysisProgress = { read: [], parts: 1 },
): string {
  const { kind, title, author, published } = resource;
  const summary = read.at(-1)?.reply.summary;
  const blocks = [
    parts === 1
      ? "Take the CV advice from this source."
      : partInstructions(read.length + 1, parts),
    dataBlock("about", {
      kind,
      title,
      author,
      published,
      today: now.slice(0, 10),
    }),
  ];
  if (summary !== undefined) {
    blocks.push(
      dataBlock("earlier_parts", {
        summary,
        guidelines: read.flatMap(({ reply }) =>
          reply.guidelines.map((guideline) => guideline.text),
        ),
      }),
    );
  }
  // plain text rather than JSON, so quotes can be copied as they stand
  blocks.push(`<source>\n${text.replaceAll("<", "\u2039")}\n</source>`);
  return blocks.join("\n\n");
}

async function readPart(
  client: LlmClient,
  user: string,
  text: string,
  signal: AbortSignal | undefined,
): Promise<PartRead> {
  const { data, usage, attempts } = await client.completeJson({
    task: "analyzeResource",
    system: ANALYZE_RESOURCE_SYSTEM_PROMPT,
    user,
    schema: analyzeResourceWireSchema,
    signal,
  });

  const droppedQuotes: string[] = [];
  const guidelines = data.guidelines.map((guideline) => {
    const { quote } = guideline;
    if (quote === null || quoteAppears(quote, text)) return guideline;
    droppedQuotes.push(quote);
    return { ...guideline, quote: null };
  });
  return { reply: { ...data, guidelines }, droppedQuotes, usage, attempts };
}

type WireGuideline = AnalyzeResourceWire["guidelines"][number];
type WireIgnored = AnalyzeResourceWire["ignored"][number];

// parts read one after another find some advice twice; the first stays
function firstOfEachGuideline(
  guidelines: readonly WireGuideline[],
): WireGuideline[] {
  const seen = new Map<string, WireGuideline>();
  for (const guideline of guidelines) {
    const text = comparable(guideline.text);
    if (!seen.has(text)) seen.set(text, guideline);
  }
  return [...seen.values()];
}

function firstOfEachIgnored(ignored: readonly WireIgnored[]): WireIgnored[] {
  const seen = new Map<string, WireIgnored>();
  for (const entry of ignored) {
    const text = comparable(entry.advice);
    if (!seen.has(text)) seen.set(text, entry);
  }
  return [...seen.values()];
}

async function analyzeResource(
  client: LlmClient,
  { resource, text }: AnalyzeResourceInput,
  {
    signal,
    now = new Date().toISOString(),
    partLimit = SOURCE_PART_LIMIT,
    read: earlier = [],
    onPart,
  }: AnalyzeResourceOptions = {},
): Promise<AnalyzeResourceResult> {
  const texts = splitText(text, partLimit);
  const parts = texts.length;
  let read = [...earlier];
  for (const partText of texts.slice(read.length)) {
    const progress = { read, parts };
    onPart?.(progress);
    const user = analyzeResourceUserMessage(
      { resource, text: partText },
      now,
      progress,
    );
    read = [...read, await readPart(client, user, partText, signal)];
  }

  const replies = read.map(({ reply }) => reply);
  const analyzed = fromAnalyzeResourceWire(
    resource,
    {
      aboutTheCv: replies.flatMap(({ aboutTheCv }) => aboutTheCv),
      guidelines: firstOfEachGuideline(
        replies.flatMap(({ guidelines }) => guidelines),
      ),
      ignored: firstOfEachIgnored(replies.flatMap(({ ignored }) => ignored)),
      summary: replies.at(-1)?.summary ?? "",
    },
    now,
  );

  const usage = { inputTokens: 0, outputTokens: 0 };
  let attempts = 0;
  for (const part of read) {
    usage.inputTokens += part.usage.inputTokens;
    usage.outputTokens += part.usage.outputTokens;
    attempts += part.attempts;
  }
  return {
    resource: analyzed.resource,
    guidelines: analyzed.guidelines,
    parts,
    droppedQuotes: read.flatMap((part) => part.droppedQuotes),
    usage,
    attempts,
  };
}

export {
  analyzeResource,
  analyzeResourceUserMessage,
  partsOf,
  quoteAppears,
  SOURCE_PART_LIMIT,
  SOURCE_TEXT_LIMIT,
};
export type {
  AnalysisProgress,
  AnalyzeResourceInput,
  AnalyzeResourceOptions,
  AnalyzeResourceResult,
  PartRead,
};
