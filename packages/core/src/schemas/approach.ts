import * as z from "zod";
import { idSchema, profileItemIdSchema, uniqueIdList } from "../id.ts";
import { textSchema, timestampSchema } from "./common.ts";

const guidelineIdsSchema = z.array(idSchema("gl"));

interface Basis {
  guidelineIds: string[];
  preferences: boolean;
  general: boolean;
}

export function requireBasis<Schema extends z.ZodType<Basis>>(schema: Schema) {
  return schema.refine(
    ({ guidelineIds, preferences, general }) =>
      guidelineIds.length > 0 || preferences || general,
    { error: "A recommendation needs at least one basis" },
  );
}

export const recommendationBasisSchema = requireBasis(
  z.strictObject({
    guidelineIds: guidelineIdsSchema,
    preferences: z.boolean(),
    general: z.boolean(),
  }),
);

export const recommendationSchema = z.strictObject({
  id: idSchema("rec"),
  text: textSchema,
  basis: recommendationBasisSchema,
  decision: z.enum(["pending", "accepted", "rejected"]),
  userEdit: textSchema.optional(),
});

export const conflictSchema = z.strictObject({
  description: textSchema,
  guidelineIds: guidelineIdsSchema,
  suggestion: textSchema,
});

export const missingInfoSchema = z.strictObject({
  question: textSchema,
  profileItemId: profileItemIdSchema.optional(),
});

export const cvApproachSchema = z.strictObject({
  recommendations: uniqueIdList(recommendationSchema),
  conflicts: z.array(conflictSchema),
  missingInfo: z.array(missingInfoSchema),
  createdAt: timestampSchema,
});

export type CvApproach = z.infer<typeof cvApproachSchema>;
export type Recommendation = z.infer<typeof recommendationSchema>;
export type Conflict = z.infer<typeof conflictSchema>;
export type MissingInfo = z.infer<typeof missingInfoSchema>;
