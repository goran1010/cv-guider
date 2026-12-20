import type { Profile } from "./schemas/profile.ts";

// what to call each item when talking about it, by ID
export function profileItemNames(profile: Profile): Map<string, string> {
  return new Map([
    ...profile.work.map((item) => [item.id, item.organization] as const),
    ...profile.projects.map((item) => [item.id, item.name] as const),
    ...profile.education.map((item) => [item.id, item.qualification] as const),
    ...profile.certificates.map((item) => [item.id, item.name] as const),
    ...profile.awards.map((item) => [item.id, item.title] as const),
    ...profile.volunteer.map((item) => [item.id, item.organization] as const),
    ...profile.skills.map((item) => [item.id, item.group] as const),
    ...profile.languages.map((item) => [item.id, item.language] as const),
  ]);
}
