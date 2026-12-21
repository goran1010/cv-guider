import { describe, expect, test } from "vitest";
import { defaultPack } from "../../../../src/core/defaultPack/defaultPack.ts";
import type { CvDraft } from "../../../../src/core/schemas/draft.ts";
import type { Profile } from "../../../../src/core/schemas/profile.ts";
import {
  ADDED_SOURCES,
  fixtureAddedSource,
  FIXTURE_PERSONAS,
  fixtureDraft,
  fixtureGuidance,
  fixtureProfile,
  fixtureWorkspace,
} from "../../../../src/core/testing/fixtures.ts";
import { itemAt } from "../../../../src/core/testing/samples.ts";

// 555-0100 to 555-0199 in North America, 07700 900000 to 900999 in the UK
const FICTIONAL_PHONE = /^\+1 \d{3} 555 01\d{2}$|^\+44 7700 900\d{3}$/;

function strings(value: unknown): string[] {
  if (typeof value === "string") return [value];
  if (typeof value !== "object" || value === null) return [];
  return Object.values(value).flatMap(strings);
}

function profileItemIds(profile: Profile): Set<string> {
  const { basics, notes, ...lists } = profile;
  return new Set(
    Object.values(lists).flatMap((items: { id: string }[]) =>
      items.map(({ id }) => id),
    ),
  );
}

function referencedItemIds(draft: CvDraft): string[] {
  const inSections = draft.sections.flatMap((section) =>
    section.kind === "skills"
      ? section.groups.map(({ profileItemId }) => profileItemId)
      : section.items.map(({ profileItemId }) => profileItemId),
  );
  const inQuestions =
    draft.approach?.missingInfo.flatMap(
      ({ profileItemId }) => profileItemId ?? [],
    ) ?? [];
  return [...inSections, ...inQuestions];
}

function referencedGuidelineIds(draft: CvDraft): string[] {
  if (draft.approach === undefined) return [];
  const { recommendations, conflicts } = draft.approach;
  return [
    ...recommendations.flatMap(({ basis }) => basis.guidelineIds),
    ...conflicts.flatMap(({ guidelineIds }) => guidelineIds),
  ];
}

function isExampleDomain(url: string): boolean {
  return /(^|\.)example\.com$/.test(new URL(url).hostname);
}

describe.each(FIXTURE_PERSONAS)("fixture profile %s", (persona) => {
  test("parses with the profile schema", () => {
    expect(() => fixtureProfile(persona)).not.toThrow();
  });

  test("uses only fictional contact details", () => {
    const profile = fixtureProfile(persona);
    const text = strings(profile);
    const urls = text.filter((value) => /^https?:\/\//.test(value));

    expect(urls.length).toBeGreaterThan(0);
    expect(urls.filter((url) => !isExampleDomain(url))).toEqual([]);
    expect(
      text.filter(
        (value) => value.includes("@") && !value.endsWith("@example.com"),
      ),
    ).toEqual([]);
    const { phone } = profile.basics;
    expect(phone === undefined || FICTIONAL_PHONE.test(phone)).toBe(true);
  });

  test("returns a fresh copy on every call", () => {
    const first = fixtureProfile(persona);
    first.basics.name = "Changed";
    itemAt(first.skills).items.push("Changed");

    const second = fixtureProfile(persona);
    expect(second.basics.name).not.toBe("Changed");
    expect(itemAt(second.skills).items).not.toContain("Changed");
  });
});

describe.each(FIXTURE_PERSONAS)("fixture draft %s", (persona) => {
  test("parses with the draft schema", () => {
    expect(() => fixtureDraft(persona)).not.toThrow();
  });

  test("refers only to items in its own profile", () => {
    const ids = profileItemIds(fixtureProfile(persona));
    const referenced = referencedItemIds(fixtureDraft(persona));

    expect(referenced.length).toBeGreaterThan(0);
    expect(referenced.filter((id) => !ids.has(id))).toEqual([]);
  });

  test("bases its approach on guidelines that exist", () => {
    const ids = new Set(fixtureGuidance().guidelines.map(({ id }) => id));
    const referenced = referencedGuidelineIds(fixtureDraft(persona));
    expect(referenced.filter((id) => !ids.has(id))).toEqual([]);
  });

  test("fits in a workspace with its profile and the guidance", () => {
    expect(() => fixtureWorkspace(persona)).not.toThrow();
  });
});

describe("fixture guidance", () => {
  const { resources, guidelines } = fixtureGuidance();
  const resourceById = new Map(
    resources.map((resource) => [resource.id, resource]),
  );

  test("points every guideline and link at a resource that exists", () => {
    const references = [
      ...guidelines.flatMap(({ resourceId }) => resourceId ?? []),
      ...resources.flatMap(({ linkedFrom }) => linkedFrom ?? []),
    ];
    expect(references.filter((id) => !resourceById.has(id))).toEqual([]);
  });

  test("covers the cases the guidance panel has to show", () => {
    expect(new Set(guidelines.map(({ origin }) => origin))).toEqual(
      new Set(["default-pack", "extracted", "user"]),
    );
    expect(resources.some(({ linkedFrom }) => linkedFrom !== undefined)).toBe(
      true,
    );
    expect(guidelines.some(({ caveat }) => caveat !== undefined)).toBe(true);
    expect(
      guidelines.some(
        ({ origin, resourceId }) =>
          origin === "user" && resourceId === undefined,
      ),
    ).toBe(true);
  });

  test("quotes extracted guidelines word for word from their source", () => {
    const misquoted = guidelines.filter((guideline) => {
      if (guideline.origin !== "extracted" || guideline.quote === undefined) {
        return false;
      }
      const content = resourceById.get(guideline.resourceId)?.content;
      return content?.includes(guideline.quote) !== true;
    });
    expect(misquoted.map(({ id }) => id)).toEqual([]);
  });

  test("keeps a note used as-is as one guideline with the note's text", () => {
    const asIs = guidelines.flatMap(({ origin, resourceId, text }) =>
      origin === "user" && resourceId !== undefined
        ? [{ text, source: resourceById.get(resourceId) }]
        : [],
    );
    expect(asIs.length).toBeGreaterThan(0);
    for (const { text, source } of asIs) {
      expect(source).toMatchObject({ kind: "note", content: text });
    }
  });

  test("returns a fresh copy on every call", () => {
    itemAt(fixtureGuidance().guidelines).text = "Changed";
    expect(itemAt(fixtureGuidance().guidelines).text).not.toBe("Changed");
  });
});

describe.each(ADDED_SOURCES)("added source %s", (name) => {
  test("fits next to the default pack, all of it on", () => {
    const { resources, guidelines } = fixtureAddedSource(name);
    const pack = defaultPack();
    const ids = [...pack.guidelines, ...guidelines].map(({ id }) => id);

    expect(new Set(ids).size).toBe(ids.length);
    expect(guidelines.every(({ enabled }) => enabled)).toBe(true);
    expect(new Set(guidelines.map(({ resourceId }) => resourceId))).toEqual(
      new Set(resources.map(({ id }) => id)),
    );
  });
});
