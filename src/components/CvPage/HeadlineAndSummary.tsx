import { useId } from "react";
import { isPhoto, type CvDraft, type Profile } from "../../core/index.ts";
import { TextAreaField } from "../fields/TextAreaField.tsx";
import { TextField } from "../fields/TextField.tsx";
import {
  emptyAsAbsent,
  withOptional,
  type Update,
} from "../../utils/update.ts";
import { IconTile } from "../sharedComponents/IconTile.tsx";
import type { IssuePath } from "../../customHooks/useWorkspace.ts";
import { SECTION_ICONS } from "../ProfilePage/utils/sectionIcons.ts";
import { AskAi } from "./AskAi.tsx";
import { INTRO_PART } from "./utils/cvParts.ts";

interface HeadlineAndSummaryProps {
  draft: CvDraft;
  updateDraft: Update<CvDraft>;
  profile: Profile;
  // of the draft
  path: IssuePath;
}

export function HeadlineAndSummary({
  draft,
  updateDraft,
  profile,
  path,
}: HeadlineAndSummaryProps) {
  const headingId = useId();
  const { basics } = profile;
  return (
    <section
      aria-labelledby={headingId}
      className="flex flex-col gap-4 rounded-lg border border-stone-200 bg-white p-4"
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-3">
          <IconTile icon={SECTION_ICONS.basics} />
          <h3 id={headingId} className="font-semibold">
            {INTRO_PART.title}
          </h3>
        </div>
        <div className="shrink-0">
          <AskAi part={INTRO_PART.id} title={INTRO_PART.title} />
        </div>
      </div>
      <TextField
        label="Headline"
        hint={
          basics.headline === undefined
            ? "A short line under your name, such as the role you're after."
            : "Leave empty to use the headline from your info."
        }
        placeholder={basics.headline}
        path={[...path, "headline"]}
        value={draft.headline}
        onChange={(headline) => {
          updateDraft((current) =>
            withOptional(current, "headline", emptyAsAbsent(headline)),
          );
        }}
      />
      <TextAreaField
        label="Summary"
        hint="Two or three sentences in your own voice: who you are, how you got here and what you'd bring."
        rows={4}
        path={[...path, "summary"]}
        value={draft.summary}
        onChange={(summary) => {
          updateDraft((current) =>
            withOptional(current, "summary", emptyAsAbsent(summary)),
          );
        }}
      />
      {isPhoto(basics.photo) && (
        <div className="flex flex-col gap-1">
          <label className="flex items-center gap-2 text-sm font-medium text-stone-800">
            <input
              type="checkbox"
              className="size-4 accent-accent-700"
              checked={draft.hidePhoto !== true}
              onChange={(event) => {
                const show = event.currentTarget.checked;
                updateDraft((current) =>
                  withOptional(current, "hidePhoto", show ? undefined : true),
                );
              }}
            />
            Show my photo
          </label>
          <p className="text-xs text-stone-500">
            Leave it off where CVs usually have no photo, such as the US and the
            UK.
          </p>
        </div>
      )}
    </section>
  );
}
