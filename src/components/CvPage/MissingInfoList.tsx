import { useId } from "react";
import { Link } from "react-router";
import {
  profileItemNames,
  type MissingInfo,
  type Profile,
} from "../../core/index.ts";
import { useFromHere } from "../../customHooks/useWayBack.ts";
import { useWorkspace } from "../../customHooks/useWorkspace.ts";
import { PROFILE_SECTIONS } from "../ProfilePage/utils/sections.tsx";

function sectionOf(profile: Profile, itemId: string): string | undefined {
  return PROFILE_SECTIONS.find(({ id }) => {
    const section = profile[id];
    return Array.isArray(section) && section.some((item) => item.id === itemId);
  })?.id;
}

function ItemLink({ itemId }: { itemId: string }) {
  const { profile } = useWorkspace();
  const fromHere = useFromHere();
  const section = sectionOf(profile, itemId);
  if (section === undefined) return null;
  return (
    <Link
      className="text-accent-800 underline"
      to={`/profile/${section}#${itemId}`}
      state={fromHere}
    >
      Add it to {profileItemNames(profile).get(itemId)}
    </Link>
  );
}

export function MissingInfoList({
  questions,
}: {
  questions: readonly MissingInfo[];
}) {
  const headingId = useId();
  if (questions.length === 0) return null;
  return (
    <div role="group" aria-labelledby={headingId} className="text-sm">
      <h3 id={headingId} className="font-medium text-stone-900">
        Questions that would make it stronger
      </h3>
      <p className="mt-1">
        Answer the ones you can in your info, since a CV only states what's
        there.
      </p>
      <ul className="mt-2 list-disc space-y-2 pl-5">
        {questions.map(({ question, profileItemId }) => (
          <li key={question}>
            <span className="block">{question}</span>
            {profileItemId !== undefined && <ItemLink itemId={profileItemId} />}
          </li>
        ))}
      </ul>
    </div>
  );
}
