import type * as z from "zod";

export function issuePaths(schema: z.ZodType, value: unknown): string[] {
  const result = schema.safeParse(value);
  return result.success
    ? []
    : result.error.issues.map((issue) => issue.path.join("."));
}

export function withChange<T>(sample: T, change: (value: T) => void): T {
  change(sample);
  return sample;
}
