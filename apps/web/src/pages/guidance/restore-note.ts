import type { DefaultPackChanges } from "@cv-guider/core";

const counted = (count: number, one: string) =>
  `${String(count)} ${one}${count === 1 ? "" : "s"}`;

// what restoring the default guidelines changes, or undefined when they're as they came
export function restoreNote({
  sources,
  guidelines,
  reworded,
  switched,
  dropped,
}: DefaultPackChanges): string | undefined {
  const back = [
    ...(sources > 0 ? [counted(sources, "source")] : []),
    ...(guidelines > 0 ? [counted(guidelines, "guideline")] : []),
  ].join(" and ");
  const parts = [
    ...(back === "" ? [] : [`brings back ${back}`]),
    ...(reworded > 0
      ? [`undoes your edits to ${counted(reworded, "guideline")}`]
      : []),
    ...(switched > 0
      ? [`switches ${counted(switched, "guideline")} back on or off`]
      : []),
    ...(dropped > 0
      ? [
          `takes out ${counted(dropped, "guideline")} from an earlier set of defaults`,
        ]
      : []),
  ];
  if (parts.length === 0) return undefined;
  const list = new Intl.ListFormat("en", { type: "conjunction" }).format(parts);
  return `This ${list}. Your own guidelines stay as they are.`;
}
