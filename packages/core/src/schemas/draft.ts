import * as z from "zod";
import { idSchema, type ProfileItemPrefix } from "../id.ts";
import { cvApproachSchema } from "./approach.ts";
import { textSchema, timestampSchema } from "./common.ts";
import { cvPreferencesSchema } from "./preferences.ts";

export const SECTION_ITEM_PREFIXES = {
  work: "work",
  projects: "proj",
  education: "edu",
  certificates: "cert",
  awards: "award",
  volunteer: "vol",
  skills: "skill",
  languages: "lang",
} as const satisfies Record<string, ProfileItemPrefix>;

export type BulletSectionKind = Exclude<
  keyof typeof SECTION_ITEM_PREFIXES,
  "skills" | "languages"
>;

function bulletSection<Kind extends BulletSectionKind>(kind: Kind) {
  return z.strictObject({
    kind: z.literal(kind),
    title: textSchema.optional(),
    items: z.array(
      z.strictObject({
        profileItemId: idSchema(SECTION_ITEM_PREFIXES[kind]),
        bullets: z.array(textSchema),
      }),
    ),
  });
}

export const draftSectionSchema = z.discriminatedUnion("kind", [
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

export const DRAFT_SECTION_KINDS = draftSectionSchema.options.map(
  (option) => option.shape.kind.value,
);

// what the AI went by when it wrote a CV, as it was at the time
export const writtenBySchema = z.strictObject({
  at: timestampSchema,
  recommendations: z.array(textSchema),
  // a guideline may have been deleted since
  guidelineIds: z.array(idSchema("gl")),
  // what the job description asks of applicants, for the person to decide on
  requests: z.array(textSchema),
});

export const cvDraftSchema = z.strictObject({
  id: idSchema("draft"),
  name: textSchema,
  preferences: cvPreferencesSchema,
  approach: cvApproachSchema.optional(),
  writtenBy: writtenBySchema.optional(),
  createdAt: timestampSchema,
  updatedAt: timestampSchema,
  headline: textSchema.optional(),
  summary: textSchema.optional(),
  hidePhoto: z.boolean().optional(),
  sections: z.array(draftSectionSchema),
});

export type CvDraft = z.infer<typeof cvDraftSchema>;
// what's written in a CV, as opposed to what's said about it
export type CvTexts = Pick<CvDraft, "headline" | "summary" | "sections">;
export const INTRO_FIELDS = ["headline", "summary"] as const;
export type CvIntro = Pick<CvDraft, (typeof INTRO_FIELDS)[number]>;
export type DraftSection = z.infer<typeof draftSectionSchema>;
export type DraftSectionKind = DraftSection["kind"];
export type BulletDraftSection = Extract<
  DraftSection,
  { kind: BulletSectionKind }
>;
