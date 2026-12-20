import {
  reviseSection,
  type CvDraft,
  type CvPreferences,
  type DraftSection,
  type Profile,
} from "@cv-guider/core";
import { useWorkspace } from "../../workspace/hooks.ts";
import { ChangeWithAi } from "./ChangeWithAi.tsx";
import { whatItsFor } from "./preferences.ts";
import { PROFILE_SECTION_NAMES } from "./profile-section-names.ts";
import { ProfileLink } from "./ProfileLink.tsx";
import { RevisionReview } from "./RevisionReview.tsx";
import { hasSameEntries } from "./section-entries.ts";

function suggestionsFor(
  { kind }: DraftSection,
  preferences: CvPreferences,
): string[] {
  const aim = whatItsFor(preferences);
  if (kind === "skills") {
    return [`Keep only what fits ${aim ?? "the rest of this CV"}`];
  }
  return [
    "Make it shorter",
    "Use plainer words",
    ...(aim === undefined ? [] : [`Put what fits ${aim} first`]),
  ];
}

interface RevisePanelProps {
  draft: CvDraft;
  draftIndex: number;
  section: DraftSection;
  title: string;
  profile: Profile;
  onApply: (revised: DraftSection) => void;
}

export function RevisePanel({
  draft: { preferences },
  draftIndex,
  section,
  title,
  profile,
  onApply,
}: RevisePanelProps) {
  const { guidelines } = useWorkspace();
  return (
    <ChangeWithAi
      title={title}
      draftIndex={draftIndex}
      current={section}
      suggestions={suggestionsFor(section, preferences)}
      factExample="a number or a tool"
      factsLink={
        <ProfileLink section={section.kind}>
          {PROFILE_SECTION_NAMES[section.kind]} in your profile
        </ProfileLink>
      }
      ask={(client, instruction, signal) =>
        reviseSection(
          client,
          { profile, guidelines, preferences, section, instruction },
          { signal },
        )
      }
      isChanged={({ before, result }) =>
        !hasSameEntries(before, result.section)
      }
      onApply={({ result }) => {
        onApply(result.section);
      }}
      review={(suggested, actions) => (
        <RevisionReview
          suggested={suggested}
          current={section}
          title={title}
          profile={profile}
          {...actions}
        />
      )}
    />
  );
}
