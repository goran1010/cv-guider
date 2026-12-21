interface NumberedText {
  pieces: string[];
  // the same pieces with their numbers in front, from 1, and the text's blank lines
  text: string;
}

const SENTENCE_END = /(?<=[.!?]["')\]]?)\s+(?=["'([]?\p{Lu})/u;

// The AI points at the person's words by number instead of copying them, so it can't
// change one. A piece is a sentence, or a line where nothing shows that one ends.
function numberPieces(text: string): NumberedText {
  const pieces: string[] = [];
  const numberedLines: string[] = [];
  for (const line of text.split("\n")) {
    const numbered: string[] = [];
    for (const piece of line.trim().split(SENTENCE_END)) {
      if (piece === "") continue;
      pieces.push(piece);
      numbered.push(`${String(pieces.length)}| ${piece}`);
    }
    numberedLines.push(numbered.join("\n"));
  }
  const numberedText = numberedLines
    .join("\n")
    .replaceAll(/\n{3,}/g, "\n\n")
    .trim();
  return { pieces, text: numberedText };
}

const LIST_MARK = /^(?:[•●○▪▫◦‣∙·*>]|[\u2010-\u2015-](?=\s))\s*/u;

// Puts pieces back together as the person wrote them, across the ends of lines.
function joinPieces(
  pieces: readonly string[],
  numbers: readonly number[],
): string {
  let text = "";
  for (const [index, number] of numbers.entries()) {
    let piece = pieces[number - 1] ?? "";
    if (index === 0) piece = piece.replace(LIST_MARK, "");
    // a word or an address broken at its hyphen
    const isBrokenWord = /[\p{L}\d]-$/u.test(text) && /^[\p{L}\d]/u.test(piece);
    if (isBrokenWord) {
      text += piece;
    } else {
      text += ` ${piece}`;
    }
  }
  return text.trim();
}

export { joinPieces, numberPieces };
export type { NumberedText };
