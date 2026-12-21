import type { LoaderFunctionArgs } from "react-router";
import type { CvDocument } from "../../../core/index.ts";
import { exampleCv } from "./exampleCv.ts";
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
  return { example, cv: await exampleCv(example.persona) };
}
