import { mergeCv, type CvDocument } from "@cv-guider/core";
import type { Example } from "./examples.ts";

export async function exampleCv(
  persona: Example["persona"],
): Promise<CvDocument> {
  const { fixtureDraft, fixtureProfile } =
    await import("@cv-guider/core/testing/fixtures.ts");
  return mergeCv(fixtureDraft(persona), fixtureProfile(persona));
}
