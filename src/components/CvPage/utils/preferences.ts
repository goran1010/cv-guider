import type { CvPreferences } from "../../../core/index.ts";

// as the end of "what fits ..."
export function whatItsFor({
  jobDescription,
  targetRole,
}: CvPreferences): string | undefined {
  if (jobDescription !== undefined) return "the job description";
  return targetRole === undefined ? undefined : "the target role";
}
