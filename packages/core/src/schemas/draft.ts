import * as z from "zod";
import { idSchema, type ProfileItemPrefix } from "../id.ts";
import { cvApproachSchema } from "./approach.ts";
import { textSchema, timestampSchema } from "./common.ts";
import { cvPreferencesSchema } from "./preferences.ts";

function bulletSection<Kind extends string>(
  kind: Kind,
  prefix: ProfileItemPrefix,
) {
  return z.strictObject({
    kind: z.literal(kind),
    title: textSchema.optional(),
    items: z.array(
      z.strictObject({
        profileItemId: idSchema(prefix),
        bullets: z.array(textSchema),
      }),
    ),
  });
}

export const draftSectionSchema = z.discriminatedUnion("kind", [
  bulletSection("work", "work"),
  bulletSection("projects", "proj"),
  bulletSection("education", "edu"),
  bulletSection("certificates", "cert"),
  bulletSection("awards", "award"),
  bulletSection("volunteer", "vol"),
  z.strictObject({
    kind: z.literal("skills"),
    title: textSchema.optional(),
    groups: z.array(
      z.strictObject({
        profileItemId: idSchema("skill"),
        items: z.array(textSchema),
      }),
    ),
  }),
  z.strictObject({
    kind: z.literal("languages"),
    title: textSchema.optional(),
    items: z.array(z.strictObject({ profileItemId: idSchema("lang") })),
  }),
]);

export const DRAFT_SECTION_KINDS = draftSectionSchema.options.map(
  (option) => option.shape.kind.value,
);

export const cvDraftSchema = z.strictObject({
  id: idSchema("draft"),
  name: textSchema,
  preferences: cvPreferencesSchema,
  approach: cvApproachSchema.optional(),
  createdAt: timestampSchema,
  updatedAt: timestampSchema,
  headline: textSchema.optional(),
  summary: textSchema.optional(),
  sections: z.array(draftSectionSchema),
});

export type CvDraft = z.infer<typeof cvDraftSchema>;
export type DraftSection = z.infer<typeof draftSectionSchema>;
export type DraftSectionKind = DraftSection["kind"];
