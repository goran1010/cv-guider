import { isEmptyProfile, profileItemNames } from "@cv-guider/core";
import { useEffect, useRef } from "react";
import { NavLink, useLocation, useParams } from "react-router";
import { useCvItCameFrom } from "../../from-cv.ts";
import { nextStep } from "../../next-step.ts";
import { ButtonLink } from "../../ui/Button.tsx";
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

// at the end of each section: the next one, and a CV once there's something to put on one
function WayOn({ sectionId }: { sectionId: string | undefined }) {
  const workspace = useWorkspace();
  const state: unknown = useLocation().state;
  const cv = useCvItCameFrom();
  const next =
    PROFILE_SECTIONS[
      PROFILE_SECTIONS.findIndex(({ id }) => id === sectionId) + 1
    ];
  const toCv =
    cv !== undefined
      ? {
          to: `/cvs/${cv.id}`,
          label: `Back to ${cv.name.trim() || "Untitled CV"}`,
        }
      : profileItemNames(workspace.profile).size > 0
        ? nextStep(workspace)
        : undefined;
  if (next === undefined && toCv === undefined) return null;
  return (
    <div className="mt-8 flex flex-wrap gap-2 border-t border-stone-200 pt-4">
      {next !== undefined && (
        <ButtonLink to={`/profile/${next.id}`} state={state}>
          Next: {next.label}
        </ButtonLink>
      )}
      {toCv !== undefined && <ButtonLink to={toCv.to}>{toCv.label}</ButtonLink>}
    </div>
  );
}

export function ProfilePage() {
  const menuRef = useRef<HTMLUListElement>(null);
  const { section: sectionId } = useParams();
  // keeps the way back to a CV while moving between sections
  const state: unknown = useLocation().state;
  const { profile } = useWorkspace();
  const issues = useIssues();
  const started = !isEmptyProfile(profile);
  const section = PROFILE_SECTIONS.find(({ id }) => id === sectionId);

  useEffect(() => {
    // on a phone the menu is wider than the screen
    const menu = menuRef.current;
    const current = menu?.querySelector<HTMLElement>("[aria-current=page]");
    if (!menu || !current) return;
    menu.scrollLeft =
      current.offsetLeft - (menu.clientWidth - current.offsetWidth) / 2;
  }, [sectionId]);

  if (!section) return <NotFoundPage />;

  return (
    <>
      <PageHeading title="Your info">
        Your career facts, written once and used by every CV. Everything saves
        as you type.
      </PageHeading>
      <div className="flex flex-col gap-6 md:flex-row">
        <nav aria-label="Parts of your info" className="md:w-48 md:shrink-0">
          {/* relative keeps the hidden badge labels inside the scrolling list */}
          <ul
            ref={menuRef}
            className="relative flex gap-1 overflow-x-auto pb-2 md:flex-col md:pb-0"
          >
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
          <WayOn sectionId={sectionId} />
        </section>
      </div>
    </>
  );
}
