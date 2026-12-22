import * as z from "zod";
import {
  idSchema,
  profileItemIdSchema,
  type ProfileItemPrefix,
} from "../id.ts";
import { cvApproachSchema } from "./approach.ts";
import { textSchema, timestampSchema } from "./common.ts";
import { cvPreferencesSchema } from "./preferences.ts";

const SECTION_ITEM_PREFIXES = {
  work: "work",
  projects: "proj",
  education: "edu",
  certificates: "cert",
  awards: "award",
  volunteer: "vol",
  skills: "skill",
  languages: "lang",
} as const satisfies Record<string, ProfileItemPrefix>;

type BulletSectionKind = Exclude<
  keyof typeof SECTION_ITEM_PREFIXES,
  "skills" | "languages"
>;

// What the profile said about an item when somebody, a person or the AI, wrote the text
// beside it. Without it, the text is the profile's own.
const profileSaid = z.array(z.string()).optional();

function bulletSection<Kind extends BulletSectionKind>(kind: Kind) {
  return z.strictObject({
    kind: z.literal(kind),
    title: textSchema.optional(),
    items: z.array(
      z.strictObject({
        profileItemId: idSchema(SECTION_ITEM_PREFIXES[kind]),
        bullets: z.array(textSchema),
        profileSaid,
      }),
    ),
  });
}

const draftSectionSchema = z.discriminatedUnion("kind", [
  bulletSection("work"),
  bulletSection("projects"),
  bulletSection("education"),
  bulletSection("certificates"),
  bulletSection("awards"),
  bulletSection("volunteer"),
  z.strictObject({
    kind: z.literal("skills"),
    title: textSchema.optional(),
    groups: z.array(
      z.strictObject({
        profileItemId: idSchema(SECTION_ITEM_PREFIXES.skills),
        items: z.array(textSchema),
        profileSaid,
      }),
    ),
  }),
  z.strictObject({
    kind: z.literal("languages"),
    title: textSchema.optional(),
    items: z.array(
      z.strictObject({
        profileItemId: idSchema(SECTION_ITEM_PREFIXES.languages),
      }),
    ),
  }),
]);

const DRAFT_SECTION_KINDS = draftSectionSchema.options.map(
  (option) => option.shape.kind.value,
);

// what the AI went by when it wrote a CV, as it was at the time
const writtenBySchema = z.strictObject({
  at: timestampSchema,
  recommendations: z.array(textSchema),
  // a guideline may have been deleted since
  guidelineIds: z.array(idSchema("gl")),
  // what the job description asks of applicants, for the person to decide on
  requests: z.array(textSchema),
  // what the CV was for
  preferences: cvPreferencesSchema.optional(),
});

const cvContentSchema = z.strictObject({
  writtenBy: writtenBySchema.optional(),
  headline: textSchema.optional(),
  summary: textSchema.optional(),
  sections: z.array(draftSectionSchema),
  // the profile items there were when somebody chose and ordered the sections, and those
  // they've decided on since; without it, the sections are all that's in the profile
  offeredItems: z.array(profileItemIdSchema).optional(),
});

const cvDraftSchema = z.strictObject({
  id: idSchema("draft"),
  name: textSchema,
  preferences: cvPreferencesSchema,
  approach: cvApproachSchema.optional(),
  createdAt: timestampSchema,
  updatedAt: timestampSchema,
  hidePhoto: z.boolean().optional(),
  ...cvContentSchema.shape,
  // what the AI wrote to take the content's place, until the person decides on it
  suggestion: cvContentSchema.optional(),
});

// what the AI replaces when it writes a whole CV
type CvContent = z.infer<typeof cvContentSchema>;
type CvDraft = z.infer<typeof cvDraftSchema>;
// what's written in a CV, as opposed to what's said about it
type CvTexts = Pick<CvDraft, "headline" | "summary" | "sections">;
const INTRO_FIELDS = ["headline", "summary"] as const;
type CvIntro = Pick<CvDraft, (typeof INTRO_FIELDS)[number]>;
type DraftSection = z.infer<typeof draftSectionSchema>;
type DraftSectionKind = DraftSection["kind"];
type BulletDraftSection = Extract<DraftSection, { kind: BulletSectionKind }>;

export {
  cvDraftSchema,
  DRAFT_SECTION_KINDS,
  draftSectionSchema,
  INTRO_FIELDS,
  SECTION_ITEM_PREFIXES,
  writtenBySchema,
};
export type {
  BulletDraftSection,
  BulletSectionKind,
  CvContent,
  CvDraft,
  CvIntro,
  CvTexts,
  DraftSection,
  DraftSectionKind,
};
