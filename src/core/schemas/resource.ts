import * as z from "zod";
import { idSchema } from "../id.ts";
import {
  httpUrlSchema,
  publishedSchema,
  textSchema,
  timestampSchema,
} from "./common.ts";

const resourceFields = {
  id: idSchema("res"),
  origin: z.enum(["default-pack", "user"]),
  // the source this one was found through, e.g. a lesson that links an article
  linkedFrom: idSchema("res").optional(),
  title: textSchema,
  author: textSchema.optional(),
  published: publishedSchema.optional(),
  summary: textSchema.optional(),
  ignored: z
    .array(z.strictObject({ advice: textSchema, reason: textSchema }))
    .optional(),
  status: z.enum(["pending", "analyzed", "failed"]),
  error: textSchema.optional(),
  addedAt: timestampSchema,
  analyzedAt: timestampSchema.optional(),
};

const resourceSchema = z
  .discriminatedUnion("kind", [
    z.strictObject({
      ...resourceFields,
      kind: z.literal("url"),
      url: httpUrlSchema,
      content: textSchema.optional(),
    }),
    z.strictObject({
      ...resourceFields,
      kind: z.literal("file"),
      fileName: textSchema,
      content: textSchema.optional(),
    }),
    z.strictObject({
      ...resourceFields,
      kind: z.literal("note"),
      content: textSchema,
    }),
  ])
  .check((ctx) => {
    const { id, linkedFrom, origin, content, status, error } = ctx.value;
    if (linkedFrom === id) {
      ctx.issues.push({
        code: "custom",
        message: "A resource can't be linked from itself",
        path: ["linkedFrom"],
        input: linkedFrom,
      });
    }
    if (origin === "default-pack" && content !== undefined) {
      ctx.issues.push({
        code: "custom",
        message: "Default-pack sources don't store their text",
        path: ["content"],
        input: content,
      });
    }
    if ((status === "failed") !== (error !== undefined)) {
      ctx.issues.push({
        code: "custom",
        message: "An error is recorded exactly when the analysis failed",
        path: ["error"],
        input: error,
      });
    }
  });

type Resource = z.infer<typeof resourceSchema>;

export { resourceSchema };
export type { Resource };
