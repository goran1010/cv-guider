import careerChanger from "../../../../fixtures/profiles/career-changer.json" with { type: "json" };
import graduate from "../../../../fixtures/profiles/graduate.json" with { type: "json" };
import selfTaughtDeveloper from "../../../../fixtures/profiles/self-taught-developer.json" with { type: "json" };
import { profileSchema, type Profile } from "../schemas/profile.ts";

export const FIXTURE_TIME = "2026-12-15T09:00:00.000Z";

export const FIXTURE_PERSONAS = [
  "self-taught-developer",
  "graduate",
  "career-changer",
] as const;

export type FixturePersona = (typeof FIXTURE_PERSONAS)[number];

const profiles: Record<FixturePersona, unknown> = {
  "self-taught-developer": selfTaughtDeveloper,
  graduate,
  "career-changer": careerChanger,
};

export function fixtureProfile(persona: FixturePersona): Profile {
  return profileSchema.parse(structuredClone(profiles[persona]));
}
