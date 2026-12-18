import * as z from "zod";
import { idSchema, uniqueIdList } from "../id.ts";
import { httpUrlSchema, partialDateSchema, textSchema } from "./common.ts";

interface Dated {
  startDate?: string | undefined;
  endDate?: string | undefined;
}

// a bare year counts as January when it starts a period and December when it ends one
function endsAfterStart({ startDate, endDate }: Dated): boolean {
  if (startDate === undefined || endDate === undefined) return true;
  return `${startDate}-01`.slice(0, 7) <= `${endDate}-12`.slice(0, 7);
}

const chronological = {
  error: "End date is before the start date",
  path: ["endDate"],
};

// room for a resized photo, which takes a few tens of kilobytes, with margin
export const PHOTO_MAX_LENGTH = 200_000;

// a JPEG data URL, made in the browser from the uploaded image
export const photoSchema = z
  .string()
  .regex(/^data:image\/jpeg;base64,[A-Za-z0-9+/]+={0,2}$/, {
    error: "Expected a JPEG photo",
  })
  .max(PHOTO_MAX_LENGTH, { error: "The photo is too large" });

// a saved profile can hold a photo with content issues; only a valid one is shown
export function isPhoto(value: string | undefined): value is string {
  return photoSchema.safeParse(value).success;
}

export const basicsSchema = z.strictObject({
  name: textSchema,
  headline: textSchema.optional(),
  email: z.email().optional(),
  phone: textSchema.optional(),
  location: textSchema.optional(),
  links: z.array(z.strictObject({ label: textSchema, url: httpUrlSchema })),
  photo: photoSchema.optional(),
});

export const workItemSchema = z
  .strictObject({
    id: idSchema("work"),
    organization: textSchema,
    role: textSchema,
    location: textSchema.optional(),
    startDate: partialDateSchema,
    endDate: partialDateSchema.optional(),
    description: z.string(),
    highlights: z.array(textSchema),
  })
  .refine(endsAfterStart, chronological);

export const projectItemSchema = z
  .strictObject({
    id: idSchema("proj"),
    name: textSchema,
    kind: z.enum(["personal", "open-source", "professional"]),
    role: textSchema.optional(),
    url: httpUrlSchema.optional(),
    repoUrl: httpUrlSchema.optional(),
    startDate: partialDateSchema.optional(),
    endDate: partialDateSchema.optional(),
    description: z.string(),
    technologies: z.array(textSchema),
    highlights: z.array(textSchema),
  })
  .refine(endsAfterStart, chronological);

export const educationItemSchema = z
  .strictObject({
    id: idSchema("edu"),
    institution: textSchema,
    qualification: textSchema,
    startDate: partialDateSchema.optional(),
    endDate: partialDateSchema.optional(),
    notes: textSchema.optional(),
  })
  .refine(endsAfterStart, chronological);

export const certificateItemSchema = z.strictObject({
  id: idSchema("cert"),
  name: textSchema,
  issuer: textSchema.optional(),
  date: partialDateSchema.optional(),
  url: httpUrlSchema.optional(),
});

export const awardItemSchema = z.strictObject({
  id: idSchema("award"),
  title: textSchema,
  awarder: textSchema.optional(),
  date: partialDateSchema.optional(),
  description: textSchema.optional(),
});

export const volunteerItemSchema = z
  .strictObject({
    id: idSchema("vol"),
    organization: textSchema,
    role: textSchema,
    startDate: partialDateSchema.optional(),
    endDate: partialDateSchema.optional(),
    description: z.string(),
    highlights: z.array(textSchema),
  })
  .refine(endsAfterStart, chronological);

export const languageItemSchema = z.strictObject({
  id: idSchema("lang"),
  language: textSchema,
  level: textSchema,
});

export const skillGroupSchema = z.strictObject({
  id: idSchema("skill"),
  group: textSchema,
  items: z.array(textSchema),
});

export const profileSchema = z.strictObject({
  basics: basicsSchema,
  work: uniqueIdList(workItemSchema),
  projects: uniqueIdList(projectItemSchema),
  education: uniqueIdList(educationItemSchema),
  certificates: uniqueIdList(certificateItemSchema),
  awards: uniqueIdList(awardItemSchema),
  volunteer: uniqueIdList(volunteerItemSchema),
  languages: uniqueIdList(languageItemSchema),
  skills: uniqueIdList(skillGroupSchema),
  notes: z.string(),
});

export type Profile = z.infer<typeof profileSchema>;
export type ProfileBasics = z.infer<typeof basicsSchema>;
export type WorkItem = z.infer<typeof workItemSchema>;
export type ProjectItem = z.infer<typeof projectItemSchema>;
export type EducationItem = z.infer<typeof educationItemSchema>;
export type CertificateItem = z.infer<typeof certificateItemSchema>;
export type AwardItem = z.infer<typeof awardItemSchema>;
export type VolunteerItem = z.infer<typeof volunteerItemSchema>;
export type LanguageItem = z.infer<typeof languageItemSchema>;
export type SkillGroup = z.infer<typeof skillGroupSchema>;
