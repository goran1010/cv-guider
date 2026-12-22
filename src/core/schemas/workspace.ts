import * as z from "zod";
import { uniqueIdList } from "../id.ts";
import { timestampSchema } from "./common.ts";
import { cvDraftSchema } from "./draft.ts";
import { guidelineSchema } from "./guideline.ts";
import { profileSchema } from "./profile.ts";
import { resourceSchema } from "./resource.ts";

const WORKSPACE_SCHEMA_VERSION = 1;

const workspaceSchema = z.strictObject({
  schemaVersion: z.literal(WORKSPACE_SCHEMA_VERSION),
  profile: profileSchema,
  resources: uniqueIdList(resourceSchema),
  guidelines: uniqueIdList(guidelineSchema),
  // the version of the default pack the person last got or turned down
  defaultPackVersion: z.int().positive().optional(),
  drafts: uniqueIdList(cvDraftSchema),
  updatedAt: timestampSchema,
});

type Workspace = z.infer<typeof workspaceSchema>;

export { WORKSPACE_SCHEMA_VERSION, workspaceSchema };
export type { Workspace };
