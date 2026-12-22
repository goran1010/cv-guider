import * as z from "zod";
import addedSources from "../../../fixtures/added-sources.json" with { type: "json" };
import careerChangerDraft from "../../../fixtures/drafts/career-changer.json" with { type: "json" };
import firstDeveloperJobDraft from "../../../fixtures/drafts/first-developer-job.json" with { type: "json" };
import graduateDraft from "../../../fixtures/drafts/graduate.json" with { type: "json" };
import selfTaughtDeveloperDraft from "../../../fixtures/drafts/self-taught-developer.json" with { type: "json" };
import guidance from "../../../fixtures/guidance.json" with { type: "json" };
import careerChanger from "../../../fixtures/profiles/career-changer.json" with { type: "json" };
import firstDeveloperJob from "../../../fixtures/profiles/first-developer-job.json" with { type: "json" };
import graduate from "../../../fixtures/profiles/graduate.json" with { type: "json" };
import selfTaughtDeveloper from "../../../fixtures/profiles/self-taught-developer.json" with { type: "json" };
import { withCvsInStep } from "../cv/followProfile.ts";
import { defaultPack } from "../defaultPack/defaultPack.ts";
import { uniqueIdList } from "../id.ts";
import { cvDraftSchema, type CvDraft } from "../schemas/draft.ts";
import { guidelineSchema } from "../schemas/guideline.ts";
import { profileSchema, type Profile } from "../schemas/profile.ts";
import { resourceSchema } from "../schemas/resource.ts";
import {
  WORKSPACE_SCHEMA_VERSION,
  workspaceSchema,
  type Workspace,
} from "../schemas/workspace.ts";

const FIXTURE_TIME = "2026-12-15T09:00:00.000Z";

const FIXTURE_PERSONAS = [
  "first-developer-job",
  "self-taught-developer",
  "graduate",
  "career-changer",
] as const;

type FixturePersona = (typeof FIXTURE_PERSONAS)[number];

const personas: Record<FixturePersona, { profile: unknown; draft: unknown }> = {
  "first-developer-job": {
    profile: firstDeveloperJob,
    draft: firstDeveloperJobDraft,
  },
  "self-taught-developer": {
    profile: selfTaughtDeveloper,
    draft: selfTaughtDeveloperDraft,
  },
  graduate: { profile: graduate, draft: graduateDraft },
  "career-changer": { profile: careerChanger, draft: careerChangerDraft },
};

const guidanceSchema = z.strictObject({
  resources: uniqueIdList(resourceSchema),
  guidelines: uniqueIdList(guidelineSchema),
});

type FixtureGuidance = z.infer<typeof guidanceSchema>;

const PACK_SOURCES = new Set(["res_dp000001", "res_dp000005"]);

function fixtureProfile(persona: FixturePersona): Profile {
  return profileSchema.parse(structuredClone(personas[persona].profile));
}

function fixtureDraft(persona: FixturePersona): CvDraft {
  return cvDraftSchema.parse(structuredClone(personas[persona].draft));
}

// a lesson, the article it links, and the made-up sources and guidelines of a person
function fixtureGuidance(): FixtureGuidance {
  const pack = defaultPack();
  const own = guidanceSchema.parse(structuredClone(guidance));
  return guidanceSchema.parse({
    resources: [
      ...pack.resources.filter(({ id }) => PACK_SOURCES.has(id)),
      ...own.resources,
    ],
    guidelines: [
      ...pack.guidelines.filter(({ resourceId = "" }) =>
        PACK_SOURCES.has(resourceId),
      ),
      ...own.guidelines,
    ],
  });
}

// made-up sources a person might add: one that contradicts the default advice, one that
// brings something new and one that only repeats it
const ADDED_SOURCES = ["opposite", "something-new", "repeats"] as const;

type AddedSource = (typeof ADDED_SOURCES)[number];

function fixtureAddedSource(name: AddedSource): FixtureGuidance {
  const { resource, guidelines } = structuredClone(addedSources[name]);
  return guidanceSchema.parse({ resources: [resource], guidelines });
}

function fixtureWorkspace(persona: FixturePersona): Workspace {
  return withCvsInStep(
    workspaceSchema.parse({
      schemaVersion: WORKSPACE_SCHEMA_VERSION,
      profile: fixtureProfile(persona),
      ...fixtureGuidance(),
      drafts: [fixtureDraft(persona)],
      updatedAt: FIXTURE_TIME,
    }),
  );
}

export {
  ADDED_SOURCES,
  FIXTURE_PERSONAS,
  FIXTURE_TIME,
  fixtureAddedSource,
  fixtureDraft,
  fixtureGuidance,
  fixtureProfile,
  fixtureWorkspace,
};
export type { AddedSource, FixtureGuidance, FixturePersona };
