import * as z from "zod";

const settingsSchema = z
  .object({
    PORT: z.coerce.number().int().min(1).max(65_535).default(3001),
    WEB_ORIGIN: z
      .string()
      .refine(
        (value) => URL.canParse(value) && new URL(value).origin === value,
        {
          error: "Expected an origin, such as https://example.com",
        },
      )
      .default("http://localhost:5173"),
    TRUSTED_PROXIES: z.coerce.number().int().min(0).default(0),
  })
  .transform((env) => ({
    port: env.PORT,
    // the one site whose pages may call this server
    webOrigin: env.WEB_ORIGIN,
    // how many proxies of our own a request passes: with too many, a visitor can make up
    // the IP address that the limits count
    trustedProxies: env.TRUSTED_PROXIES,
  }));

export type Settings = z.infer<typeof settingsSchema>;

export function readSettings(env: NodeJS.ProcessEnv): Settings {
  const result = settingsSchema.safeParse(env);
  if (!result.success) {
    throw new Error(`Wrong settings:\n${z.prettifyError(result.error)}`);
  }
  return result.data;
}
