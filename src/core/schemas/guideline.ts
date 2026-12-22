import * as z from "zod";
import { idSchema } from "../id.ts";
import { textSchema } from "./common.ts";

const GUIDELINE_CATEGORIES = [
  "structure",
  "content",
  "wording",
  "length",
  "formatting",
  "ats",
  "market",
  "other",
] as const;

const guidelineFields = {
  id: idSchema("gl"),
  text: textSchema,
  category: z.enum(GUIDELINE_CATEGORIES),
  quote: textSchema.optional(),
  caveat: textSchema.optional(),
  enabled: z.boolean(),
  // the person reworded it or switched it on or off after it was taken from a source
  changed: z.literal(true).optional(),
};

const guidelineSchema = z.discriminatedUnion("origin", [
  z.strictObject({
    ...guidelineFields,
    origin: z.enum(["default-pack", "extracted"]),
    resourceId: idSchema("res"),
  }),
  // on a user guideline, resourceId marks a note used as-is
  z.strictObject({
    ...guidelineFields,
    origin: z.literal("user"),
    resourceId: idSchema("res").optional(),
  }),
]);

type Guideline = z.infer<typeof guidelineSchema>;
type GuidelineCategory = (typeof GUIDELINE_CATEGORIES)[number];

export { GUIDELINE_CATEGORIES, guidelineSchema };
export type { Guideline, GuidelineCategory };
