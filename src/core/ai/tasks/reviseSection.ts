import { factCheck, type FactWarning } from "../../factCheck.ts";
import { asBullet } from "../../cv/newDraft.ts";
import {
  sameTexts,
  sectionEntries,
  withEntries,
} from "../../cv/sectionEntries.ts";
import { profileForAi } from "../../profileForAi.ts";
import type { DraftSection } from "../../schemas/draft.ts";
import type { Guideline } from "../../schemas/guideline.ts";
import type { CvPreferences } from "../../schemas/preferences.ts";
import type { Profile } from "../../schemas/profile.ts";
import { styleCheck, type StyleWarning } from "../../styleCheck.ts";
import type { LlmClient, TokenUsage } from "../client.ts";
import {
  reviseSectionSchemaFor,
  withSkillsInTheirGroups,
  withoutRepeats,
} from "../knownIds.ts";
import { fromSectionWire, toSectionWire } from "../map.ts";
import { REVISE_SECTION_SYSTEM_PROMPT } from "../prompts/reviseSection.ts";
import type { SectionWire } from "../wire.ts";
import { dataBlock, guidelinesBlock, preferencesBlocks } from "./blocks.ts";

interface ReviseSectionInput {
  profile: Profile;
  // only enabled guidelines are sent
  guidelines: readonly Guideline[];
  preferences: CvPreferences;
  section: DraftSection;
  instruction: string;
}

interface ReviseSectionOptions {
  temperature?: number | undefined;
  signal?: AbortSignal | undefined;
  now?: string | undefined;
}

interface ReviseSectionResult {
  section: DraftSection;
  // what the instruction asked for that isn't there and why, written to the person
  notFollowed?: string | undefined;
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
      if (
        itemBefore !== undefined &&
        !itemsToChange.includes(item.profileItemId)
      ) {
        return itemBefore;
      }
      return {
        ...item,
        bullets: item.bullets.map((bullet) => asBullet(bullet, bulletsBefore)),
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
  const entries = sectionEntries(section).map((entry) => {
    const same = entriesBefore.find(
      ({ id, lines }) => id === entry.id && sameTexts(lines, entry.lines),
    );
    return { ...entry, profileSaid: same?.profileSaid };
  });
  return withEntries(section, entries);
}

function reviseSectionUserMessage(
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

async function reviseSection(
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
    temperature,
    signal,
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
    notFollowed: notFollowed === "" ? undefined : notFollowed,
    warnings: [
      ...factCheck(revised, profile, new Date(now)),
      ...styleCheck(revised, profile),
    ].map((warning) => ({ ...warning, path: warning.path.slice(2) })),
    usage,
    attempts,
  };
}

export { reviseSection, reviseSectionUserMessage };
export type { ReviseSectionInput, ReviseSectionOptions, ReviseSectionResult };
