import { formatPeriod, type Profile } from "../../../core/index.ts";
import { emptyAsAbsent } from "../../../utils/update.ts";

export interface FoundEntry {
  id: string;
  title: string;
  // dates, a place, links
  facts: string[];
  text: string;
  points: string[];
  // what Your info needs and the CV didn't say
  missing: string[];
}

export type ItemKind = Exclude<keyof Profile, "basics" | "notes">;

const known = (...facts: (string | undefined)[]) =>
  facts.filter((fact) => fact !== undefined && fact !== "") as string[];

const dates = (start: string | undefined, end: string | undefined) =>
  formatPeriod(start === undefined ? undefined : emptyAsAbsent(start), end, {
    language: "en",
    present: "now",
  });

const missing = (needed: Record<string, string>) =>
  Object.entries(needed).flatMap(([name, value]) =>
    value === "" ? [name] : [],
  );

const NONE = { facts: [], text: "", points: [], missing: [] };

// what was found, as something to read: the same for every kind of item
export function foundEntries(
  found: Profile,
): { kind: ItemKind; entries: FoundEntry[] }[] {
  const groups: { kind: ItemKind; entries: FoundEntry[] }[] = [
    {
      kind: "projects",
      entries: found.projects.map((item) => ({
        ...NONE,
        id: item.id,
        title: item.name,
        facts: known(
          item.role,
          dates(item.startDate, item.endDate),
          item.url,
          item.repoUrl,
          item.technologies.join(", "),
        ),
        text: item.description,
        points: item.highlights,
      })),
    },
    {
      kind: "work",
      entries: found.work.map((item) => ({
        id: item.id,
        title: known(item.role, item.organization).join(", "),
        facts: known(dates(item.startDate, item.endDate), item.location),
        text: item.description,
        points: item.highlights,
        missing: missing({
          role: item.role,
          organization: item.organization,
          start: item.startDate,
        }),
      })),
    },
    {
      kind: "education",
      entries: found.education.map((item) => ({
        ...NONE,
        id: item.id,
        title: known(item.qualification, item.institution).join(", "),
        facts: known(dates(item.startDate, item.endDate)),
        text: item.notes ?? "",
        missing: missing({
          qualification: item.qualification,
          institution: item.institution,
        }),
      })),
    },
    {
      kind: "skills",
      entries: found.skills.map((item) => ({
        ...NONE,
        id: item.id,
        title: item.group,
        text: item.items.join(", "),
      })),
    },
    {
      kind: "languages",
      entries: found.languages.map((item) => ({
        ...NONE,
        id: item.id,
        title: item.language,
        facts: known(item.level),
        missing: missing({ level: item.level }),
      })),
    },
    {
      kind: "certificates",
      entries: found.certificates.map((item) => ({
        ...NONE,
        id: item.id,
        title: item.name,
        facts: known(item.issuer, dates(undefined, item.date), item.url),
      })),
    },
    {
      kind: "awards",
      entries: found.awards.map((item) => ({
        ...NONE,
        id: item.id,
        title: item.title,
        facts: known(item.awarder, dates(undefined, item.date)),
        text: item.description ?? "",
      })),
    },
    {
      kind: "volunteer",
      entries: found.volunteer.map((item) => ({
        id: item.id,
        title: known(item.role, item.organization).join(", "),
        facts: known(dates(item.startDate, item.endDate)),
        text: item.description,
        points: item.highlights,
        missing: missing({ role: item.role, organization: item.organization }),
      })),
    },
  ];
  return groups.filter(({ entries }) => entries.length > 0);
}
