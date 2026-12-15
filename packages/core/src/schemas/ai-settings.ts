import * as z from "zod";
import { textSchema } from "./common.ts";

export const AI_PROVIDERS = ["groq", "gemini"] as const;

// browser only: never part of the workspace or an export
export const aiSettingsSchema = z.strictObject({
  provider: z.enum(AI_PROVIDERS),
  apiKey: z.string().regex(/^\S+$/, {
    error: "API keys have no spaces or line breaks",
  }),
  model: textSchema,
  remember: z.boolean(),
});

export type AiSettings = z.infer<typeof aiSettingsSchema>;
export type AiProvider = (typeof AI_PROVIDERS)[number];
