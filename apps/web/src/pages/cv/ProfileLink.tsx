import type { DraftSectionKind } from "@cv-guider/core";
import type { ReactNode } from "react";
import { Link } from "react-router";
import { useFromThisCv } from "../../from-cv.ts";

interface ProfileLinkProps {
  kind: DraftSectionKind;
  // to open the profile at this item
  itemId?: string;
  children: ReactNode;
}

// from a CV to the facts behind it, which are only changed in the profile
export function ProfileLink({ kind, itemId, children }: ProfileLinkProps) {
  const fromThisCv = useFromThisCv();
  return (
    <Link
      className="underline"
      to={`/profile/${kind}${itemId === undefined ? "" : `#${itemId}`}`}
      state={fromThisCv}
    >
      {children}
    </Link>
  );
}
