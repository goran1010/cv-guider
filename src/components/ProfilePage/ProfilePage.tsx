import { ArrowRight, Check, FileUp } from "lucide-react";
import { useEffect, useRef } from "react";
import { NavLink, useLocation, useParams } from "react-router";
import { isEmptyProfile, profileItemNames } from "../../core/index.ts";
import { nextStep } from "../../utils/nextStep.ts";
import { ButtonLink } from "../sharedComponents/Button.tsx";
import { IconTile } from "../sharedComponents/IconTile.tsx";
import { PageHeading } from "../sharedComponents/PageHeading.tsx";
import { Saved } from "../sharedComponents/Saved.tsx";
import { IMPORT_PATH, useWayBack } from "../../customHooks/useWayBack.ts";
import { useIssues, useWorkspace } from "../../customHooks/useWorkspace.ts";
import { NotFoundPage } from "../layout/NotFoundPage.tsx";
import { CvsToDecideOn } from "./CvsToDecideOn.tsx";
import { DeleteInfo } from "./DeleteInfo.tsx";
import { ProfileContactDetails } from "./ProfileContactDetails.tsx";
import { SECTION_ICONS } from "./utils/sectionIcons.ts";
import { PROFILE_SECTIONS } from "./utils/sections.tsx";

function navClass({ isActive }: { isActive: boolean }): string {
  const base =
    "flex items-center gap-2.5 rounded-md px-3 py-2 text-sm whitespace-nowrap";
  return isActive
    ? `${base} bg-accent-50 font-medium text-accent-800 ring-1 ring-accent-100 ring-inset`
    : `${base} text-stone-700 hover:bg-stone-100`;
}

// as wide as the check mark's box, so they line up down the menu
const badgeClass =
  "min-w-5 rounded-full px-1.5 text-center text-xs tabular-nums";

// at the end of each section: the next one, and a CV once there's something to put on one
function WayOn({ sectionId }: { sectionId: string | undefined }) {
  const workspace = useWorkspace();
  const state: unknown = useLocation().state;
  const back = useWayBack();
  const next =
    PROFILE_SECTIONS[
      PROFILE_SECTIONS.findIndex(({ id }) => id === sectionId) + 1
    ];
  const toCv =
    back !== undefined
      ? { to: back.to, label: `Back to ${back.name}` }
      : profileItemNames(workspace.profile).size > 0
        ? nextStep(workspace)
        : undefined;
  if (next === undefined && toCv === undefined) return null;
  return (
    <div className="mt-8 flex flex-wrap gap-2 border-t border-stone-200 pt-4">
      {next !== undefined && (
        <ButtonLink to={`/profile/${next.id}`} state={state}>
          Next: {next.label}
          <ArrowRight />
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
      <PageHeading
        title="Your info"
        sign={<Saved key={section.id} />}
        action={
          <div className="flex flex-wrap items-center gap-2">
            <ButtonLink to={IMPORT_PATH}>
              <FileUp />
              Import your CV
            </ButtonLink>
            <DeleteInfo />
          </div>
        }
      >
        Your career facts, written once and used by every CV. What you change
        here is on your CVs right away, except where a CV has its own text.
      </PageHeading>
      <div className="flex flex-col gap-6 md:flex-row">
        {/* on a phone its parts are in the outer box, so the CVs can come last there */}
        <div className="max-md:contents md:sticky md:top-4 md:flex md:w-48 md:shrink-0 md:flex-col md:gap-4 md:self-start">
          <nav aria-label="Parts of your info">
            {/* relative keeps the hidden badge labels inside the scrolling list */}
            <ul
              ref={menuRef}
              className="relative flex gap-1 overflow-x-auto pb-2 md:flex-col md:pb-0"
            >
              {PROFILE_SECTIONS.map(({ id, label, count, isFilled }) => {
                const Icon = SECTION_ICONS[id];
                const issueCount = issues.countUnder(["profile", id]);
                const itemCount = count?.(profile) ?? 0;
                return (
                  <li key={id}>
                    <NavLink
                      to={`/profile/${id}`}
                      state={state}
                      className={navClass}
                    >
                      <Icon className="size-4 shrink-0" />
                      {label}
                      <span className="ml-auto flex items-center gap-1">
                        {started && issueCount > 0 && (
                          <span
                            className={`${badgeClass} bg-amber-100 font-medium text-amber-900`}
                            title={`${String(issueCount)} to fix`}
                          >
                            <span aria-hidden="true">!</span>
                            <span className="sr-only">
                              , {issueCount} to fix
                            </span>
                          </span>
                        )}
                        {issueCount === 0 && isFilled?.(profile) === true && (
                          <span className="w-5 text-accent-800">
                            <Check className="mx-auto size-4" />
                            <span className="sr-only">, filled in</span>
                          </span>
                        )}
                        {itemCount > 0 && (
                          <span
                            className={`${badgeClass} bg-stone-200/70 text-stone-700`}
                          >
                            <span aria-hidden="true">{itemCount}</span>
                            <span className="sr-only">
                              , {itemCount}{" "}
                              {itemCount === 1 ? "entry" : "entries"}
                            </span>
                          </span>
                        )}
                      </span>
                    </NavLink>
                  </li>
                );
              })}
            </ul>
          </nav>
          <CvsToDecideOn />
        </div>
        <section className="min-w-0 flex-1" aria-labelledby="profile-section">
          <div className="mb-5 flex gap-3">
            <IconTile icon={SECTION_ICONS[section.id]} />
            <div>
              <h2 id="profile-section" className="text-lg font-semibold">
                {section.label}
              </h2>
              <p className="mt-0.5 max-w-prose text-sm text-stone-600">
                {section.intro}
              </p>
            </div>
          </div>
          <div className="mb-5 empty:hidden">
            <ProfileContactDetails />
          </div>
          {section.count === undefined ? (
            <div className="rounded-lg border border-stone-200 bg-white p-5">
              {section.editor}
            </div>
          ) : (
            section.editor
          )}
          <WayOn sectionId={sectionId} />
        </section>
      </div>
    </>
  );
}
