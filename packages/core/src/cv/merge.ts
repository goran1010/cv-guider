import { normalizeSkill } from "../fact-check.ts";
import type {
  BulletSectionKind,
  CvDraft,
  DraftSection,
} from "../schemas/draft.ts";
import type { CvLanguage } from "../schemas/preferences.ts";
import type { Profile } from "../schemas/profile.ts";
import { formatPeriod } from "./dates.ts";
import { cvLabels, type CvLabels } from "./labels.ts";

export interface CvLink {
  label: string;
  url: string;
}

export interface CvEntry {
  id: string;
  title: string;
  subtitle?: string;
  location?: string;
  // formatted in the CV's language, with the raw dates beside it for other tools
  period?: string;
  startDate?: string;
  endDate?: string;
  links: CvLink[];
  technologies: string[];
  bullets: string[];
}

export type CvSection =
  | {
      [Kind in BulletSectionKind]: {
        kind: Kind;
        title: string;
        entries: CvEntry[];
      };
    }[BulletSectionKind]
  | {
      kind: "skills";
      title: string;
      groups: { id: string; name: string; skills: string[] }[];
    }
  | {
      kind: "languages";
      title: string;
      languages: { id: string; language: string; level: string }[];
    };

export interface CvDocument {
  language: CvLanguage;
  name: string;
  headline?: string;
  contact: {
    email?: string;
    phone?: string;
    location?: string;
    links: CvLink[];
  };
  // a JPEG data URL, which only the PDF shows
  photo?: string;
  summary?: string;
  sections: CvSection[];
}

// the facts a CV shows about a profile item
export interface ProfileEntry {
  id: string;
  title: string;
  subtitle?: string | undefined;
  location?: string | undefined;
  startDate?: string | undefined;
  endDate?: string | undefined;
  links: CvLink[];
  technologies: string[];
}

// keys that may hold undefined become optional and are dropped when undefined,
// so the result fits types with exact optional properties
type WithoutUndefined<T> = {
  [K in keyof T as undefined extends T[K] ? never : K]: T[K];
} & {
  [K in keyof T as undefined extends T[K] ? K : never]?: Exclude<
    T[K],
    undefined
  >;
};

function withoutUndefined<T extends object>(value: T): WithoutUndefined<T> {
  return Object.fromEntries(
    Object.entries(value).filter(([, entry]) => entry !== undefined),
  ) as WithoutUndefined<T>;
}

export function profileEntries(
  profile: Profile,
  kind: BulletSectionKind,
): ProfileEntry[] {
  switch (kind) {
    case "work":
      return profile.work.map((job) => ({
        id: job.id,
        title: job.role,
        subtitle: job.organization,
        location: job.location,
        startDate: job.startDate,
        endDate: job.endDate,
        links: [],
        technologies: [],
      }));
    case "projects":
      return profile.projects.map((project) => ({
        id: project.id,
        title: project.name,
        subtitle: project.role,
        startDate: project.startDate,
        endDate: project.endDate,
        links: [
          ...(project.url === undefined
            ? []
            : [{ label: "Website", url: project.url }]),
          ...(project.repoUrl === undefined
            ? []
            : [{ label: "Code", url: project.repoUrl }]),
        ],
        technologies: project.technologies,
      }));
    case "education":
      return profile.education.map((entry) => ({
        id: entry.id,
        title: entry.qualification,
        subtitle: entry.institution,
        startDate: entry.startDate,
        endDate: entry.endDate,
        links: [],
        technologies: [],
      }));
    case "certificates":
      return profile.certificates.map((certificate) => ({
        id: certificate.id,
        title: certificate.name,
        subtitle: certificate.issuer,
        endDate: certificate.date,
        links:
          certificate.url === undefined
            ? []
            : [{ label: "Verify", url: certificate.url }],
        technologies: [],
      }));
    case "awards":
      return profile.awards.map((award) => ({
        id: award.id,
        title: award.title,
        subtitle: award.awarder,
        endDate: award.date,
        links: [],
        technologies: [],
      }));
    case "volunteer":
      return profile.volunteer.map((entry) => ({
        id: entry.id,
        title: entry.role,
        subtitle: entry.organization,
        startDate: entry.startDate,
        endDate: entry.endDate,
        links: [],
        technologies: [],
      }));
  }
}

function filled(texts: string[]): string[] {
  return texts.filter((text) => text.trim() !== "");
}

function mergeSection(
  section: DraftSection,
  profile: Profile,
  language: string,
  labels: CvLabels,
): CvSection | undefined {
  const title = section.title ?? labels.sections[section.kind];

  if (section.kind === "skills") {
    const groups = section.groups.flatMap(({ profileItemId, items }) => {
      const group = profile.skills.find(({ id }) => id === profileItemId);
      if (!group) return [];
      // the profile's spelling, and only names the profile has
      const known = new Map(
        group.items.map((skill) => [normalizeSkill(skill), skill]),
      );
      const skills = [
        ...new Set(
          items.flatMap((item) => known.get(normalizeSkill(item)) ?? []),
        ),
      ];
      return skills.length > 0
        ? [{ id: group.id, name: group.group, skills }]
        : [];
    });
    return groups.length > 0 ? { kind: "skills", title, groups } : undefined;
  }

  if (section.kind === "languages") {
    const languages = section.items.flatMap(({ profileItemId }) => {
      const entry = profile.languages.find(({ id }) => id === profileItemId);
      return entry
        ? [{ id: entry.id, language: entry.language, level: entry.level }]
        : [];
    });
    return languages.length > 0
      ? { kind: "languages", title, languages }
      : undefined;
  }

  const sources = profileEntries(profile, section.kind);
  const entries = section.items.flatMap(({ profileItemId, bullets }) => {
    const source = sources.find(({ id }) => id === profileItemId);
    if (!source) return [];
    const period = formatPeriod(source.startDate, source.endDate, {
      language,
      present: labels.present,
    });
    return [withoutUndefined({ ...source, period, bullets: filled(bullets) })];
  });
  return entries.length > 0
    ? { kind: section.kind, title, entries }
    : undefined;
}

// The single input for every CV format: the draft's choices and prose, with every
// fact (names, titles, dates, organizations, links, contacts) taken from the profile.
// References to items the profile doesn't have are left out.
export function mergeCv(draft: CvDraft, profile: Profile): CvDocument {
  const { language } = draft.preferences;
  const labels = cvLabels(language);
  const { basics } = profile;

  return withoutUndefined({
    language,
    name: basics.name,
    headline: draft.headline ?? basics.headline,
    contact: withoutUndefined({
      email: basics.email,
      phone: basics.phone,
      location: basics.location,
      links: basics.links,
    }),
    photo: draft.hidePhoto === true ? undefined : basics.photo,
    summary: draft.summary,
    sections: draft.sections.flatMap(
      (section) => mergeSection(section, profile, language, labels) ?? [],
    ),
  });
}
