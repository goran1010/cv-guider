import type { Profile } from "./schemas/profile.ts";
import { timeSpan } from "./timeSpan.ts";

// Every field is named on purpose: a field added to the profile later stays out until it's listed here.
function profileForAi(profile: Profile, now = new Date()) {
  return {
    work: profile.work.map(
      ({
        id,
        organization,
        role,
        startDate,
        endDate,
        description,
        highlights,
      }) => ({
        id,
        organization,
        role,
        startDate,
        endDate,
        ...timeSpan({ startDate, endDate }, now),
        description,
        highlights,
      }),
    ),
    projects: profile.projects.map(
      ({
        id,
        name,
        kind,
        role,
        startDate,
        endDate,
        description,
        technologies,
        highlights,
      }) => ({
        id,
        name,
        kind,
        role,
        startDate,
        endDate,
        ...timeSpan({ startDate, endDate }, now),
        description,
        technologies,
        highlights,
      }),
    ),
    education: profile.education.map(
      ({ id, institution, qualification, startDate, endDate, notes }) => ({
        id,
        institution,
        qualification,
        startDate,
        endDate,
        ...timeSpan({ startDate, endDate }, now),
        notes,
      }),
    ),
    certificates: profile.certificates.map(({ id, name, issuer, date }) => ({
      id,
      name,
      issuer,
      date,
    })),
    awards: profile.awards.map(({ id, title, awarder, date, description }) => ({
      id,
      title,
      awarder,
      date,
      description,
    })),
    volunteer: profile.volunteer.map(
      ({
        id,
        organization,
        role,
        startDate,
        endDate,
        description,
        highlights,
      }) => ({
        id,
        organization,
        role,
        startDate,
        endDate,
        ...timeSpan({ startDate, endDate }, now),
        description,
        highlights,
      }),
    ),
    languages: profile.languages.map(({ id, language, level }) => ({
      id,
      language,
      level,
    })),
    skills: profile.skills.map(({ id, group, items }) => ({
      id,
      group,
      items,
    })),
    notes: profile.notes,
  };
}

type ProfileForAi = ReturnType<typeof profileForAi>;

export { profileForAi };
export type { ProfileForAi };
