// Reads the made-up CVs in fixtures/cvs/ with what has to come out of each, listed in
// cvs.json.

import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { partialDateSchema } from "@cv-guider/core";
import * as z from "zod";

const texts = z.array(z.string());

const dated = {
  startDate: partialDateSchema.optional(),
  endDate: partialDateSchema.optional(),
};

// passages that have to be somewhere in the item's description or bullets
const says = texts.default([]);

const listedCvSchema = z.strictObject({
  file: z.string(),
  layout: z.string(),
  contact: z.strictObject({
    name: z.string(),
    location: z.string().optional(),
    emails: texts,
    phoneNumbers: texts,
    links: texts,
  }),
  work: z.array(
    z.strictObject({
      organization: z.string(),
      role: z.string(),
      location: z.string().optional(),
      ...dated,
      says,
    }),
  ),
  projects: z.array(
    z.strictObject({
      name: z.string(),
      ...dated,
      technologies: texts,
      links: texts.default([]),
      says,
    }),
  ),
  education: z.array(
    z.strictObject({
      institution: z.string(),
      qualification: z.string().optional(),
      ...dated,
    }),
  ),
  certificates: z.array(
    z.strictObject({
      name: z.string(),
      issuer: z.string().optional(),
      date: partialDateSchema.optional(),
    }),
  ),
  awards: z.array(
    z.strictObject({
      title: z.string(),
      awarder: z.string().optional(),
      date: partialDateSchema.optional(),
    }),
  ),
  volunteer: z.array(
    z.strictObject({
      organization: z.string(),
      role: z.string().optional(),
      ...dated,
      says,
    }),
  ),
  languages: z.array(
    z.strictObject({ language: z.string(), level: z.string().optional() }),
  ),
  skills: texts,
  // what must not become part of an item
  leaveOut: texts,
});

export type ListedCv = z.infer<typeof listedCvSchema>;

export interface CvToTry extends ListedCv {
  text: string;
}

export async function readCvs(dir: string): Promise<CvToTry[]> {
  const listed = z
    .array(listedCvSchema)
    .parse(JSON.parse(await readFile(join(dir, "cvs.json"), "utf8")));
  return Promise.all(
    listed.map(async (cv) => ({
      ...cv,
      text: await readFile(join(dir, cv.file), "utf8"),
    })),
  );
}
