import { normalizeSkill } from "../factCheck.ts";
import type {
  BulletSectionKind,
  CvDraft,
  DraftSection,
} from "../schemas/draft.ts";
import type { CvLanguage } from "../schemas/preferences.ts";
import type { Profile } from "../schemas/profile.ts";
import { formatPeriod } from "./dates.ts";
import { cvLabels, type CvLabels } from "./labels.ts";

interface CvLink {
  label: string;
  url: string;
}

// What's undefined is left out of the exports, as JSON leaves it out.
interface CvEntry {
  id: string;
  title: string;
  subtitle?: string | undefined;
  location?: string | undefined;
  // formatted in the CV's language, with the raw dates beside it for other tools
  period?: string | undefined;
  startDate?: string | undefined;
  endDate?: string | undefined;
  links: CvLink[];
  technologies: string[];
  bullets: string[];
}

interface CvSkillGroup {
  id: string;
  name: string;
  skills: string[];
}

interface CvSpokenLanguage {
  id: string;
  language: string;
  level: string;
}

type CvSection =
  | {
      [Kind in BulletSectionKind]: {
        kind: Kind;
        title: string;
        entries: CvEntry[];
      };
    }[BulletSectionKind]
  | { kind: "skills"; title: string; groups: CvSkillGroup[] }
  | { kind: "languages"; title: string; languages: CvSpokenLanguage[] };

interface CvDocument {
  language: CvLanguage;
  name: string;
  headline?: string | undefined;
  contact: {
    email?: string | undefined;
    phone?: string | undefined;
    location?: string | undefined;
    links: CvLink[];
  };
  // a JPEG data URL, which only the PDF and the Word file show
  photo?: string | undefined;
  summary?: string | undefined;
  sections: CvSection[];
}

// the facts a CV shows about a profile item
interface ProfileEntry {
  id: string;
  title: string;
  subtitle?: string | undefined;
  location?: string | undefined;
  startDate?: string | undefined;
  endDate?: string | undefined;
  links: CvLink[];
  technologies: string[];
}

function profileEntries(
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
      return profile.projects.map((project) => {
        const links: CvLink[] = [];
        if (project.url !== undefined) {
          links.push({ label: "Website", url: project.url });
        }
        if (project.repoUrl !== undefined) {
          links.push({ label: "Code", url: project.repoUrl });
        }
        return {
          id: project.id,
          title: project.name,
          subtitle: project.role,
          startDate: project.startDate,
          endDate: project.endDate,
          links,
          technologies: project.technologies,
        };
      });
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
    const groups: CvSkillGroup[] = [];
    for (const { profileItemId, items } of section.groups) {
      const group = profile.skills.find(({ id }) => id === profileItemId);
      if (group === undefined) continue;
      // the profile's spelling, and only names the profile has
      const known = new Map(
        group.items.map((skill) => [normalizeSkill(skill), skill]),
      );
      const skills = new Set<string>();
      for (const item of items) {
        const skill = known.get(normalizeSkill(item));
        if (skill !== undefined) skills.add(skill);
      }
      if (skills.size > 0) {
        groups.push({ id: group.id, name: group.group, skills: [...skills] });
      }
    }
    if (groups.length === 0) return undefined;
    return { kind: "skills", title, groups };
  }

  if (section.kind === "languages") {
    const languages: CvSpokenLanguage[] = [];
    for (const { profileItemId } of section.items) {
      const entry = profile.languages.find(({ id }) => id === profileItemId);
      if (entry !== undefined) {
        languages.push({
          id: entry.id,
          language: entry.language,
          level: entry.level,
        });
      }
    }
    if (languages.length === 0) return undefined;
    return { kind: "languages", title, languages };
  }

  const sources = profileEntries(profile, section.kind);
  const entries: CvEntry[] = [];
  for (const { profileItemId, bullets } of section.items) {
    const source = sources.find(({ id }) => id === profileItemId);
    if (source === undefined) continue;
    const period = formatPeriod(source.startDate, source.endDate, {
      language,
      present: labels.present,
    });
    entries.push({ ...source, period, bullets: filled(bullets) });
  }
  if (entries.length === 0) return undefined;
  return { kind: section.kind, title, entries };
}

// The single input for every CV format: the draft's choices and prose, with every
// fact (names, titles, dates, organizations, links, contacts) taken from the profile.
// References to items the profile doesn't have are left out.
function mergeCv(draft: CvDraft, profile: Profile): CvDocument {
  const { language } = draft.preferences;
  const labels = cvLabels(language);
  const { basics } = profile;

  const sections: CvSection[] = [];
  for (const section of draft.sections) {
    const merged = mergeSection(section, profile, language, labels);
    if (merged !== undefined) sections.push(merged);
  }
  return {
    language,
    name: basics.name,
    headline: draft.headline ?? basics.headline,
    contact: {
      email: basics.email,
      phone: basics.phone,
      location: basics.location,
      links: basics.links,
    },
    photo: draft.hidePhoto === true ? undefined : basics.photo,
    summary: draft.summary,
    sections,
  };
}

export { mergeCv, profileEntries };
export type { CvDocument, CvEntry, CvLink, CvSection, ProfileEntry };
