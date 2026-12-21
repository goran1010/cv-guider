import { formatPeriod, type Profile } from "../../../core/index.ts";

interface FoundEntry {
  id: string;
  title: string;
  // dates, a place, links
  facts: string[];
  text: string;
  points: string[];
  // what Your info needs and the CV didn't say
  missing: string[];
}

type ItemKind = Exclude<keyof Profile, "basics" | "notes">;

interface FoundGroup {
  kind: ItemKind;
  entries: FoundEntry[];
}

function known(...facts: (string | undefined)[]): string[] {
  const given: string[] = [];
  for (const fact of facts) {
    if (fact !== undefined && fact !== "") given.push(fact);
  }
  return given;
}

// a job the CV gives no start for has an empty one, for the person to fill in
function dates(
  start: string | undefined,
  end: string | undefined,
): string | undefined {
  return formatPeriod(start === "" ? undefined : start, end, {
    language: "en",
    present: "now",
  });
}

function missing(needed: Record<string, string>): string[] {
  const names: string[] = [];
  for (const [name, value] of Object.entries(needed)) {
    if (value === "") names.push(name);
  }
  return names;
}

// what was found, as something to read: the same for every kind of item
function foundEntries(found: Profile): FoundGroup[] {
  const groups: FoundGroup[] = [
    {
      kind: "projects",
      entries: found.projects.map((item) => ({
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
        missing: [],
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
        id: item.id,
        title: known(item.qualification, item.institution).join(", "),
        facts: known(dates(item.startDate, item.endDate)),
        text: item.notes ?? "",
        points: [],
        missing: missing({
          qualification: item.qualification,
          institution: item.institution,
        }),
      })),
    },
    {
      kind: "skills",
      entries: found.skills.map((item) => ({
        id: item.id,
        title: item.group,
        facts: [],
        text: item.items.join(", "),
        points: [],
        missing: [],
      })),
    },
    {
      kind: "languages",
      entries: found.languages.map((item) => ({
        id: item.id,
        title: item.language,
        facts: known(item.level),
        text: "",
        points: [],
        missing: missing({ level: item.level }),
      })),
    },
    {
      kind: "certificates",
      entries: found.certificates.map((item) => ({
        id: item.id,
        title: item.name,
        facts: known(item.issuer, dates(undefined, item.date), item.url),
        text: "",
        points: [],
        missing: [],
      })),
    },
    {
      kind: "awards",
      entries: found.awards.map((item) => ({
        id: item.id,
        title: item.title,
        facts: known(item.awarder, dates(undefined, item.date)),
        text: item.description ?? "",
        points: [],
        missing: [],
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

export { foundEntries };
export type { FoundEntry };
