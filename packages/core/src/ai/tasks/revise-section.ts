import { factCheck, type FactWarning } from "../../fact-check.ts";
import { asBullet } from "../../cv/new-draft.ts";
import {
  sameTexts,
  sectionEntries,
  withEntryTexts,
} from "../../cv/section-entries.ts";
import { profileForAi } from "../../profile-for-ai.ts";
import type { DraftSection } from "../../schemas/draft.ts";
import type { Guideline } from "../../schemas/guideline.ts";
import type { CvPreferences } from "../../schemas/preferences.ts";
import type { Profile } from "../../schemas/profile.ts";
import { styleCheck, type StyleWarning } from "../../style-check.ts";
import type { LlmClient, TokenUsage } from "../client.ts";
import {
  reviseSectionSchemaFor,
  withSkillsInTheirGroups,
  withoutRepeats,
} from "../known-ids.ts";
import { fromSectionWire, toSectionWire } from "../map.ts";
import { REVISE_SECTION_SYSTEM_PROMPT } from "../prompts/revise-section.ts";
import type { SectionWire } from "../wire.ts";
import { dataBlock, guidelinesBlock, preferencesBlocks } from "./blocks.ts";

export interface ReviseSectionInput {
  profile: Profile;
  // only enabled guidelines are sent
  guidelines: readonly Guideline[];
  preferences: CvPreferences;
  section: DraftSection;
  instruction: string;
}

export interface ReviseSectionOptions {
  temperature?: number;
  signal?: AbortSignal;
  now?: string;
}

export interface ReviseSectionResult {
  section: DraftSection;
  // what the instruction asked for that isn't there and why, written to the person
  notFollowed?: string;
  // their paths start at the section
  warnings: (FactWarning | StyleWarning)[];
  usage: TokenUsage;
  attempts: number;
}

// an item deleted from the profile since has no facts to revise it with
function sectionToSend({
  profile,
  section,
}: Pick<ReviseSectionInput, "profile" | "section">): SectionWire {
  const items: readonly { id: string }[] = profile[section.kind];
  const wire = toSectionWire(section);
  return {
    ...wire,
    items: wire.items.filter(({ profileItemId }) =>
      items.some(({ id }) => id === profileItemId),
    ),
  };
}

function itemsShown<Item extends { id: string }>(
  { items: shown }: SectionWire,
  items: readonly Item[],
): Item[] {
  return items.filter(({ id }) =>
    shown.some(({ profileItemId }) => profileItemId === id),
  );
}

// Models touch up wording they weren't asked about, so the app holds on to it: the bullets
// of items the instruction isn't about, and whether bullets end in a full stop.
function withOtherBulletsKept(
  section: SectionWire,
  before: SectionWire,
  itemsToChange: readonly string[],
): SectionWire {
  if (section.kind === "skills") return section;
  const bulletsBefore = before.items.flatMap(({ bullets }) => bullets);
  return {
    ...section,
    items: section.items.map((item) => {
      const itemBefore = before.items.find(
        ({ profileItemId }) => profileItemId === item.profileItemId,
      );
      return itemBefore && !itemsToChange.includes(item.profileItemId)
        ? itemBefore
        : {
            ...item,
            bullets: item.bullets.map((bullet) =>
              asBullet(bullet, bulletsBefore),
            ),
          };
    }),
  };
}

// text that stays was written from what the profile said then, not from what it says today
function withMarksOf(
  before: DraftSection,
  section: DraftSection,
): DraftSection {
  const entriesBefore = sectionEntries(before);
  return withEntryTexts(section, (entry) => ({
    ...entry,
    profileSaid: entriesBefore.find(
      ({ id, lines }) => id === entry.id && sameTexts(lines, entry.lines),
    )?.profileSaid,
  }));
}

export function reviseSectionUserMessage(
  input: ReviseSectionInput,
  now?: Date,
): string {
  const { profile, guidelines, preferences, instruction } = input;
  const section = sectionToSend(input);
  const items: readonly { id: string }[] = profileForAi(profile, now)[
    section.kind
  ];
  return [
    "Revise the section in these blocks.",
    ...preferencesBlocks(preferences),
    guidelinesBlock(guidelines),
    dataBlock("profile", { [section.kind]: itemsShown(section, items) }),
    dataBlock("section", section),
    dataBlock("instruction", instruction),
  ].join("\n\n");
}

export async function reviseSection(
  client: LlmClient,
  input: ReviseSectionInput,
  {
    temperature,
    signal,
    now = new Date().toISOString(),
  }: ReviseSectionOptions = {},
): Promise<ReviseSectionResult> {
  const { profile, instruction } = input;
  const sent = sectionToSend(input);
  const { data, usage, attempts } = await client.completeJson({
    task: "revise-section",
    system: REVISE_SECTION_SYSTEM_PROMPT,
    user: reviseSectionUserMessage(input, new Date(now)),
    schema: reviseSectionSchemaFor(input, { section: sent, instruction }),
    ...(temperature === undefined ? {} : { temperature }),
    ...(signal === undefined ? {} : { signal }),
  });
  const written = withoutRepeats(
    withSkillsInTheirGroups(
      { ...data.section, title: sent.title },
      itemsShown(sent, profile.skills),
    ),
  );
  const section = withMarksOf(
    input.section,
    fromSectionWire(withOtherBulletsKept(written, sent, data.itemsToChange)),
  );
  const revised = { sections: [section] };
  const notFollowed = data.notFollowed?.trim() ?? "";
  return {
    section,
    ...(notFollowed === "" ? {} : { notFollowed }),
    warnings: [
      ...factCheck(revised, profile, new Date(now)),
      ...styleCheck(revised, profile),
    ].map((warning) => ({ ...warning, path: warning.path.slice(2) })),
    usage,
    attempts,
  };
}
