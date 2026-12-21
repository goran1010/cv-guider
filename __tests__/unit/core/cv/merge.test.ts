import { describe, expect, test } from "vitest";
import type { CvDraft } from "../../../../src/core/schemas/draft.ts";
import {
  FIXTURE_PERSONAS,
  fixtureDraft,
  fixtureProfile,
} from "../../../../src/core/testing/fixtures.ts";
import { itemAt, SAMPLE_PHOTO } from "../../../../src/core/testing/samples.ts";
import { mergeCv, type CvSection } from "../../../../src/core/cv/merge.ts";

function sectionOf<Kind extends CvSection["kind"]>(
  sections: CvSection[],
  kind: Kind,
): Extract<CvSection, { kind: Kind }> {
  const section = sections.find(
    (candidate): candidate is Extract<CvSection, { kind: Kind }> =>
      candidate.kind === kind,
  );
  if (!section) throw new Error(`no ${kind} section`);
  return section;
}

function jordan(change: (draft: CvDraft) => void = () => undefined) {
  const draft = fixtureDraft("self-taught-developer");
  change(draft);
  return mergeCv(draft, fixtureProfile("self-taught-developer"));
}

describe("mergeCv", () => {
  test("takes the name and contact details from the profile", () => {
    const cv = jordan();

    expect(cv.name).toBe("Jordan Ellis");
    expect(cv.contact).toEqual({
      email: "jordan.ellis@example.com",
      phone: "+1 503 555 0142",
      location: "Portland, Oregon",
      links: [
        { label: "GitHub", url: "https://git.example.com/jordan-ellis" },
        { label: "Portfolio", url: "https://jordan-ellis.example.com" },
      ],
    });
  });

  test("shows the profile's photo unless the CV hides it", () => {
    const draft = fixtureDraft("self-taught-developer");
    const profile = fixtureProfile("self-taught-developer");
    profile.basics.photo = SAMPLE_PHOTO;

    expect(mergeCv(draft, profile).photo).toBe(SAMPLE_PHOTO);
    expect(mergeCv({ ...draft, hidePhoto: true }, profile)).not.toHaveProperty(
      "photo",
    );
    expect(
      mergeCv(draft, fixtureProfile("self-taught-developer")),
    ).not.toHaveProperty("photo");
  });

  test("uses the draft's headline, else the profile's", () => {
    expect(jordan().headline).toBe(
      "Frontend developer who builds fast, accessible websites",
    );
    expect(
      jordan((draft) => {
        delete draft.headline;
      }).headline,
    ).toBe("Self-taught frontend developer");
  });

  test("keeps the draft's section order and titles, with default titles otherwise", () => {
    expect(jordan().sections.map(({ kind, title }) => [kind, title])).toEqual([
      ["projects", "Open source and projects"],
      ["work", "Experience"],
      ["volunteer", "Volunteering"],
      ["skills", "Skills"],
      ["certificates", "Certificates"],
      ["languages", "Languages"],
    ]);
  });

  test("merges each entry's facts from the profile with the draft's bullets", () => {
    const draft = fixtureDraft("self-taught-developer");
    const work = sectionOf(
      mergeCv(draft, fixtureProfile("self-taught-developer")).sections,
      "work",
    );
    const draftWork = draft.sections.find((section) => section.kind === "work");

    expect(itemAt(work.entries)).toEqual({
      id: "work_je000001",
      title: "Frontend developer",
      subtitle: "Maple Street Digital",
      location: "Remote",
      startDate: "2023-02",
      period: "Feb 2023 - Present",
      links: [],
      technologies: [],
      bullets:
        draftWork?.kind === "work" ? itemAt(draftWork.items).bullets : [],
    });
  });

  test("gives projects their links and technologies", () => {
    const projects = sectionOf(jordan().sections, "projects");
    const profile = fixtureProfile("self-taught-developer");
    const first = itemAt(profile.projects);

    expect(itemAt(projects.entries)).toMatchObject({
      title: first.name,
      technologies: first.technologies,
    });
    expect(itemAt(projects.entries).links.map(({ url }) => url)).toEqual(
      [first.url, first.repoUrl].filter((url) => url !== undefined),
    );
  });

  test("prints skill names as the profile spells them and drops unknown ones", () => {
    const cv = jordan((draft) => {
      const skills = draft.sections.find(
        (section) => section.kind === "skills",
      );
      if (skills?.kind !== "skills") throw new Error("no skills");
      skills.groups = [
        {
          profileItemId: "skill_je000002",
          items: ["react", " node.js", "React", "Kubernetes"],
        },
      ];
    });

    expect(sectionOf(cv.sections, "skills").groups).toEqual([
      {
        id: "skill_je000002",
        name: "Frameworks and tools",
        skills: ["React", "Node.js"],
      },
    ]);
  });

  test("leaves out items the profile doesn't have and sections left empty", () => {
    const cv = jordan((draft) => {
      for (const section of draft.sections) {
        if (section.kind === "certificates") {
          section.items = [{ profileItemId: "cert_unknown1", bullets: [] }];
        }
        if (section.kind === "work") {
          section.items.unshift({
            profileItemId: "work_unknown1",
            bullets: ["x"],
          });
        }
      }
    });

    expect(cv.sections.map(({ kind }) => kind)).not.toContain("certificates");
    expect(sectionOf(cv.sections, "work").entries.map(({ id }) => id)).toEqual([
      "work_je000001",
      "work_je000002",
    ]);
  });

  test("drops blank bullets", () => {
    const cv = jordan((draft) => {
      const work = draft.sections.find((section) => section.kind === "work");
      if (work?.kind !== "work") throw new Error("no work");
      itemAt(work.items).bullets = ["Shipped it", " ", ""];
    });

    expect(itemAt(sectionOf(cv.sections, "work").entries).bullets).toEqual([
      "Shipped it",
    ]);
  });

  test.each(FIXTURE_PERSONAS)(
    "has no undefined values for %s, so JSON keeps everything",
    (persona) => {
      const cv = mergeCv(fixtureDraft(persona), fixtureProfile(persona));

      expect(JSON.parse(JSON.stringify(cv))).toEqual(cv);
    },
  );

  test.each(FIXTURE_PERSONAS)(
    "takes every entry title for %s from the profile",
    (persona) => {
      const profile = fixtureProfile(persona);
      const titles = new Set([
        ...profile.work.map(({ role }) => role),
        ...profile.projects.map(({ name }) => name),
        ...profile.education.map(({ qualification }) => qualification),
        ...profile.certificates.map(({ name }) => name),
        ...profile.awards.map(({ title }) => title),
        ...profile.volunteer.map(({ role }) => role),
      ]);

      const cv = mergeCv(fixtureDraft(persona), profile);

      for (const section of cv.sections) {
        if (section.kind !== "skills" && section.kind !== "languages") {
          for (const entry of section.entries)
            expect(titles).toContain(entry.title);
        }
      }
    },
  );
});
