import type { Guideline, GuidelineCategory } from "@cv-guider/core";

const CATEGORY_LABELS: Record<GuidelineCategory, string> = {
  structure: "Structure",
  content: "Content",
  wording: "Wording",
  length: "Length",
  formatting: "Formatting",
  ats: "Applicant tracking systems",
  market: "Country or market",
  other: "Other",
};

export function GuidelineItem({ guideline }: { guideline: Guideline }) {
  const { text, category, quote, caveat, enabled } = guideline;

  return (
    <li className="space-y-1.5 py-3">
      <p className={enabled ? "text-stone-900" : "text-stone-500"}>{text}</p>
      <p className="text-xs text-stone-500">
        {CATEGORY_LABELS[category]}
        {!enabled && ", off"}
      </p>
      {quote !== undefined && (
        <blockquote className="border-l-2 border-stone-200 pl-3 text-sm text-stone-600">
          "{quote}"
        </blockquote>
      )}
      {caveat !== undefined && (
        <p className="text-sm text-amber-900">
          <span className="font-medium">Off at first: it may not fit you.</span>{" "}
          {caveat}
        </p>
      )}
    </li>
  );
}
