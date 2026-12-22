import type { Profile } from "./schemas/profile.ts";

// what to call each item when talking about it, by ID
function profileItemNames(profile: Profile): Map<string, string> {
  const names = new Map<string, string>();
  for (const item of profile.work) names.set(item.id, item.organization);
  for (const item of profile.projects) names.set(item.id, item.name);
  for (const item of profile.education) names.set(item.id, item.qualification);
  for (const item of profile.certificates) names.set(item.id, item.name);
  for (const item of profile.awards) names.set(item.id, item.title);
  for (const item of profile.volunteer) names.set(item.id, item.organization);
  for (const item of profile.skills) names.set(item.id, item.group);
  for (const item of profile.languages) names.set(item.id, item.language);
  return names;
}

export { profileItemNames };
