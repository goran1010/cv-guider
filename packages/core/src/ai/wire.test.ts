import { describe, expect, it } from "vitest";
import * as z from "zod";
import { issuePaths, withChange } from "../testing/issues.ts";
import {
  itemAt,
  sampleAnalyzeResourceWire,
  sampleGenerateWire,
  sampleProposeApproachWire,
} from "../testing/samples.ts";
import {
  analyzeResourceWireSchema,
  generateWireSchema,
  proposeApproachWireSchema,
  type AnalyzeResourceWire,
  type GenerateWire,
  type ProposeApproachWire,
} from "./wire.ts";

function sectionItem(output: GenerateWire, section: number) {
  return itemAt(itemAt(output.sections, section).items);
}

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

describe("analyzeResourceWireSchema checks", () => {
  it.each<[string, (output: AnalyzeResourceWire) => void, string]>([
    [
      "blank guideline text",
      (o) => {
        itemAt(o.guidelines).text = " ";
      },
      "guidelines.0.text",
    ],
    [
      "a blank reason for ignoring advice",
      (o) => {
        itemAt(o.ignored).reason = "";
      },
      "ignored.0.reason",
    ],
    [
      "a blank summary",
      (o) => {
        o.summary = "\n";
      },
      "summary",
    ],
  ])("reject %s", (_case, change, path) => {
    const output = withChange(sampleAnalyzeResourceWire(), change);
    expect(issuePaths(analyzeResourceWireSchema, output)).toEqual([path]);
  });

  it("accept a blank quote or caveat, which mapping treats as none", () => {
    const output = withChange(sampleAnalyzeResourceWire(), (o) => {
      itemAt(o.guidelines).quote = "";
      itemAt(o.guidelines).caveat = " ";
    });
    expect(issuePaths(analyzeResourceWireSchema, output)).toEqual([]);
  });
});

describe("proposeApproachWireSchema checks", () => {
  it.each<[string, (output: ProposeApproachWire) => void, string]>([
    [
      "a recommendation with no basis",
      (o) => {
        itemAt(o.recommendations).basis = {
          guidelineIds: [],
          preferences: false,
          general: false,
        };
      },
      "recommendations.0.basis",
    ],
    [
      "a profile item ID where a guideline ID belongs",
      (o) => {
        itemAt(o.recommendations).basis.guidelineIds = ["work_a1b2c3d4"];
      },
      "recommendations.0.basis.guidelineIds.0",
    ],
    [
      "a made-up guideline ID in a conflict",
      (o) => {
        itemAt(o.conflicts).guidelineIds = ["gl_1", "gl_e5f6g7h8"];
      },
      "conflicts.0.guidelineIds.0",
    ],
    [
      "a guideline ID where a profile item ID belongs",
      (o) => {
        itemAt(o.missingInfo).profileItemId = "gl_a1b2c3d4";
      },
      "missingInfo.0.profileItemId",
    ],
    [
      "blank recommendation text",
      (o) => {
        itemAt(o.recommendations).text = "";
      },
      "recommendations.0.text",
    ],
  ])("reject %s", (_case, change, path) => {
    const output = withChange(sampleProposeApproachWire(), change);
    expect(issuePaths(proposeApproachWireSchema, output)).toEqual([path]);
  });
});

describe("generateWireSchema checks", () => {
  // sample sections: 0 projects, 1 work, 2 skills, 3 languages
  it.each<[string, (output: GenerateWire) => void, string]>([
    [
      "a guideline ID as a profile item",
      (o) => {
        sectionItem(o, 1).profileItemId = "gl_a1b2c3d4";
      },
      "sections.1.items.0.profileItemId",
    ],
    [
      "a work item in a projects section",
      (o) => {
        sectionItem(o, 0).profileItemId = "work_a1b2c3d4";
      },
      "sections.0.items.0.profileItemId",
    ],
    [
      "an ID in a bullet",
      (o) => {
        sectionItem(o, 1).bullets = ["Led proj_a1b2c3d4"];
      },
      "sections.1.items.0.bullets.0",
    ],
    [
      "bullets on a languages section",
      (o) => {
        sectionItem(o, 3).bullets = ["Fluent"];
      },
      "sections.3.items.0.bullets",
    ],
    [
      "bullets on a skills section",
      (o) => {
        sectionItem(o, 2).bullets = ["Daily use"];
      },
      "sections.2.items.0.bullets",
    ],
    [
      "skill names outside a skills section",
      (o) => {
        sectionItem(o, 1).skillNames = ["React"];
      },
      "sections.1.items.0.skillNames",
    ],
    [
      "a blank bullet",
      (o) => {
        sectionItem(o, 1).bullets.push(" ");
      },
      "sections.1.items.0.bullets.1",
    ],
  ])("reject %s", (_case, change, path) => {
    const output = withChange(sampleGenerateWire(), change);
    expect(issuePaths(generateWireSchema, output)).toEqual([path]);
  });

  it("report every problem at once, in words the model can act on", () => {
    const output = withChange(sampleGenerateWire(), (o) => {
      sectionItem(o, 1).profileItemId = "gl_a1b2c3d4";
      sectionItem(o, 3).bullets = ["Fluent"];
      sectionItem(o, 0).skillNames = ["React"];
    });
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
