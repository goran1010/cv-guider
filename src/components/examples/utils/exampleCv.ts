import { mergeCv, type CvDocument } from "../../../core/index.ts";
import type { Example } from "./examples.ts";

export async function exampleCv(
  persona: Example["persona"],
): Promise<CvDocument> {
  const { fixtureDraft, fixtureProfile } =
    await import("../../../core/testing/fixtures.ts");
  return mergeCv(fixtureDraft(persona), fixtureProfile(persona));
}
