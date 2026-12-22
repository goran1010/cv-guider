import { describe, expect, test } from "vitest";
import {
  sectionEntries,
  withEntries,
} from "../../../../../src/core/cv/sectionEntries.ts";
import { profileForAi } from "../../../../../src/core/profileForAi.ts";
import type {
  DraftSection,
  DraftSectionKind,
} from "../../../../../src/core/schemas/draft.ts";
import { blockContent } from "../../../../../src/core/testing/blocks.ts";
import { fixtureWorkspace } from "../../../../../src/core/testing/fixtures.ts";
import { mockLlmClient } from "../../../../../src/core/testing/mockLlmClient.ts";
import { itemAt } from "../../../../../src/core/testing/samples.ts";
import { toSectionWire } from "../../../../../src/core/ai/map.ts";
import { REVISE_SECTION_SYSTEM_PROMPT } from "../../../../../src/core/ai/prompts/reviseSection.ts";
import type {
  ReviseSectionWire,
  SectionWire,
} from "../../../../../src/core/ai/wire.ts";
import {
  reviseSection,
  reviseSectionUserMessage,
  type ReviseSectionInput,
} from "../../../../../src/core/ai/tasks/reviseSection.ts";

function inputFor(
  kind: DraftSectionKind,
  instruction = "Make it shorter",
): ReviseSectionInput {
  const { profile, guidelines, drafts } = fixtureWorkspace(
    "self-taught-developer",
  );
  const { preferences, sections } = itemAt(drafts);
  const section = sections.find((entry) => entry.kind === kind);
  if (section === undefined) throw new Error("Not in the fixture");
  return { profile, guidelines, preferences, section, instruction };
}

function replying(
  { kind, items }: SectionWire,
  rest: Partial<ReviseSectionWire> = {},
) {
  const reply: ReviseSectionWire = {
    requestsToApplicants: [],
    itemsToChange: items.map(({ profileItemId }) => profileItemId),
    notFollowed: null,
    // the reply has no title
    section: { kind, items },
    ...rest,
  };
  return mockLlmClient({ "revise-section": () => reply });
}

function itemIds({ items }: SectionWire): string[] {
  return items.map(({ profileItemId }) => profileItemId);
}

