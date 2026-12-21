interface SourceWords {
  // whether the text has these words, one right after the other
  has: (value: string) => boolean;
}

interface MissingWords {
  all: number;
  missing: number;
}

// The words of a text without its case, punctuation and line breaks, which vary when a
// text is copied. "C", "C++" and "C#" stay different words.
function wordsOf(text: string): string[] {
  const words = text
    .normalize("NFKC")
    .toLowerCase()
    .match(/[\p{L}\p{N}]+[+#]*/gu);
  return words ?? [];
}

function inOneString(words: readonly string[]): string {
  return ` ${words.join(" ")} `;
}

function sourceWords(text: string): SourceWords {
  const all = inOneString(wordsOf(text));

  function has(value: string): boolean {
    const words = wordsOf(value);
    return words.length > 0 && all.includes(inOneString(words));
  }

  return { has };
}

// how many words a text has, and how many of them none of the others has
function wordsMissingFrom(
  others: readonly string[],
  text: string,
): MissingWords {
  const known = new Set(others.flatMap((other) => wordsOf(other)));
  const words = wordsOf(text);
  return {
    all: words.length,
    missing: words.filter((word) => !known.has(word)).length,
  };
}

export { sourceWords, wordsMissingFrom };
export type { SourceWords };
