import {
  USUAL_SECTION_ORDER,
  cvLabels,
  newSection,
  type CvDraft,
  type DraftSection,
  type Profile,
} from "@cv-guider/core";
import { useId } from "react";
import { TextField } from "../../fields/TextField.tsx";
import type { Update } from "../../fields/update.ts";
import { Button } from "../../ui/Button.tsx";
import type { IssuePath } from "../../workspace/hooks.ts";
import { HeadlineAndSummary } from "./HeadlineAndSummary.tsx";
import { ProfileChanges } from "./ProfileChanges.tsx";
import { SectionCard } from "./SectionCard.tsx";

// stable while sections of other kinds move around it, so open entries stay open
function sectionKey(sections: readonly DraftSection[], index: number): string {
  const kind = sections[index]?.kind ?? "";
  const nth = sections
    .slice(0, index)
    .filter((section) => section.kind === kind).length;
  return `${kind}-${String(nth)}`;
}

interface EditTabProps {
  draft: CvDraft;
  draftIndex: number;
  updateDraft: Update<CvDraft>;
  profile: Profile;
  path: IssuePath;
}

function AddSection({
  draft,
  updateDraft,
  profile,
}: Pick<EditTabProps, "draft" | "updateDraft" | "profile">) {
  const headingId = useId();
  const labels = cvLabels(draft.preferences.language);
  return (
    <div
      role="group"
      aria-labelledby={headingId}
      className="rounded-lg border border-dashed border-stone-300 p-4"
    >
      <h3 id={headingId} className="text-sm font-medium text-stone-800">
        Add a section
      </h3>
      <p className="mt-1 text-xs text-stone-500">
        It starts with everything of its kind that the other sections don't
        show. Add a kind twice to split it, such as paid and open-source work.
      </p>
      <div className="mt-3 flex flex-wrap gap-2">
        {USUAL_SECTION_ORDER.map((kind) => (
          <Button
            key={kind}
            onClick={() => {
              updateDraft((current) => ({
                ...current,
                sections: [
                  ...current.sections,
                  newSection(profile, kind, current.sections),
                ],
              }));
            }}
          >
            {labels.sections[kind]}
          </Button>
        ))}
      </div>
    </div>
  );
}

// everything on a CV that's done by hand
export function EditTab({
  draft,
  draftIndex,
  updateDraft,
  profile,
  path,
}: EditTabProps) {
  const parts = { draft, draftIndex, updateDraft, profile };
  return (
    <>
      <div>
        <h2 className="text-lg font-semibold">Edit by hand</h2>
        <p className="mt-1 max-w-[75ch] text-sm text-stone-600">
          {draft.offeredItems === undefined
            ? "So far this CV has everything in your info, and changes when your info does. Choose, order and reword it: what you type is on the CV right away."
            : "Choose, order and reword what's on this CV. What you type is on it right away. Names, dates and links come from your info."}
        </p>
      </div>
      <ProfileChanges
        draft={draft}
        updateDraft={updateDraft}
        profile={profile}
      />
      <TextField
        label="Name of this CV"
        required
        hint="For telling your CVs apart. It isn't printed."
        path={[...path, "name"]}
        value={draft.name}
        className="max-w-96"
        onChange={(name) => {
          updateDraft((current) => ({ ...current, name }));
        }}
      />
      <HeadlineAndSummary {...parts} path={path} />
      {draft.sections.length === 0 && (
        <p className="text-sm text-stone-600">
          No sections yet. Add one below.
        </p>
      )}
      <ol className="flex flex-col gap-4">
        {draft.sections.map((_, index) => (
          <li key={sectionKey(draft.sections, index)}>
            <SectionCard
              {...parts}
              index={index}
              path={[...path, "sections", index]}
            />
          </li>
        ))}
      </ol>
      <AddSection {...parts} />
    </>
  );
}
