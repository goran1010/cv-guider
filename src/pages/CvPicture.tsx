import { useEffect, useState } from "react";
import { Link } from "react-router";
import type { CvDocument } from "../core/index.ts";
import { drawCv, lastPicture } from "../pdf/draw-cv.ts";
import { useIsNear } from "../ui/use-is-near.ts";
import { CvDrawing } from "./CvDrawing.tsx";

interface CvPictureProps {
  // what its last picture is kept under
  id: string;
  // undefined until it's loaded
  cv: CvDocument | undefined;
  // the CV's page
  to: string;
}

// The first page of a CV in small. It's a way to the CV for the mouse only: the name
// beside it is a link as well, and says which one it is.
export function CvPicture({ id, cv, to }: CvPictureProps) {
  const [ref, isNear] = useIsNear<HTMLAnchorElement>();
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
    <Link
      ref={ref}
      to={to}
      tabIndex={-1}
      aria-hidden="true"
      className="block aspect-[1/1.414] w-18 shrink-0 self-start overflow-hidden rounded-sm border border-stone-300 bg-white shadow-sm hover:border-accent-600 sm:w-32"
    >
      {url === undefined ? (
        <CvDrawing />
      ) : (
        <img src={url} alt="" className="w-full" />
      )}
    </Link>
  );
}
