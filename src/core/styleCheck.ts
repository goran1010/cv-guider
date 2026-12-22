import { profileForAi } from "./profileForAi.ts";
import { textOf } from "./profileText.ts";
import type { CvTexts } from "./schemas/draft.ts";
import type { Profile } from "./schemas/profile.ts";

type StyleWarningKind = "stock-phrase" | "qualifier" | "hype";

interface StyleWarning {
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

// names a CV is better without, also where the person's info uses them
const HYPE = [
  "rock ?stars?",
  "ninjas?",
  "gurus?",
  "wizards?",
  "jedi",
  "superstars?",
  "unicorns?",
  "10x",
];

function matcher(phrases: readonly string[]): RegExp {
  return new RegExp(
    `(?<![\\p{L}\\p{N}-])(?:${phrases.join("|")})(?![\\p{L}\\p{N}])`,
    "giu",
  );
}

const CHECKS = [
  {
    kind: "stock-phrase",
    pattern: matcher(STOCK_PHRASES),
    advice: "is on most CVs. Say what you did instead.",
    alsoWhenOwn: false,
  },
  {
    kind: "qualifier",
    pattern: matcher(QUALIFIERS),
    advice:
      "isn't in your info. Keep it only if it's true, or say it with a fact.",
    alsoWhenOwn: false,
  },
  {
    kind: "hype",
    pattern: matcher(HYPE),
    advice: "reads as a joke to most employers. Say what you do instead.",
    alsoWhenOwn: true,
  },
] as const;

function phrasesIn(text: string, pattern: RegExp): Set<string> {
  return new Set(text.toLowerCase().match(pattern));
}

// Warns on phrases that say nothing, on claims the profile doesn't make, and on hype.
// Where the profile itself uses the words, they're the person's own, except for hype.
function styleCheck(draft: CvTexts, profile: Profile): StyleWarning[] {
  const source = profileForAi(profile);
  const warnings: StyleWarning[] = [];

  function check(text: string, own: unknown, path: StyleWarning["path"]): void {
    const ownText = textOf(own).join("\n");
    for (const { kind, pattern, advice, alsoWhenOwn } of CHECKS) {
      const ownPhrases = phrasesIn(ownText, pattern);
      for (const phrase of phrasesIn(text, pattern)) {
        if (alsoWhenOwn || !ownPhrases.has(phrase)) {
          warnings.push({ kind, path, message: `"${phrase}" ${advice}` });
        }
      }
    }
  }

  if (draft.headline !== undefined) check(draft.headline, source, ["headline"]);
  if (draft.summary !== undefined) check(draft.summary, source, ["summary"]);
  for (const [sectionIndex, section] of draft.sections.entries()) {
    if (section.kind === "skills" || section.kind === "languages") continue;
    const items: readonly { id: string }[] = source[section.kind];
    for (const [itemIndex, item] of section.items.entries()) {
      const own = items.find(({ id }) => id === item.profileItemId);
      for (const [bulletIndex, bullet] of item.bullets.entries()) {
        const path = ["sections", sectionIndex, "items", itemIndex];
        check(bullet, own, [...path, "bullets", bulletIndex]);
      }
    }
  }
  return warnings;
}

export { styleCheck };
export type { StyleWarning, StyleWarningKind };
