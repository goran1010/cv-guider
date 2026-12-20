export interface NumberedText {
  pieces: string[];
  // the same pieces with their numbers in front, from 1, and the text's blank lines
  text: string;
}

const SENTENCE_END = /(?<=[.!?]["')\]]?)\s+(?=["'([]?\p{Lu})/u;

// The AI points at the person's words by number instead of copying them, so it can't
// change one. A piece is a sentence, or a line where nothing shows that one ends.
export function numberPieces(text: string): NumberedText {
  const pieces: string[] = [];
  const lines = text.split("\n").map((line) =>
    line
      .trim()
      .split(SENTENCE_END)
      .filter((piece) => piece !== "")
      .map((piece) => `${String(pieces.push(piece))}| ${piece}`)
      .join("\n"),
  );
  return {
    pieces,
    text: lines
      .join("\n")
      .replaceAll(/\n{3,}/g, "\n\n")
      .trim(),
  };
}

const LIST_MARK = /^(?:[•●○▪▫◦‣∙·*>]|[\u2010-\u2015-](?=\s))\s*/u;

// Puts pieces back together as the person wrote them, across the ends of lines.
export function joinPieces(
  pieces: readonly string[],
  numbers: readonly number[],
): string {
  return numbers
    .map((number) => pieces[number - 1] ?? "")
    .map((piece, index) => (index === 0 ? piece.replace(LIST_MARK, "") : piece))
    .reduce(
      (text, piece) =>
        // a word or an address broken at its hyphen
        /[\p{L}\d]-$/u.test(text) && /^[\p{L}\d]/u.test(piece)
          ? text + piece
          : `${text} ${piece}`,
      "",
    )
    .trim();
}
