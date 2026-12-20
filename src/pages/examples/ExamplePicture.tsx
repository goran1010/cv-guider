import { useEffect, useState } from "react";
import type { CvDocument } from "../../core/index.ts";
import { CvPicture } from "../CvPicture.tsx";
import { exampleCv } from "./example-cv.ts";
import type { Example } from "./examples.ts";

export function ExamplePicture({ persona }: Pick<Example, "persona">) {
  const [cv, setCv] = useState<CvDocument>();
  useEffect(() => {
    exampleCv(persona).then(setCv, (error: unknown) => {
      console.error(error);
    });
  }, [persona]);
  return <CvPicture id={persona} cv={cv} to={`/cvs/examples/${persona}`} />;
}
