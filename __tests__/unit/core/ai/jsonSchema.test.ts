import { describe, expect, test } from "vitest";
import * as z from "zod";
import {
  toStructuredOutputSchema,
  type JsonSchema,
} from "../../../../src/core/ai/jsonSchema.ts";
import {
  analyzeResourceWireSchema,
  generateWireSchema,
  importCvWireSchema,
  proposeApproachWireSchema,
  reviseIntroWireSchema,
  reviseSectionWireSchema,
} from "../../../../src/core/ai/wire.ts";

// the keywords strict structured-output modes reliably accept
const ALLOWED_KEYWORDS = new Set([
  "type",
  "properties",
  "required",
  "additionalProperties",
  "items",
  "enum",
  "description",
]);

function isSchema(value: unknown): value is JsonSchema {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function strictnessProblems(node: JsonSchema, path = "$"): string[] {
  const problems = Object.keys(node)
    .filter((keyword) => !ALLOWED_KEYWORDS.has(keyword))
    .map((keyword) => `${path}: unsupported keyword "${keyword}"`);

  const properties = isSchema(node["properties"]) ? node["properties"] : {};
  if (node["type"] === "object") {
    if (node["additionalProperties"] !== false) {
      problems.push(`${path}: allows additional properties`);
    }
    const required = Array.isArray(node["required"]) ? node["required"] : [];
    const missing = Object.keys(properties).filter(
      (key) => !required.includes(key),
    );
    if (missing.length > 0) {
      problems.push(`${path}: not required: ${missing.join(", ")}`);
    }
  }

  for (const [key, child] of Object.entries(properties)) {
    if (isSchema(child))
      problems.push(...strictnessProblems(child, `${path}.${key}`));
  }
  if (isSchema(node["items"])) {
    problems.push(...strictnessProblems(node["items"], `${path}[]`));
  }
  return problems;
}

const wireSchemas = [
  ["analyze-resource", analyzeResourceWireSchema],
  ["import-cv", importCvWireSchema],
  ["propose-approach", proposeApproachWireSchema],
  ["generate", generateWireSchema],
  ["revise-intro", reviseIntroWireSchema],
  ["revise-section", reviseSectionWireSchema],
] as const;

describe("toStructuredOutputSchema", () => {
  test.each(wireSchemas)(
    "keeps the %s schema within the strict subset",
    (_name, schema) => {
      expect(strictnessProblems(toStructuredOutputSchema(schema))).toEqual([]);
    },
  );

  test.each(wireSchemas)(
    "matches the committed %s schema",
    async (name, schema) => {
      const json = `${JSON.stringify(toStructuredOutputSchema(schema), null, 2)}\n`;
      await expect(json).toMatchFileSnapshot(
        `./__snapshots__/${name}.schema.json`,
      );
    },
  );

  test("leaves out $schema", () => {
    expect(toStructuredOutputSchema(generateWireSchema)).not.toHaveProperty(
      "$schema",
    );
  });

  test("flags schemas outside the strict subset", () => {
    const loose = z.looseObject({
      email: z.email(),
      nickname: z.string().optional(),
    });
    expect(strictnessProblems(toStructuredOutputSchema(loose))).toEqual([
      "$: allows additional properties",
      "$: not required: nickname",
      '$.email: unsupported keyword "format"',
      '$.email: unsupported keyword "pattern"',
    ]);
  });
});
