import {
  INTRO_FIELDS,
  reviseIntro,
  type CvDraft,
  type CvIntro,
  type CvPreferences,
  type Profile,
} from "../../core/index.ts";
import { withOptional, type Update } from "../../utils/update.ts";
import { useWorkspace } from "../../customHooks/useWorkspace.ts";
import { ChangeWithAi, type Suggested } from "./ChangeWithAi.tsx";
import { whatItsFor } from "./utils/preferences.ts";
import { ProfileLink } from "./ProfileLink.tsx";
import { SuggestedChange, Versions } from "./SuggestedChange.tsx";

const NAMES = { headline: "Headline", summary: "Summary" };

function suggestionsFor(
  { headline, summary }: CvIntro,
  preferences: CvPreferences,
): string[] {
  const aim = whatItsFor(preferences);
  if (headline === undefined && summary === undefined) {
    return ["Write a headline and a summary", "Write only a summary"];
  }
  return [
    ...(headline === undefined ? ["Write a headline"] : []),
    ...(summary === undefined ? ["Write a summary"] : []),
    "Make it shorter",
    "Use plainer words",
    ...(aim === undefined ? [] : [`Bring out what fits ${aim}`]),
  ];
}

const changedFields = ({
  before,
  result: { intro },
}: Suggested<CvIntro, { intro: CvIntro }>) =>
  INTRO_FIELDS.filter((field) => before[field] !== intro[field]);

const asLines = (text: string | undefined) =>
  text === undefined ? [] : [text];

interface ReviseIntroProps {
  draft: CvDraft;
  draftIndex: number;
  updateDraft: Update<CvDraft>;
  profile: Profile;
  title: string;
}

export function ReviseIntro({
  draft: { preferences, headline, summary },
  draftIndex,
  updateDraft,
  profile,
  title,
}: ReviseIntroProps) {
  const { guidelines } = useWorkspace();
  const current: CvIntro = {
    ...(headline === undefined ? {} : { headline }),
    ...(summary === undefined ? {} : { summary }),
  };
  const factsLink = (
    <ProfileLink section="notes">Notes in your info</ProfileLink>
  );
  return (
    <ChangeWithAi
      title={title}
      draftIndex={draftIndex}
      current={current}
      isEmpty={headline === undefined && summary === undefined}
      suggestions={suggestionsFor(current, preferences)}
      factExample="how you got into programming"
      factsLink={factsLink}
      ask={(client, instruction, signal) =>
        reviseIntro(
          client,
          { profile, guidelines, preferences, intro: current, instruction },
          { signal },
        )
      }
      isChanged={(suggested) => changedFields(suggested).length > 0}
      onApply={(suggested) => {
        updateDraft((draft) =>
          changedFields(suggested).reduce(
            (changed, field) =>
              withOptional(changed, field, suggested.result.intro[field]),
            draft,
          ),
        );
      }}
      review={(suggested, actions) => {
        const { before, result } = suggested;
        const fields = changedFields(suggested);
        return (
          <SuggestedChange
            title={title}
            notFollowed={result.notFollowed}
            factsLink={factsLink}
            isEdited={fields.some((field) => before[field] !== current[field])}
            {...actions}
          >
            <ol className="flex flex-col gap-3">
              {fields.map((field) => (
                <Versions
                  key={field}
                  name={NAMES[field]}
                  now={asLines(current[field])}
                  suggested={asLines(result.intro[field])}
                  isList={false}
                  notes={() =>
                    result.warnings
                      .filter(({ path: [where] }) => where === field)
                      .map(({ message }) => message)
                  }
                />
              ))}
            </ol>
          </SuggestedChange>
        );
      }}
    />
  );
}