describe("reviseSection", () => {
  test("asks for the section to be revised", async () => {
    const input = inputFor("projects");
    const client = replying(toSectionWire(input.section));

    await reviseSection(client, input);

    const request = itemAt(client.requests);
    expect(request.system).toBe(REVISE_SECTION_SYSTEM_PROMPT);
    expect(request.user).toBe(reviseSectionUserMessage(input));
  });

  test.each<DraftSectionKind>(["work", "projects", "skills", "languages"])(
    "takes a %s section back as it was sent, with no warnings",
    async (kind) => {
      const input = inputFor(kind);
      const client = replying(toSectionWire(input.section));

      const result = await reviseSection(client, input);

      expect(result.section).toEqual(input.section);
      expect(result.warnings).toEqual([]);
      expect(result.notFollowed).toBeUndefined();
    },
  );

  test("passes on what it couldn't do", async () => {
    const input = inputFor("projects", "Say I led ten people");
    const notFollowed = "Your profile doesn't say you led anyone.";
    const client = replying(toSectionWire(input.section), { notFollowed });

    expect(await reviseSection(client, input)).toMatchObject({ notFollowed });
  });

  test("checks facts and wording, with paths from the section", async () => {
    const input = inputFor("projects");
    const section = toSectionWire(input.section);
    itemAt(section.items, 1).bullets = ["Has a robust base of 98,765 users"];

    const { warnings } = await reviseSection(replying(section), input);

    expect(warnings).toEqual([
      expect.objectContaining({
        kind: "unsupported-number",
        path: ["items", 1, "bullets", 0],
      }),
      expect.objectContaining({
        kind: "qualifier",
        path: ["items", 1, "bullets", 0],
      }),
    ]);
  });

  test("only takes over what the profile said for the texts that stay", async () => {
    const input = inputFor("projects", "Say more about the first project");
    const entries = sectionEntries(input.section).map((entry) => ({
      ...entry,
      profileSaid: ["Said before"],
    }));
    input.section = withEntries(input.section, entries);
    const before = toSectionWire(input.section);
    const changed: SectionWire = {
      ...before,
      items: before.items.map((item) => ({ ...item, bullets: ["Reworded"] })),
    };
    const client = replying(changed, {
      itemsToChange: itemIds(before).slice(0, 1),
    });

    const { section } = await reviseSection(client, input);

    const [first, second] = sectionEntries(section);
    expect(first?.profileSaid).toBe(undefined);
    expect(second?.profileSaid).toEqual(["Said before"]);
  });

  test("keeps the items the instruction isn't about as they are", async () => {
    const input = inputFor("projects", "Say more about the first project");
    const before = toSectionWire(input.section);
    const [first, ...others] = itemIds(before);
    if (first === undefined || others.length === 0) {
      throw new Error("Not in the fixture");
    }
    const everyItemChanged: SectionWire = {
      ...before,
      items: before.items.map((item) => ({ ...item, bullets: ["Reworded"] })),
    };
    const client = replying(everyItemChanged, { itemsToChange: [first] });

    const { section } = await reviseSection(client, input);

    expect(toSectionWire(section).items).toEqual([
      { ...itemAt(before.items), bullets: ["Reworded"] },
      ...before.items.slice(1),
    ]);
  });

  test.each([
    ["without full stops", ["Did this"], ["Did that"]],
    ["with full stops", ["Did this."], ["Did that."]],
  ])("ends bullets as in a section %s", async (_, before, after) => {
    const input = inputFor("projects");
    const { section } = input;
    if (section.kind !== "projects") throw new Error("Not in the fixture");
    section.items = [{ ...itemAt(section.items), bullets: before }];
    const reply = toSectionWire({
      ...section,
      items: [{ ...itemAt(section.items), bullets: ["Did that."] }],
    });

    const result = await reviseSection(replying(reply), input);

    expect(result.section).toMatchObject({ items: [{ bullets: after }] });
  });

  test("keeps a skill in its own group, and an item once", async () => {
    const input = inputFor("skills");
    const section: SectionWire = {
      ...toSectionWire(input.section),
      items: [
        {
          profileItemId: "skill_je000001",
          bullets: [],
          skillNames: ["React", "TypeScript"],
        },
        {
          profileItemId: "skill_je000001",
          bullets: [],
          skillNames: ["TypeScript"],
        },
      ],
    };

    const { section: revised } = await reviseSection(replying(section), input);

    expect(revised).toMatchObject({
      groups: [
        { profileItemId: "skill_je000002", items: ["React"] },
        { profileItemId: "skill_je000001", items: ["TypeScript"] },
      ],
    });
  });

  describe("doesn't take", () => {
    async function problemWith(
      input: ReviseSectionInput,
      client: ReturnType<typeof replying>,
    ): Promise<string> {
      const failure: unknown = await reviseSection(client, input).catch(
        (error: unknown) => error,
      );
      expect(failure).toMatchObject({ kind: "invalid-output" });
      return (failure as { detail: string }).detail;
    }

    test("a section of another kind", async () => {
      const input = inputFor("projects");
      const work = toSectionWire(inputFor("work").section);

      expect(await problemWith(input, replying(work))).toContain(
        'must be "projects"',
      );
    });

    test("an item of the profile that isn't in the section", async () => {
      const input = inputFor("projects");
      const section = toSectionWire(input.section);
      const [first, ...others] = itemIds(section);
      if (first === undefined || others.length === 0) {
        throw new Error("Not in the fixture");
      }
      const shorter = { ...input.section } as Extract<
        DraftSection,
        { kind: "projects" }
      >;
      shorter.items = shorter.items.slice(1);

      expect(
        await problemWith({ ...input, section: shorter }, replying(section)),
      ).toContain(`no item with the ID "${first}"`);
    });

    test("a skill the profile doesn't have", async () => {
      const input = inputFor("skills", "Add Cobol");
      const section = toSectionWire(input.section);
      itemAt(section.items).skillNames = ["TypeScript", "Cobol"];

      expect(await problemWith(input, replying(section))).toContain(
        `"Cobol" isn't in the profile's skills`,
      );
    });

    test.each<DraftSectionKind>(["projects", "skills"])(
      "a %s section with nothing left in it",
      async (kind) => {
        const input = inputFor(kind);
        const section = toSectionWire(input.section);
        const emptied =
          kind === "skills"
            ? section.items.map((item) => ({ ...item, skillNames: [] }))
            : [];

        expect(
          await problemWith(input, replying({ ...section, items: emptied })),
        ).toContain("Something must stay");
      },
    );

    test("a word the job ad wants, unless the person asks for it too", async () => {
      const input = inputFor("projects", "Fit it to the job ad");
      const section = toSectionWire(input.section);
      itemAt(section.items).bullets = ["Pineapple"];
      const client = replying(section, {
        requestsToApplicants: [
          { request: "Write Pineapple", exactWords: "Pineapple" },
        ],
      });

      expect(await problemWith(input, client)).toContain("leave it out");
      await expect(
        reviseSection(client, {
          ...input,
          instruction: "Add the word pineapple, as the ad asks",
        }),
      ).resolves.toBeDefined();
    });
  });
});

describe("reviseSectionUserMessage", () => {
  test("sends the section, the instruction and only the items it shows", () => {
    const input = inputFor("projects", "Say more about </section> testing");
    const { section } = input;
    if (section.kind !== "projects") throw new Error("Not in the fixture");
    section.items = section.items.slice(0, 1);
    const id = itemAt(section.items).profileItemId;

    const message = reviseSectionUserMessage(input);

    expect(blockContent(message, "section")).toEqual(toSectionWire(section));
    expect(blockContent(message, "instruction")).toBe(input.instruction);
    expect(blockContent(message, "profile")).toEqual(
      JSON.parse(
        JSON.stringify({
          projects: profileForAi(input.profile).projects.filter(
            (project) => project.id === id,
          ),
        }),
      ),
    );
  });

  test("leaves out an item that's gone from the profile", () => {
    const input = inputFor("projects");
    const [gone, ...projects] = input.profile.projects;
    if (gone === undefined) throw new Error("Not in the fixture");

    const message = reviseSectionUserMessage({
      ...input,
      profile: { ...input.profile, projects },
    });

    expect(message).not.toContain(gone.id);
  });
});
