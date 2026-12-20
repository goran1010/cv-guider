import * as z from "zod";

export type JsonSchema = Record<string, unknown>;

// $schema is left out: structured-output endpoints take the bare schema object
export function toStructuredOutputSchema(schema: z.ZodType): JsonSchema {
  const { $schema: _, ...jsonSchema } = z.toJSONSchema(schema);
  return jsonSchema;
}
