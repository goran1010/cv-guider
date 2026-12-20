import { ZipTooLargeError } from "./zip.ts";

export const SOURCE_FILE_TYPES = ".pdf,.docx,.txt,.md,.markdown";

const MAX_MEGABYTES = 20;
const MAX_PAGES = 100;
const MAX_SECONDS = 30;

const PASTE = "or paste its text as a note";
const PROBLEMS = {
  tooBig: `That file is too big: the app reads files up to ${String(MAX_MEGABYTES)} MB. Save the part about CVs as a file of its own, ${PASTE}.`,
  password: `That file is protected with a password. Save a copy without one, ${PASTE}.`,
  olderWord: `That's an older Word file. Save it as .docx or PDF, ${PASTE}.`,
  scan: "There's no text in that PDF, only pictures of it, such as a scan. The app can't read those: type or paste the text as a note.",
  empty: "There's no text in that file.",
  otherType:
    "The app reads PDF, Word (.docx), text and Markdown files. Paste the text of anything else as a note.",
  damaged: `That file can't be opened. It may be damaged, or not what its name says. Save it again, ${PASTE}.`,
  notLoaded:
    "The part of the app that reads these files didn't load. Check your connection, reload the page and try again.",
  tooSlow: `That file takes too long to read. Save the part about CVs as a file of its own, ${PASTE}.`,
};

// message is written to be shown to the person as it is
export class SourceFileError extends Error {}

const TEXT_FILE = /\.(?:txt|md|markdown)$/i;

type Bytes = Uint8Array<ArrayBuffer>;

function startsWith(bytes: Bytes, ...signature: number[]): boolean {
  return signature.every((byte, index) => bytes[index] === byte);
}

const isZip = (bytes: Bytes) => startsWith(bytes, 0x50, 0x4b, 0x03, 0x04);
// what Word wrote before .docx, and what wraps a .docx with a password
const isOlderOffice = (bytes: Bytes) =>
  startsWith(bytes, 0xd0, 0xcf, 0x11, 0xe0);

function contains(bytes: Bytes, text: string, encoding: string): boolean {
  return new TextDecoder(encoding).decode(bytes).includes(text);
}

const isPdf = (bytes: Bytes) =>
  contains(bytes.subarray(0, 1024), "%PDF-", "latin1");

function decodeText(bytes: Bytes): string {
  if (startsWith(bytes, 0xff, 0xfe)) {
    return new TextDecoder("utf-16le").decode(bytes);
  }
  if (startsWith(bytes, 0xfe, 0xff)) {
    return new TextDecoder("utf-16be").decode(bytes);
  }
  if (bytes.includes(0)) throw new SourceFileError(PROBLEMS.damaged);
  try {
    return new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  } catch {
    // older Windows programs
    return new TextDecoder("windows-1252").decode(bytes);
  }
}

// bullets come out of a PDF as whatever character its symbol font has them at
export function tidyText(text: string): string {
  return text
    .replaceAll(/\r\n?/g, "\n")
    .replaceAll(/[\u00a0\u2000-\u200a\u202f]/g, " ")
    .replaceAll(/^[ \t]*[\ue000-\uf8ff\u2022\u25cf\u25aa\u25e6][ \t]*/gm, "- ")
    .replaceAll(/[\ue000-\uf8ff\u00ad\u200b\ufeff]/g, "")
    .replaceAll(/[^\P{Cc}\n\t]/gu, "")
    .split("\n")
    .map((line) => line.trimEnd())
    .join("\n")
    .replaceAll(/\n{3,}/g, "\n\n")
    .trim();
}

async function load<Module>(module: Promise<Module>): Promise<Module> {
  try {
    return await module;
  } catch (error) {
    throw new SourceFileError(PROBLEMS.notLoaded, { cause: error });
  }
}

async function readPdf(bytes: Bytes): Promise<string> {
  const [{ pdfText }] = await load(
    Promise.all([import("./pdf-text.ts"), import("./pdf-worker.ts")]),
  );
  const signal = AbortSignal.timeout(MAX_SECONDS * 1000);
  try {
    const { text, pages } = await pdfText(bytes, {
      signal,
      maxPages: MAX_PAGES,
    });
    if (pages > MAX_PAGES) {
      throw new SourceFileError(
        `That file has ${String(pages)} pages, and the app reads up to ${String(MAX_PAGES)}. Save the part about CVs as a file of its own, ${PASTE}.`,
      );
    }
    if (tidyText(text) === "") throw new SourceFileError(PROBLEMS.scan);
    return text;
  } catch (error) {
    if (signal.aborted) throw new SourceFileError(PROBLEMS.tooSlow);
    if (error instanceof Error && error.name === "PasswordException") {
      throw new SourceFileError(PROBLEMS.password);
    }
    throw error;
  }
}

async function readDocx(bytes: Bytes): Promise<string> {
  const { docxText, NotWordError } = await load(import("./docx-text.ts"));
  try {
    return await docxText(bytes);
  } catch (error) {
    if (error instanceof NotWordError) {
      throw new SourceFileError(PROBLEMS.otherType);
    }
    if (error instanceof ZipTooLargeError) {
      throw new SourceFileError(PROBLEMS.tooBig);
    }
    throw error;
  }
}

async function readBytes(bytes: Bytes, name: string): Promise<string> {
  // the contents decide what a file is, since its name can say anything
  if (isPdf(bytes)) return readPdf(bytes);
  if (isZip(bytes)) return readDocx(bytes);
  if (isOlderOffice(bytes)) {
    throw new SourceFileError(
      contains(bytes, "EncryptedPackage", "utf-16le")
        ? PROBLEMS.password
        : PROBLEMS.olderWord,
    );
  }
  if (TEXT_FILE.test(name)) return decodeText(bytes);
  throw new SourceFileError(
    /\.(?:pdf|docx)$/i.test(name) ? PROBLEMS.damaged : PROBLEMS.otherType,
  );
}

// The text of a PDF, Word, text or Markdown file. It's all done in the browser.
export async function readSourceFile(file: File): Promise<string> {
  if (file.size > MAX_MEGABYTES * 1024 * 1024) {
    throw new SourceFileError(PROBLEMS.tooBig);
  }
  let text: string;
  try {
    text = tidyText(
      await readBytes(new Uint8Array(await file.arrayBuffer()), file.name),
    );
  } catch (error) {
    if (error instanceof SourceFileError) throw error;
    throw new SourceFileError(PROBLEMS.damaged, { cause: error });
  }
  if (text === "") throw new SourceFileError(PROBLEMS.empty);
  return text;
}

// "cv_tips-2024.pdf" -> "cv tips 2024"
export function titleFromFileName(name: string): string {
  const title = name
    .replace(/\.[^.]+$/, "")
    .replaceAll(/[-_\s]+/g, " ")
    .trim();
  return title === "" ? name : title;
}
