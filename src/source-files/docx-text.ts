import { unzipFile } from "./zip.ts";

// far more than the text of any handbook, whose pictures are in files of their own
const MAX_XML_BYTES = 30 * 1024 * 1024;

export class NotWordError extends Error {}

function parseXml(bytes: Uint8Array): Document {
  const xml = new TextDecoder().decode(bytes);
  // Word never writes one, and entities declared in it could grow without end
  if (xml.includes("<!DOCTYPE")) throw new Error("Unexpected document type");
  const parsed = new DOMParser().parseFromString(xml, "application/xml");
  if (parsed.getElementsByTagName("parsererror").length > 0) {
    throw new Error("Malformed XML");
  }
  return parsed;
}

// the relationships name the main part: usually word/document.xml, but Word on the web
// writes word/document2.xml
async function mainPart(zip: Uint8Array<ArrayBuffer>): Promise<string> {
  const relationships = await unzipFile(zip, "_rels/.rels", MAX_XML_BYTES);
  if (relationships === undefined) throw new NotWordError();
  for (const element of parseXml(relationships).getElementsByTagName("*")) {
    if (element.getAttribute("Type")?.endsWith("/officeDocument")) {
      return (element.getAttribute("Target") ?? "").replace(/^\//, "");
    }
  }
  throw new NotWordError();
}

// deleted text of tracked changes, and the second copy of a text box for older Words
const SKIPPED = new Set(["del", "moveFrom", "Fallback", "pPr", "rPr"]);

function inlineText(element: Element): string {
  let text = "";
  for (const child of element.children) {
    const { localName } = child;
    if (SKIPPED.has(localName)) continue;
    if (localName === "t") text += child.textContent;
    else if (localName === "tab") text += "\t";
    else if (localName === "br" || localName === "cr") text += "\n";
    else if (localName === "noBreakHyphen") text += "-";
    else if (localName === "txbxContent") text += `\n${blockText(child)}\n`;
    else text += inlineText(child);
  }
  return text;
}

interface Block {
  text: string;
  kind: "paragraph" | "list" | "table";
}

function hasChild(element: Element, ...path: string[]): boolean {
  const [first, ...rest] = path;
  if (first === undefined) return true;
  return [...element.children].some(
    (child) => child.localName === first && hasChild(child, ...rest),
  );
}

function blocksIn(element: Element): Block[] {
  return [...element.children].flatMap((child): Block[] => {
    const { localName } = child;
    if (SKIPPED.has(localName)) return [];
    if (localName === "p") {
      const isListItem = hasChild(child, "pPr", "numPr");
      const text = inlineText(child).trim();
      return text === ""
        ? []
        : [
            isListItem
              ? { text: `- ${text}`, kind: "list" }
              : { text, kind: "paragraph" },
          ];
    }
    if (localName === "tbl") {
      const rows = [...child.children].filter((row) => row.localName === "tr");
      return rows.map((row) => ({
        text: [...row.children]
          .filter((cell) => cell.localName === "tc")
          .map((cell) => blockText(cell).replaceAll(/\s*\n\s*/g, " "))
          .join(" | "),
        kind: "table",
      }));
    }
    return blocksIn(child);
  });
}

// a blank line between paragraphs, none between the items of a list or rows of a table
function blockText(element: Element): string {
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

export async function docxText(file: Uint8Array<ArrayBuffer>): Promise<string> {
  const part = await mainPart(file);
  const bytes = await unzipFile(file, part, MAX_XML_BYTES);
  if (bytes === undefined) throw new NotWordError();
  const root = parseXml(bytes).documentElement;
  // a spreadsheet and a presentation are zips with a main part too
  if (root.localName !== "document") throw new NotWordError();
  return blockText(root);
}
