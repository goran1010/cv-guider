import { Link } from "react-router";
import type { Profile } from "../../core/index.ts";
import { nextStep } from "../../utils/nextStep.ts";
import { ButtonLink } from "../sharedComponents/Button.tsx";
import { Section } from "../sharedComponents/Section.tsx";
import { useIssues, useWorkspace } from "../../customHooks/useWorkspace.ts";
import { SECTION_ICONS } from "../ProfilePage/utils/sectionIcons.ts";
import { PROFILE_SECTIONS } from "../ProfilePage/utils/sections.tsx";

interface Added {
  id: keyof Profile;
  count: number;
}

interface AddedToInfoProps {
  added: readonly Added[];
}

function AddedToInfo({ added }: AddedToInfoProps) {
  const issues = useIssues();
  const next = nextStep(useWorkspace());
  const parts = PROFILE_SECTIONS.map(({ id, label }) => ({
    id,
    label,
    count: added.find((part) => part.id === id)?.count ?? 0,
    toFix: issues.countUnder(["profile", id]),
  })).filter(({ count, toFix }) => count + toFix > 0);
  const firstToFix = parts.find(({ toFix }) => toFix > 0);

  return (
    <Section title="It's in your info">
      <p>
        {firstToFix === undefined
          ? "Every CV you make draws from it. Read it through, and say more about what matters for the jobs you want: a CV often leaves out the best part."
          : "Some of it has gaps, because your CV didn't say it. Fill those in first, then make a CV from it."}
      </p>
      <ul className="divide-y divide-stone-200 rounded-md border border-stone-200">
        {parts.map(({ id, label, count, toFix }) => {
          const Icon = SECTION_ICONS[id];
          return (
            <li key={id} className="flex items-center gap-2.5 px-3 py-2">
              <Icon className="size-4 shrink-0 text-accent-800" />
              <Link className="underline" to={`/profile/${id}`}>
                {label}
              </Link>
              <span className="ml-auto text-right text-sm">
                {count > 0 && `${String(count)} added`}
                {toFix > 0 && (
                  <span className="ml-2 font-medium text-amber-900">
                    {toFix} to fill in
                  </span>
                )}
              </span>
            </li>
          );
        })}
      </ul>
      <div className="flex flex-wrap gap-2">
        {firstToFix !== undefined && (
          <ButtonLink to={`/profile/${firstToFix.id}`} variant="primary">
            Fill in what's missing
          </ButtonLink>
        )}
        <ButtonLink
          to={next.to}
          variant={firstToFix === undefined ? "primary" : "secondary"}
        >
          {next.label}
        </ButtonLink>
      </div>
    </Section>
  );
}

export { AddedToInfo };
export type { Added };
