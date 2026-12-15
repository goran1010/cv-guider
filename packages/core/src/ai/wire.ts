import * as z from "zod";
import { DRAFT_SECTION_KINDS } from "../schemas/draft.ts";
import { GUIDELINE_CATEGORIES } from "../schemas/guideline.ts";

// What the AI returns, kept to the strict structured-output subset: every property
// required, null instead of absent, no string formats. Field order is generation
// order, so evidence comes before the claim it supports.

const guidelineIds = z
  .array(z.string())
  .describe("IDs of the guidelines this draws on, copied exactly");

export const analyzeResourceWireSchema = z.strictObject({
  guidelines: z.array(
    z.strictObject({
      quote: z
        .string()
        .nullable()
        .describe("The source's own words that support this guideline"),
      text: z.string().describe("One actionable piece of CV advice"),
      category: z.enum(GUIDELINE_CATEGORIES),
      caveat: z
        .string()
        .nullable()
        .describe("Why the advice may be dated or apply only to some markets"),
    }),
  ),
  ignored: z
    .array(z.strictObject({ advice: z.string(), reason: z.string() }))
    .describe("Advice set aside because it isn't about the CV itself"),
  summary: z.string().describe("What was taken from the source, briefly"),
});

export const proposeApproachWireSchema = z.strictObject({
  recommendations: z.array(
    z.strictObject({
      basis: z.strictObject({
        guidelineIds,
        preferences: z
          .boolean()
          .describe("True if it follows from the CV's preferences"),
        general: z
          .boolean()
          .describe("True if it draws on general CV-writing knowledge"),
      }),
      text: z.string(),
    }),
  ),
  conflicts: z.array(
    z.strictObject({
      guidelineIds,
      description: z.string(),
      suggestion: z.string(),
    }),
  ),
  missingInfo: z.array(
    z.strictObject({
      profileItemId: z
        .string()
        .nullable()
        .describe("ID of the profile item the question is about, if any"),
      question: z.string(),
    }),
  ),
});

export const generateWireSchema = z.strictObject({
  sections: z.array(
    z.strictObject({
      kind: z.enum(DRAFT_SECTION_KINDS),
      title: z
        .string()
        .nullable()
        .describe("A custom section title, or null for the default"),
      items: z.array(
        z.strictObject({
          profileItemId: z
            .string()
            .describe(
              "ID of a profile item of this section's kind, copied exactly",
            ),
          bullets: z
            .array(z.string())
            .describe("Empty for skills and languages sections"),
          skillNames: z
            .array(z.string())
            .describe(
              "Skills sections only: names picked from that skill group; empty elsewhere",
            ),
        }),
      ),
    }),
  ),
  headline: z.string().nullable(),
  summary: z.string().nullable(),
});

export type AnalyzeResourceWire = z.infer<typeof analyzeResourceWireSchema>;
export type ProposeApproachWire = z.infer<typeof proposeApproachWireSchema>;
export type GenerateWire = z.infer<typeof generateWireSchema>;
