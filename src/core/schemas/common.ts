import * as z from "zod";

// a refinement rather than .regex(): wire schemas use it too, and JSON Schemas sent
// to the AI can't carry a pattern
const textSchema = z
  .string()
  .refine((value) => /\S/.test(value), { error: "Must not be blank" });

function textUpTo(max: number) {
  const number = new Intl.NumberFormat("en-US");
  return textSchema.max(max, {
    error: ({ input }) =>
      `Too long: at most ${number.format(max)} characters, and this has ${number.format((input as string).length)}`,
  });
}

const partialDateSchema = z.string().regex(/^\d{4}(?:-(?:0[1-9]|1[0-2]))?$/, {
  error: "Expected a date as YYYY or YYYY-MM",
});

// when something was published, as far as it's known
const publishedSchema = z.union([partialDateSchema, z.iso.date()]);

const timestampSchema = z.iso.datetime();

const httpUrlSchema = z.url({
  protocol: /^https?$/,
  error: "Expected an http or https URL",
});

export {
  httpUrlSchema,
  partialDateSchema,
  publishedSchema,
  textSchema,
  textUpTo,
  timestampSchema,
};
