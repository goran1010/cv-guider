import { useLoaderData } from "react-router";
import { BackLink } from "../sharedComponents/BackLink.tsx";
import { PageHeading } from "../sharedComponents/PageHeading.tsx";
import { CvPreview } from "../CvPage/CvPreview.tsx";
import { NotFoundPage } from "../layout/NotFoundPage.tsx";
import type { loadExampleCv } from "./utils/loadExampleCv.ts";
import { LoadExample } from "./LoadExample.tsx";

export function ExampleCvPage() {
  const found = useLoaderData<typeof loadExampleCv>();
  if (found === null) return <NotFoundPage />;
  const { example, cv } = found;
  return (
    <>
      <BackLink to="/cvs#examples">All examples</BackLink>
      <PageHeading title={`Example: ${example.label}`}>
        {example.about} This is a made-up person, and looking at their CV leaves
        your own info and CVs as they are.
      </PageHeading>
      <div className="mb-6">
        <LoadExample {...example} />
      </div>
      <CvPreview
        cv={cv}
        length="auto"
        checks={0}
        tab={undefined}
        suggestion={undefined}
        isExample
      />
    </>
  );
}
