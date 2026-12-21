import { useEffect, useState } from "react";
import type { CvDocument } from "../../core/index.ts";
import { CvPicture } from "../CvsPage/CvPicture.tsx";
import { exampleCv } from "./utils/exampleCv.ts";
import type { Example } from "./utils/examples.ts";

export function ExamplePicture({ persona }: Pick<Example, "persona">) {
  const [cv, setCv] = useState<CvDocument>();
  useEffect(() => {
    exampleCv(persona).then(setCv, (error: unknown) => {
      console.error(error);
    });
  }, [persona]);
  return <CvPicture id={persona} cv={cv} />;
}
