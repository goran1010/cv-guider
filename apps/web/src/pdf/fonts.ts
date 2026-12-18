import { Font } from "@react-pdf/renderer";

export const FONT_FAMILY = "Carlito";

export interface FontSources {
  regular: string;
  bold: string;
  italic: string;
}

let registered = false;

// react-pdf keeps fonts in one global registry, so the first sources registered win
export function registerFonts({ regular, bold, italic }: FontSources) {
  if (registered) return;
  registered = true;
  Font.register({
    family: FONT_FAMILY,
    fonts: [
      { src: regular },
      { src: bold, fontWeight: 700 },
      { src: italic, fontStyle: "italic" },
    ],
  });
  // whole words: hyphenated lines read worse and break text copied out of the PDF
  Font.registerHyphenationCallback((word) => [word]);
}
