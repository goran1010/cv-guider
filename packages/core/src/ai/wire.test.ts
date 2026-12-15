import { describe, expect, it } from "vitest";
import { issuePaths } from "../testing/issues.ts";
import {
  sampleAnalyzeResourceWire,
  sampleGenerateWire,
  sampleProposeApproachWire,
} from "../testing/samples.ts";
import {
  analyzeResourceWireSchema,
  generateWireSchema,
  proposeApproachWireSchema,
} from "./wire.ts";

describe("wire schemas", () => {
  it.each([
    ["analyzeResource", analyzeResourceWireSchema, sampleAnalyzeResourceWire()],
    ["proposeApproach", proposeApproachWireSchema, sampleProposeApproachWire()],
    ["generate", generateWireSchema, sampleGenerateWire()],
  ])("accept a sample %s output", (_task, schema, sample) => {
    expect(issuePaths(schema, sample)).toEqual([]);
  });

  it("require null rather than a missing field", () => {
    const { summary: _, ...withoutSummary } = sampleGenerateWire();
    expect(issuePaths(generateWireSchema, withoutSummary)).toEqual(["summary"]);
  });

  it("reject fields the schema doesn't have", () => {
    const output = { ...sampleAnalyzeResourceWire(), notes: "extra" };
    expect(issuePaths(analyzeResourceWireSchema, output)).toEqual([""]);
  });

  it("reject an unknown section kind", () => {
    const output = sampleGenerateWire();
    Object.assign(output.sections[0] ?? {}, { kind: "hobbies" });
    expect(issuePaths(generateWireSchema, output)).toEqual(["sections.0.kind"]);
  });
});
