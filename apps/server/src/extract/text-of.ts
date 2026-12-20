const SKIPPED =
  "script, style, noscript, template, svg, iframe, object, button, select, textarea";

const BLOCKS =
  "address, article, aside, blockquote, dd, details, div, dl, dt, fieldset, figcaption, figure, footer, form, h1, h2, h3, h4, h5, h6, header, hr, li, main, nav, ol, p, pre, section, summary, table, ul";

// in a table's cell these make it a page laid out with a table, as old sites have
const LAYOUT = "p, ul, ol, h1, h2, h3, h4, h5, h6, pre, blockquote, table";

const isElement = (node: Node): node is Element => node.nodeType === 1;
const isText = (node: Node): node is Text => node.nodeType === 3;

interface Block {
  text: string;
  kind: "paragraph" | "list" | "table";
}

function inlineText(node: Node): string {
  // soft hyphens and zero-width characters would keep a quote from being found again
  if (isText(node)) {
    return node.data.replace(/[\u00AD\u200B\u2060\uFEFF]/g, "");
  }
  if (!isElement(node) || node.matches(SKIPPED)) return "";
  // the source's own line breaks mean nothing, so a real one is marked until the end
  if (node.localName === "br") return "\v";
  return [...node.childNodes].map(inlineText).join("");
}

function tidy(text: string): string {
  return text
    .split("\v")
    .map((line) => line.replace(/\s+/g, " ").trim())
    .join("\n")
    .trim();
}

const onOneLine = (text: string) => text.replace(/\s+/g, " ").trim();

const paragraph = (text: string): Block[] =>
  text === "" ? [] : [{ text, kind: "paragraph" }];

function listItems(list: Element): Block[] {
  const items = [...list.children].filter((item) => item.localName === "li");
  return items.flatMap((item, index): Block[] => {
    const text = blocksIn(item)
      .map((block) => block.text)
      .join("\n")
      .replaceAll("\n", "\n  ");
    if (text === "") return [];
    const mark = list.localName === "ol" ? `${(index + 1).toString()}.` : "-";
    return [{ text: `${mark} ${text}`, kind: "list" }];
  });
}

function tableRows(table: Element): Block[] {
  const isLayout = table.querySelector(`:is(td, th) :is(${LAYOUT})`);
  if (isLayout) {
    return [...table.querySelectorAll("td, th")]
      .filter((cell) => cell.closest("table") === table)
      .flatMap(blocksIn);
  }
  return [...table.querySelectorAll("tr")].flatMap((row): Block[] => {
    const cells = [...row.children].map((cell) =>
      onOneLine(inlineText(cell).replaceAll("\v", " ")),
    );
    return cells.every((cell) => cell === "")
      ? []
      : [{ text: cells.join(" | "), kind: "table" }];
  });
}

function blocksFrom(element: Element): Block[] {
  const { localName } = element;
  const level = /^h([1-6])$/.exec(localName)?.[1];
  if (level !== undefined) {
    const text = onOneLine(inlineText(element).replaceAll("\v", " "));
    return paragraph(text && `${"#".repeat(Number(level))} ${text}`);
  }
  if (localName === "ul" || localName === "ol") return listItems(element);
  if (localName === "table") return tableRows(element);
  if (localName === "pre") return paragraph(element.textContent.trim());
  return blocksIn(element);
}

// text next to blocks, as in <div>Some text <p>A paragraph</p></div>, is a paragraph too
function blocksIn(element: Element): Block[] {
  const blocks: Block[] = [];
  let loose = "";
  const endLoose = () => {
    blocks.push(...paragraph(tidy(loose)));
    loose = "";
  };
  for (const node of element.childNodes) {
    const isBlock =
      isElement(node) &&
      !node.matches(SKIPPED) &&
      (node.matches(BLOCKS) || node.querySelector(BLOCKS) !== null);
    if (isBlock) {
      endLoose();
      blocks.push(...blocksFrom(node));
    } else {
      loose += inlineText(node);
    }
  }
  endLoose();
  return blocks;
}

// An element as plain text, in the form that a Word file's text has: a blank line between
// paragraphs, none between the items of a list or the rows of a table.
export function textOf(element: Element): string {
  let text = "";
  let previous: Block | undefined;
  for (const block of blocksIn(element)) {
    if (previous) {
      const goesOn = block.kind !== "paragraph" && block.kind === previous.kind;
      text += goesOn ? "\n" : "\n\n";
    }
    text += block.text;
    previous = block;
  }
  return text;
}
