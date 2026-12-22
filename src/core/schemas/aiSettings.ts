import * as z from "zod";
import { textSchema } from "./common.ts";

const AI_PROVIDERS = ["groq", "gemini"] as const;

// browser only: never part of the workspace or an export
const aiSettingsSchema = z.strictObject({
  provider: z.enum(AI_PROVIDERS),
  apiKey: z.string().regex(/^\S+$/, {
    error: "API keys have no spaces or line breaks",
  }),
  model: textSchema,
  remember: z.boolean(),
});

type AiSettings = z.infer<typeof aiSettingsSchema>;
type AiProvider = (typeof AI_PROVIDERS)[number];

export { AI_PROVIDERS, aiSettingsSchema };
export type { AiProvider, AiSettings };
