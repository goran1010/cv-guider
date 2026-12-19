import { profileForAi } from "./profile-for-ai.ts";
import { textOf } from "./profile-text.ts";
import type { CvTexts } from "./schemas/draft.ts";
import type { Profile } from "./schemas/profile.ts";

export type StyleWarningKind = "stock-phrase" | "qualifier";

export interface StyleWarning {
  kind: StyleWarningKind;
  path: (string | number)[];
  message: string;
}

// what most CVs say about themselves, and so says nothing about this person
const STOCK_PHRASES = [
  "proven track record",
  "track record",
  "proven",
  "demonstrated (?:ability|passion|skills?)",
  "passionate",
  "passion for",
  "enthusiastic",
  "eager",
  "highly motivated",
  "self-motivated",
  "motivated",
  "self-starter",
  "results-(?:driven|oriented|focused)",
  "driven by",
  "(?:deep|strong) commitment",
  "dedicated to",
  "detail-oriented",
  "(?:strong |keen )?attention to detail",
  "hands-on",
  "hard-?working",
  "team player",
  "teamwork",
  "problem[- ]solving",
  "(?:strong |excellent |great )?communication skills",
  "fast-paced",
  "tight deadlines",
  "best practices",
  "clean code",
  "cutting-edge",
  "state-of-the-art",
  "leverage[sd]?",
  "leveraging",
  "spearhead(?:ed|ing|s)?",
  "ready to contribute",
  "real-world",
  "user-(?:focused|centric)",
];

// claims of size, importance or effect that need a fact behind them
const QUALIFIERS = [
  "significant(?:ly)?",
  "substantial(?:ly)?",
  "dramatic(?:ally)?",
  "greatly",
  "critical",
  "complex",
  "strong(?:est)?",
  "excellent",
  "exceptional(?:ly)?",
  "outstanding",
  "high-(?:quality|performance)",
  "robust",
  "seamless(?:ly)?",
  "innovative",
  "world-class",
  "rigorous(?:ly)?",
  "comprehensive(?:ly)?",
  "successfully",
  "popular",
  "to (?:ensure|improve|enhance|optimise|optimize|streamline|facilitate|foster)",
  "ensuring",
  "improving",
  "enhancing",
  "optimising",
  "optimizing",
  "streamlining",
  "facilitating",
  "fostering",
  "demonstrating",
  "showcasing",
  "relevant to",
  "akin to",
  "transferable",
];

const matcher = (phrases: readonly string[]) =>
  new RegExp(
    `(?<![\\p{L}\\p{N}-])(?:${phrases.join("|")})(?![\\p{L}\\p{N}])`,
    "giu",
  );

const CHECKS = [
  {
    kind: "stock-phrase",
    pattern: matcher(STOCK_PHRASES),
    advice: "is on most CVs. Say what you did instead.",
  },
  {
    kind: "qualifier",
    pattern: matcher(QUALIFIERS),
    advice:
      "isn't in your profile. Keep it only if it's true, or say it with a fact.",
  },
] as const;

const phrasesIn = (text: string, pattern: RegExp) =>
  new Set(text.toLowerCase().match(pattern));

// Warns on phrases that say nothing and on claims the profile doesn't make. Where the
// profile itself uses the words, they're the person's own.
export function styleCheck(draft: CvTexts, profile: Profile): StyleWarning[] {
  const source = profileForAi(profile);

  const check = (
    text: string | undefined,
    own: unknown,
    path: StyleWarning["path"],
  ): StyleWarning[] => {
    if (text === undefined) return [];
    const ownText = textOf(own).join("\n");
    return CHECKS.flatMap(({ kind, pattern, advice }) => {
      const ownPhrases = phrasesIn(ownText, pattern);
      return [...phrasesIn(text, pattern)]
        .filter((phrase) => !ownPhrases.has(phrase))
        .map((phrase) => ({ kind, path, message: `"${phrase}" ${advice}` }));
    });
  };

  return [
    ...check(draft.headline, source, ["headline"]),
    ...check(draft.summary, source, ["summary"]),
    ...draft.sections.flatMap((section, sectionIndex) => {
      if (section.kind === "skills" || section.kind === "languages") return [];
      const items: readonly { id: string }[] = source[section.kind];
      return section.items.flatMap(({ profileItemId, bullets }, itemIndex) =>
        bullets.flatMap((bullet, bulletIndex) =>
          check(
            bullet,
            items.find(({ id }) => id === profileItemId),
            [
              "sections",
              sectionIndex,
              "items",
              itemIndex,
              "bullets",
              bulletIndex,
            ],
          ),
        ),
      );
    }),
  ];
}
