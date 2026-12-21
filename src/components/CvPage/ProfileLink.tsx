import type { ReactNode } from "react";
import { Link } from "react-router";
import type { Profile } from "../../core/index.ts";
import { useFromHere } from "../../customHooks/useWayBack.ts";

interface ProfileLinkProps {
  section: keyof Profile;
  // to open the profile at this item
  itemId?: string;
  children: ReactNode;
}

// from a CV to the facts behind it, which are only changed in the profile
export function ProfileLink({ section, itemId, children }: ProfileLinkProps) {
  const fromHere = useFromHere();
  return (
    <Link
      className="underline"
      to={`/profile/${section}${itemId === undefined ? "" : `#${itemId}`}`}
      state={fromHere}
    >
      {children}
    </Link>
  );
}
