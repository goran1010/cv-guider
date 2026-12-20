import { isEmptyProfile } from "@cv-guider/core";
import { NavLink, useLocation, useParams } from "react-router";
import { PageHeading } from "../../ui/PageHeading.tsx";
import { useIssues, useWorkspace } from "../../workspace/hooks.ts";
import { NotFoundPage } from "../NotFoundPage.tsx";
import { PROFILE_SECTIONS } from "./sections.tsx";

function navClass({ isActive }: { isActive: boolean }): string {
  const base =
    "flex items-center justify-between gap-2 rounded-md px-3 py-1.5 text-sm whitespace-nowrap";
  return isActive
    ? `${base} bg-accent-50 font-medium text-accent-800`
    : `${base} text-stone-700 hover:bg-stone-100`;
}

// counts and issue badges share one box, so they line up down the menu
const badgeClass =
  "min-w-5 rounded-full px-1.5 text-center text-xs tabular-nums";

export function ProfilePage() {
  const { section: sectionId } = useParams();
  // keeps the way back to a CV while moving between sections
  const state: unknown = useLocation().state;
  const { profile } = useWorkspace();
  const issues = useIssues();
  const started = !isEmptyProfile(profile);
  const section = PROFILE_SECTIONS.find(({ id }) => id === sectionId);
  if (!section) return <NotFoundPage />;

  return (
    <>
      <PageHeading title="Profile">
        Your career facts, written once and used by every CV. Everything saves
        as you type.
      </PageHeading>
      <div className="flex flex-col gap-6 md:flex-row">
        <nav aria-label="Profile sections" className="md:w-48 md:shrink-0">
          {/* relative keeps the hidden badge labels inside the scrolling list */}
          <ul className="relative flex gap-1 overflow-x-auto pb-2 md:flex-col md:pb-0">
            {PROFILE_SECTIONS.map(({ id, label, count, isFilled }) => {
              const issueCount = issues.countUnder(["profile", id]);
              const itemCount = count?.(profile) ?? 0;
              return (
                <li key={id}>
                  <NavLink
                    to={`/profile/${id}`}
                    state={state}
                    className={navClass}
                  >
                    <span>{label}</span>
                    <span className="flex items-center gap-1">
                      {started && issueCount > 0 && (
                        <span
                          className={`${badgeClass} bg-amber-100 font-medium text-amber-900`}
                          title={`${String(issueCount)} to fix`}
                        >
                          <span aria-hidden="true">!</span>
                          <span className="sr-only">{issueCount} to fix</span>
                        </span>
                      )}
                      {issueCount === 0 && isFilled?.(profile) === true && (
                        <span className={`${badgeClass} text-stone-500`}>
                          <span aria-hidden="true">✓</span>
                          <span className="sr-only">filled in</span>
                        </span>
                      )}
                      {itemCount > 0 && (
                        <span className={`${badgeClass} text-stone-500`}>
                          {itemCount}
                        </span>
                      )}
                    </span>
                  </NavLink>
                </li>
              );
            })}
          </ul>
        </nav>
        <section className="min-w-0 flex-1" aria-labelledby="profile-section">
          <h2 id="profile-section" className="text-lg font-semibold">
            {section.label}
          </h2>
          <p className="mt-1 mb-5 max-w-prose text-sm text-stone-600">
            {section.intro}
          </p>
          {section.editor}
        </section>
      </div>
    </>
  );
}
