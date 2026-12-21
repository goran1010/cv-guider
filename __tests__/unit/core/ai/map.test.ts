import { describe, expect, test } from "vitest";
import { withChange } from "../../../../src/core/testing/issues.ts";
import {
  itemAt,
  sampleAnalyzeResourceWire,
  sampleApproach,
  sampleDraft,
  sampleGenerateWire,
  samplePreferences,
  sampleProposeApproachWire,
  sampleResources,
} from "../../../../src/core/testing/samples.ts";
import {
  fromAnalyzeResourceWire,
  fromGenerateWire,
  fromProposeApproachWire,
} from "../../../../src/core/ai/map.ts";

const NOW = "2026-12-16T09:30:00.000Z";

function anId(prefix: string) {
  return expect.stringMatching(new RegExp(`^${prefix}_[0-9a-z]{8}$`)) as string;
}

describe("fromAnalyzeResourceWire", () => {
  test("marks the resource analyzed and extracts its guidelines", () => {
    const resource = itemAt(sampleResources(), 1);
    const wire = sampleAnalyzeResourceWire();

    const result = fromAnalyzeResourceWire(resource, wire, NOW);

    expect(result.resource).toStrictEqual({
      ...resource,
      summary: wire.summary,
      ignored: wire.ignored,
      status: "analyzed",
      analyzedAt: NOW,
    });
    expect(result.guidelines).toStrictEqual([
      {
        id: anId("gl"),
        origin: "extracted",
        resourceId: resource.id,
        text: "Write in a human voice instead of listing jobs and technologies",
        category: "wording",
        quote: "come across as a human being",
        enabled: true,
      },
      {
        id: anId("gl"),
        origin: "extracted",
        resourceId: resource.id,
        text: "Keep the CV to one page early in a career",
        category: "length",
        caveat: "Market-specific: some countries expect two pages",
        enabled: true,
      },
    ]);
    expect(new Set(result.guidelines.map(({ id }) => id)).size).toBe(2);
  });

  test("clears the error of an earlier failed analysis", () => {
    const failed = itemAt(sampleResources(), 2);
    const { resource } = fromAnalyzeResourceWire(
      failed,
      sampleAnalyzeResourceWire(),
      NOW,
    );

    expect(resource.status).toBe("analyzed");
    expect(resource).not.toHaveProperty("error");
  });

  test("switches off only advice that may be out of date", () => {
    const wire = withChange(sampleAnalyzeResourceWire(), (o) => {
      itemAt(o.guidelines, 1).caveat = "Dated: most employers now take a PDF";
      itemAt(o.guidelines, 1).mayBeOutOfDate = true;
    });
    const { guidelines } = fromAnalyzeResourceWire(
      itemAt(sampleResources(), 1),
      wire,
      NOW,
    );

    expect(guidelines.map(({ enabled }) => enabled)).toEqual([true, false]);
  });

  test("treats a blank quote or caveat as none", () => {
    const wire = withChange(sampleAnalyzeResourceWire(), (o) => {
      itemAt(o.guidelines, 1).quote = "";
      itemAt(o.guidelines, 1).caveat = "  ";
      itemAt(o.guidelines, 1).mayBeOutOfDate = true;
    });
    const { guidelines } = fromAnalyzeResourceWire(
      itemAt(sampleResources(), 1),
      wire,
      NOW,
    );

    expect(itemAt(guidelines, 1)).not.toHaveProperty("quote");
    expect(itemAt(guidelines, 1)).not.toHaveProperty("caveat");
    expect(itemAt(guidelines, 1).enabled).toBe(true);
  });
});

