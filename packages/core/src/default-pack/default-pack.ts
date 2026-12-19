import * as z from "zod";
import { uniqueIdList } from "../id.ts";
import { guidelineSchema, type Guideline } from "../schemas/guideline.ts";
import { resourceSchema, type Resource } from "../schemas/resource.ts";
import linkedArticles from "./linked-articles.json" with { type: "json" };
import odinProject from "./odin-project.json" with { type: "json" };

// goes up with every change to the pack; an ID keeps its meaning across versions
export const DEFAULT_PACK_VERSION = 1;

const REVIEWED_AT = "2026-12-19T00:00:00.000Z";

const packSchema = z.strictObject({
  resources: uniqueIdList(resourceSchema),
  guidelines: uniqueIdList(guidelineSchema),
});

export interface DefaultPack {
  resources: Resource[];
  guidelines: Guideline[];
}

export function defaultPack(): DefaultPack {
  const sources = [...odinProject.sources, ...linkedArticles.sources];
  return packSchema.parse({
    resources: sources.map(({ guidelines, ...source }) => ({
      ...source,
      kind: "url",
      origin: "default-pack",
      status: "analyzed",
      addedAt: REVIEWED_AT,
      analyzedAt: REVIEWED_AT,
    })),
    guidelines: sources.flatMap(({ id, guidelines }) =>
      guidelines.map((guideline) => ({
        ...guideline,
        origin: "default-pack",
        resourceId: id,
        // advice that comes with a caveat waits for the person to turn it on
        enabled: !("caveat" in guideline),
      })),
    ),
  });
}
