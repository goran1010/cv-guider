import type { CvDraft } from "../../core/index.ts";
import { formatTimestamp } from "../../utils/format.ts";
import { counted } from "./utils/counted.ts";
import { GuidelineList } from "./GuidelineList.tsx";

const LIST = new Intl.ListFormat("en");

// what the AI wrote a CV's text from
export function WrittenBy({
  at,
  recommendations,
  guidelineIds,
}: NonNullable<CvDraft["writtenBy"]>) {
  const wentBy = [
    ...(recommendations.length > 0
      ? [counted(recommendations.length, "recommendation")]
      : []),
    ...(guidelineIds.length > 0
      ? [counted(guidelineIds.length, "guideline")]
      : []),
  ];
  const when = `Written by the AI on ${formatTimestamp(at)}`;
  if (wentBy.length === 0) return <p className="text-stone-600">{when}.</p>;
  return (
    <details className="text-stone-600">
      <summary>
        {when}, going by {LIST.format(wentBy)}
      </summary>
      <div className="mt-2 space-y-2">
        {recommendations.length > 0 && (
          <ul aria-label="Recommendations" className="list-disc space-y-1 pl-5">
            {recommendations.map((text) => (
              <li key={text}>{text}</li>
            ))}
          </ul>
        )}
        {guidelineIds.length > 0 && (
          <ul aria-label="Guidelines" className="list-disc space-y-1 pl-5">
            <GuidelineList ids={guidelineIds} />
          </ul>
        )}
      </div>
    </details>
  );
}
