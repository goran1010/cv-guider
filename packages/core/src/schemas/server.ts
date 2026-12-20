import * as z from "zod";
import { httpUrlSchema, publishedSchema, textSchema } from "./common.ts";

// What the app and the server say to each other.

export const ARTICLE_PATH = "/api/extract-url";

export const articleRequestSchema = z.strictObject({
  url: z.string().max(2_048),
});

export const articleSchema = z.object({
  // where the link led in the end
  url: httpUrlSchema,
  title: textSchema.optional(),
  author: textSchema.optional(),
  published: publishedSchema.optional(),
  // paragraphs with a blank line between them, "## " before a heading, "- " before an item
  text: textSchema,
});

export type Article = z.infer<typeof articleSchema>;

export const SERVER_PROBLEMS = [
  // about the link
  "bad-address",
  "page-not-found",
  "site-refused",
  "site-unreachable",
  "not-a-web-page",
  "page-too-large",
  "no-article",
  // about the request
  "bad-request",
  "wrong-origin",
  "no-such-route",
  "too-many-requests",
  "busy",
  "server-error",
] as const;

export type ServerProblem = (typeof SERVER_PROBLEMS)[number];

export const serverErrorSchema = z.object({
  error: z.object({
    code: z.enum(SERVER_PROBLEMS),
    retryAfterSeconds: z.number().positive().optional(),
  }),
});

export type ServerError = z.infer<typeof serverErrorSchema>;
