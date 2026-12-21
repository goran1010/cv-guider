import { useEffect, useState } from "react";
import type { CvDocument } from "../../core/index.ts";
import { drawCv, lastPicture } from "../CvPdf/utils/drawCv.ts";
import { useIsNear } from "../../customHooks/useIsNear.ts";
import { CvDrawing } from "./CvDrawing.tsx";

interface CvPictureProps {
  // what its last picture is kept under
  id: string;
  // undefined until it's loaded
  cv: CvDocument | undefined;
}

// The first page of a CV, as a picture, to go in a link to the CV together with its name
export function CvPicture({ id, cv }: CvPictureProps) {
  const [ref, isNear] = useIsNear<HTMLSpanElement>();
  const [url, setUrl] = useState(() => lastPicture(id));

  useEffect(() => {
    if (!isNear || cv === undefined) return;
    const wanted = new AbortController();
    drawCv(id, cv, wanted.signal).then(
      (picture) => {
        if (!wanted.signal.aborted) setUrl(picture);
      },
      (error: unknown) => {
        console.error(error);
      },
    );
    return () => {
      wanted.abort();
    };
  }, [id, cv, isNear]);

  return (
    <span
      ref={ref}
      className="block aspect-[1/1.414] w-full overflow-hidden rounded-sm border border-stone-300 bg-white shadow-sm group-hover:border-accent-600"
    >
      {url === undefined ? (
        <CvDrawing />
      ) : (
        <img src={url} alt="" className="w-full" />
      )}
    </span>
  );
}
