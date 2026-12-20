import { mergeCv, type CvDocument } from "@cv-guider/core";
import type { LoaderFunctionArgs } from "react-router";
import { EXAMPLES, type Example } from "./examples.ts";

export interface ExampleCv {
  example: Example;
  cv: CvDocument;
}

// the example an address names, and nothing when there's none by that name
export async function loadExampleCv({
  params,
}: LoaderFunctionArgs): Promise<ExampleCv | null> {
  const example = EXAMPLES.find(({ persona }) => persona === params["persona"]);
  if (example === undefined) return null;
  const { fixtureDraft, fixtureProfile } =
    await import("@cv-guider/core/testing/fixtures.ts");
  return {
    example,
    cv: mergeCv(fixtureDraft(example.persona), fixtureProfile(example.persona)),
  };
}