describe("fromProposeApproachWire", () => {
  test("gives recommendations IDs and leaves them pending", () => {
    const wire = sampleProposeApproachWire();

    expect(fromProposeApproachWire(wire, NOW)).toStrictEqual({
      recommendations: [
        {
          id: anId("rec"),
          text: "Open with the open source extension, then the dashboard work",
          basis: {
            guidelineIds: ["gl_a1b2c3d4"],
            preferences: true,
            general: false,
          },
          decision: "pending",
        },
      ],
      conflicts: [
        {
          guidelineIds: ["gl_e5f6g7h8", "gl_i9j0k1l2"],
          description:
            "One guideline wants detail in every bullet, another a single page",
          suggestion: "Keep two bullets per job",
        },
      ],
      missingInfo: [
        {
          question: "How many users does the dashboard serve?",
          profileItemId: "work_a1b2c3d4",
        },
        { question: "Are you open to relocating?" },
      ],
      createdAt: NOW,
    });
  });
});

describe("fromGenerateWire", () => {
  const WENT_BY = {
    recommendations: ["Open with the extension"],
    guidelineIds: ["gl_a1b2c3d4"],
  };
  const base = {
    id: "draft_a1b2c3d4",
    name: "Frontend roles",
    preferences: samplePreferences(),
    approach: sampleApproach(),
  };

  test("builds a draft with one storage shape per section kind", () => {
    expect(
      fromGenerateWire(sampleGenerateWire(), base, WENT_BY, NOW),
    ).toStrictEqual({
      ...base,
      writtenBy: {
        at: NOW,
        ...WENT_BY,
        requests: [],
        preferences: base.preferences,
      },
      createdAt: NOW,
      updatedAt: NOW,
      headline: "Frontend developer who ships accessible dashboards",
      sections: [
        {
          kind: "projects",
          title: "Open source",
          items: [
            {
              profileItemId: "proj_e5f6g7h8",
              bullets: ["Grew Tidy Tabs to 400 weekly users"],
            },
          ],
        },
        {
          kind: "work",
          items: [
            {
              profileItemId: "work_a1b2c3d4",
              bullets: ["Cut dashboard load time from 4 s to 1.5 s"],
            },
          ],
        },
        {
          kind: "skills",
          groups: [
            { profileItemId: "skill_c9d0e1f2", items: ["React", "TypeScript"] },
          ],
        },
        { kind: "languages", items: [{ profileItemId: "lang_y5z6a7b8" }] },
      ],
    });
  });

  test("leaves out an approach it wasn't given and blank prose", () => {
    const { approach: _, ...withoutApproach } = base;
    const wire = withChange(sampleGenerateWire(), (o) => {
      o.headline = " ";
      itemAt(o.sections).title = "";
    });
    const draft = fromGenerateWire(wire, withoutApproach, WENT_BY, NOW);

    expect(draft).not.toHaveProperty("approach");
    expect(draft).not.toHaveProperty("headline");
    expect(itemAt(draft.sections)).not.toHaveProperty("title");
  });

  test("takes only the base fields from an existing draft", () => {
    const wire = withChange(sampleGenerateWire(), (o) => {
      o.headline = null;
    });
    const draft = fromGenerateWire(wire, sampleDraft(), WENT_BY, NOW);

    expect(draft).not.toHaveProperty("headline");
    expect(draft.sections.map(({ kind }) => kind)).toEqual([
      "projects",
      "work",
      "skills",
      "languages",
    ]);
  });

  test("keeps what the job ad asks of applicants, for the person", () => {
    const wire = withChange(sampleGenerateWire(), (o) => {
      o.requestsToApplicants = [
        { request: "Start with a certain word", exactWords: "Pineapple" },
      ];
    });

    expect(
      fromGenerateWire(wire, base, WENT_BY, NOW).writtenBy?.requests,
    ).toEqual([
      expect.stringMatching(
        /asks applicants: "Start with a certain word \(Pineapple\)"/,
      ),
    ]);
  });

  test("throws on output that skipped wire validation", () => {
    const wire = withChange(sampleGenerateWire(), (o) => {
      itemAt(itemAt(o.sections, 1).items).profileItemId = "gl_a1b2c3d4";
    });

    expect(() => fromGenerateWire(wire, base, WENT_BY, NOW)).toThrow(
      "Expected an ID starting with work_",
    );
  });
});
