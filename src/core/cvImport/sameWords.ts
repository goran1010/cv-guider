// The words of a text without its case, punctuation and line breaks, which vary when a
// text is copied. "C", "C++" and "C#" stay different words.
function wordsOf(text: string): string[] {
  return (
    text
      .normalize("NFKC")
      .toLowerCase()
      .match(/[\p{L}\p{N}]+[+#]*/gu) ?? []
  );
}

const inOneString = (words: readonly string[]) => ` ${words.join(" ")} `;

export interface SourceWords {
  // whether the text has these words, one right after the other
  has: (value: string) => boolean;
}

export function sourceWords(text: string): SourceWords {
  const all = inOneString(wordsOf(text));
  return {
    has: (value) => {
      const words = wordsOf(value);
      return words.length > 0 && all.includes(inOneString(words));
    },
  };
}

// how many words a text has, and how many of them none of the others has
export function wordsMissingFrom(
  others: readonly string[],
  text: string,
): { all: number; missing: number } {
  const known = new Set(others.flatMap(wordsOf));
  const words = wordsOf(text);
  return {
    all: words.length,
    missing: words.filter((word) => !known.has(word)).length,
  };
}
