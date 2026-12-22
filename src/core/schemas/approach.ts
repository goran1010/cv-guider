import * as z from "zod";
import { idSchema, profileItemIdSchema, uniqueIdList } from "../id.ts";
import { textSchema, timestampSchema } from "./common.ts";

const guidelineIdsSchema = z.array(idSchema("gl"));

interface Basis {
  guidelineIds: string[];
  preferences: boolean;
  general: boolean;
}

function requireBasis<Schema extends z.ZodType<Basis>>(schema: Schema) {
  return schema.refine(
    ({ guidelineIds, preferences, general }) =>
      guidelineIds.length > 0 || preferences || general,
    { error: "A recommendation needs at least one basis" },
  );
}

const recommendationBasisSchema = requireBasis(
  z.strictObject({
    guidelineIds: guidelineIdsSchema,
    preferences: z.boolean(),
    general: z.boolean(),
  }),
);

const recommendationSchema = z.strictObject({
  id: idSchema("rec"),
  text: textSchema,
  basis: recommendationBasisSchema,
  decision: z.enum(["pending", "accepted", "rejected"]),
  userEdit: textSchema.optional(),
});

const conflictSchema = z.strictObject({
  description: textSchema,
  guidelineIds: guidelineIdsSchema,
  suggestion: textSchema,
});

const missingInfoSchema = z.strictObject({
  question: textSchema,
  profileItemId: profileItemIdSchema.optional(),
});

const cvApproachSchema = z.strictObject({
  recommendations: uniqueIdList(recommendationSchema),
  conflicts: z.array(conflictSchema),
  missingInfo: z.array(missingInfoSchema),
  createdAt: timestampSchema,
});

type CvApproach = z.infer<typeof cvApproachSchema>;
type Recommendation = z.infer<typeof recommendationSchema>;
type Conflict = z.infer<typeof conflictSchema>;
type MissingInfo = z.infer<typeof missingInfoSchema>;

export {
  conflictSchema,
  cvApproachSchema,
  missingInfoSchema,
  recommendationBasisSchema,
  recommendationSchema,
  requireBasis,
};
export type { Conflict, CvApproach, MissingInfo, Recommendation };
