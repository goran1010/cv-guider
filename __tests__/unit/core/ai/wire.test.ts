import { describe, expect, test } from "vitest";
import * as z from "zod";
import { issuePaths } from "../../../../src/core/testing/issues.ts";
import {
  itemAt,
  sampleAnalyzeResourceWire,
  sampleGenerateWire,
  sampleProposeApproachWire,
} from "../../../../src/core/testing/samples.ts";
import {
  analyzeResourceWireSchema,
  generateWireSchema,
  proposeApproachWireSchema,
  type GenerateWire,
} from "../../../../src/core/ai/wire.ts";

function sectionItem(output: GenerateWire, section: number) {
  return itemAt(itemAt(output.sections, section).items);
}

describe("wire schemas", () => {
  test.each([
    ["analyzeResource", analyzeResourceWireSchema, sampleAnalyzeResourceWire()],
    ["proposeApproach", proposeApproachWireSchema, sampleProposeApproachWire()],
    ["generate", generateWireSchema, sampleGenerateWire()],
  ])("accept a sample %s output", (_task, schema, sample) => {
    expect(issuePaths(schema, sample)).toEqual([]);
  });

  test("require null rather than a missing field", () => {
    const { summary: _, ...withoutSummary } = sampleGenerateWire();
    expect(issuePaths(generateWireSchema, withoutSummary)).toEqual(["summary"]);
  });

  test("reject fields the schema doesn't have", () => {
    const output = { ...sampleAnalyzeResourceWire(), notes: "extra" };
    expect(issuePaths(analyzeResourceWireSchema, output)).toEqual([""]);
  });

  test("reject an unknown section kind", () => {
    const output = sampleGenerateWire();
    Object.assign(output.sections[0] ?? {}, { kind: "hobbies" });
    expect(issuePaths(generateWireSchema, output)).toEqual(["sections.0.kind"]);
  });
});

describe("analyzeResourceWireSchema checks", () => {
  test("reject blank guideline text", () => {
    const output = sampleAnalyzeResourceWire();
    itemAt(output.guidelines).text = " ";

    expect(issuePaths(analyzeResourceWireSchema, output)).toEqual([
      "guidelines.0.text",
    ]);
  });

  test("reject a blank reason for ignoring advice", () => {
    const output = sampleAnalyzeResourceWire();
    itemAt(output.ignored).reason = "";

    expect(issuePaths(analyzeResourceWireSchema, output)).toEqual([
      "ignored.0.reason",
    ]);
  });

  test("reject a blank summary", () => {
    const output = sampleAnalyzeResourceWire();
    output.summary = "\n";

    expect(issuePaths(analyzeResourceWireSchema, output)).toEqual(["summary"]);
  });

  test("accept a blank quote or caveat, which mapping treats as none", () => {
    const output = sampleAnalyzeResourceWire();
    itemAt(output.guidelines).quote = "";
    itemAt(output.guidelines).caveat = " ";
    expect(issuePaths(analyzeResourceWireSchema, output)).toEqual([]);
  });
});

describe("proposeApproachWireSchema checks", () => {
  test("reject a recommendation with no basis", () => {
    const output = sampleProposeApproachWire();
    itemAt(output.recommendations).basis = {
      guidelineIds: [],
      preferences: false,
      general: false,
    };

    expect(issuePaths(proposeApproachWireSchema, output)).toEqual([
      "recommendations.0.basis",
    ]);
  });

  test("reject a profile item ID where a guideline ID belongs", () => {
    const output = sampleProposeApproachWire();
    itemAt(output.recommendations).basis.guidelineIds = ["work_a1b2c3d4"];

    expect(issuePaths(proposeApproachWireSchema, output)).toEqual([
      "recommendations.0.basis.guidelineIds.0",
    ]);
  });

  test("reject a made-up guideline ID in a conflict", () => {
    const output = sampleProposeApproachWire();
    itemAt(itemAt(output.conflicts).guidelines).id = "gl_1";

    expect(issuePaths(proposeApproachWireSchema, output)).toEqual([
      "conflicts.0.guidelines.0.id",
    ]);
  });

  test("reject a guideline ID where a profile item ID belongs", () => {
    const output = sampleProposeApproachWire();
    itemAt(output.missingInfo).profileItemId = "gl_a1b2c3d4";

    expect(issuePaths(proposeApproachWireSchema, output)).toEqual([
      "missingInfo.0.profileItemId",
    ]);
  });

  test("reject blank recommendation text", () => {
    const output = sampleProposeApproachWire();
    itemAt(output.recommendations).text = "";

    expect(issuePaths(proposeApproachWireSchema, output)).toEqual([
      "recommendations.0.text",
    ]);
  });
});

describe("generateWireSchema checks", () => {
  // sample sections: 0 projects, 1 work, 2 skills, 3 languages
  test("reject a guideline ID as a profile item", () => {
    const output = sampleGenerateWire();
    sectionItem(output, 1).profileItemId = "gl_a1b2c3d4";

    expect(issuePaths(generateWireSchema, output)).toEqual([
      "sections.1.items.0.profileItemId",
    ]);
  });

  test("reject a work item in a projects section", () => {
    const output = sampleGenerateWire();
    sectionItem(output, 0).profileItemId = "work_a1b2c3d4";

    expect(issuePaths(generateWireSchema, output)).toEqual([
      "sections.0.items.0.profileItemId",
    ]);
  });

  test("reject an ID in a bullet", () => {
    const output = sampleGenerateWire();
    sectionItem(output, 1).bullets = ["Led proj_a1b2c3d4"];

    expect(issuePaths(generateWireSchema, output)).toEqual([
      "sections.1.items.0.bullets.0",
    ]);
  });

  test("reject bullets on a languages section", () => {
    const output = sampleGenerateWire();
    sectionItem(output, 3).bullets = ["Fluent"];

    expect(issuePaths(generateWireSchema, output)).toEqual([
      "sections.3.items.0.bullets",
    ]);
  });

  test("reject bullets on a skills section", () => {
    const output = sampleGenerateWire();
    sectionItem(output, 2).bullets = ["Daily use"];

    expect(issuePaths(generateWireSchema, output)).toEqual([
      "sections.2.items.0.bullets",
    ]);
  });

  test("reject skill names outside a skills section", () => {
    const output = sampleGenerateWire();
    sectionItem(output, 1).skillNames = ["React"];

    expect(issuePaths(generateWireSchema, output)).toEqual([
      "sections.1.items.0.skillNames",
    ]);
  });

  test("reject a blank bullet", () => {
    const output = sampleGenerateWire();
    sectionItem(output, 1).bullets.push(" ");

    expect(issuePaths(generateWireSchema, output)).toEqual([
      "sections.1.items.0.bullets.1",
    ]);
  });

  test("report every problem at once, in words the model can act on", () => {
    const output = sampleGenerateWire();
    sectionItem(output, 1).profileItemId = "gl_a1b2c3d4";
    sectionItem(output, 3).bullets = ["Fluent"];
    sectionItem(output, 0).skillNames = ["React"];
    const error = generateWireSchema.safeParse(output).error;

    expect(error && z.prettifyError(error)).toBe(
      [
        "✖ Only a skills section has skill names",
        "  → at sections[0].items[0].skillNames",
        "✖ Expected an ID starting with work_",
        "  → at sections[1].items[0].profileItemId",
        "✖ A languages section has no bullets",
        "  → at sections[3].items[0].bullets",
      ].join("\n"),
    );
  });
});
