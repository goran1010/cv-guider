import type { Recommendation } from "@cv-guider/core";
import { GuidelineList } from "./GuidelineList.tsx";

const LIST = new Intl.ListFormat("en");

function basisInShort({
  guidelineIds,
  preferences,
  general,
}: Recommendation["basis"]): string {
  const count = guidelineIds.length;
  return LIST.format([
    ...(count === 0
      ? []
      : [count === 1 ? "a guideline" : `${String(count)} guidelines`]),
    ...(preferences ? ["what this CV is for"] : []),
    ...(general ? ["general CV advice"] : []),
  ]);
}

function Basis({ basis }: { basis: Recommendation["basis"] }) {
  const { guidelineIds } = basis;
  const inShort = `Based on ${basisInShort(basis)}`;
  if (guidelineIds.length === 0) {
    return <p className="text-sm text-stone-600">{inShort}</p>;
  }
  return (
    <details className="text-sm text-stone-600">
      <summary className="cursor-pointer">{inShort}</summary>
      <ul className="mt-1 list-disc space-y-1 pl-5">
        <GuidelineList ids={guidelineIds} />
      </ul>
    </details>
  );
}

export function RecommendationItem({
  recommendation: { text, userEdit, basis },
}: {
  recommendation: Recommendation;
}) {
  return (
    <li className="space-y-1.5 py-3">
      <p className="text-stone-900">{userEdit ?? text}</p>
      <Basis basis={basis} />
    </li>
  );
}
