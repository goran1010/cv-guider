// cspell:ignore Saveti čćđšž ČĆĐŠŽ Jedna stranica dovoljna Proveri pravopis Über nendobj
import { describe, expect, test, vi } from "vitest";
import { fixtureBytes, fixtureFile } from "../../../utils/fixtureFiles.ts";
import {
  readSourceFile,
  SourceFileError,
  tidyText,
  titleFromFileName,
} from "../../../../src/utils/sourceFiles/readSourceFile.ts";
import {
  unzipFile,
  ZipTooLargeError,
} from "../../../../src/utils/sourceFiles/zip.ts";

// Vite's address for the worker means nothing to Node, where pdfjs finds its own
vi.mock("../../../../src/utils/sourceFiles/pdfWorker.ts", () => ({}));

const read = async (name: string, as?: string) =>
  readSourceFile(await fixtureFile(name, as));

const withoutLayout = (text: string) =>
  text
    .replaceAll(/^- /gm, "")
    .replaceAll(/\s*\|\s*|\s+/g, " ")
    .trim();

function blankPdf(pages: number): File {
  const page = "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 100 100] >>";
  const numbers = Array.from({ length: pages }, (_, index) => index + 3);
  const objects = [
    "<< /Type /Catalog /Pages 2 0 R >>",
    `<< /Type /Pages /Count ${String(pages)} /Kids [${numbers.map((number) => `${String(number)} 0 R`).join(" ")}] >>`,
    ...numbers.map(() => page),
  ];
  const body = objects
    .map((object, index) => `${String(index + 1)} 0 obj\n${object}\nendobj\n`)
    .join("");
  return new File(
    [`%PDF-1.4\n${body}trailer\n<< /Root 1 0 R >>\n%%EOF`],
    "blank.pdf",
  );
}

describe("readSourceFile", () => {
  test("gets the same text out of a Word file and its PDF", async () => {
    const [word, pdf] = await Promise.all([
      read("careers-handout.docx"),
      read("careers-handout.pdf"),
    ]);

    expect(word).toContain(
      "Layout\n\n- Two pages at most. If you have less than five years of experience, aim for one\n- Reverse chronological order: newest first in every section\n",
    );
    expect(pdf).toContain("Layout\n- Two pages at most.");
    expect(withoutLayout(pdf)).toBe(withoutLayout(word));
  });

  test.each(["layout.docx", "layout.pdf"])(
    "keeps letters, lists and tables of %s",
    async (name) => {
      const text = await read(name);

      expect(text).toContain("Saveti za CV: čćđšž ČĆĐŠŽ");
      expect(text).toContain(
        "- Jedna stranica je dovoljna.\n- Proveri pravopis.",
      );
      expect(withoutLayout(text)).toContain(
        "Link your projects Rate skills with stars",
      );
    },
  );

  test("reads what Word and Word on the web write around the text", async () => {
    expect(await read("word-markup.docx")).toBe(
      [
        "Keep it to one page.",
        "Before\tafter the tab\nand a new line",
        "In a text box",
        "A link",
      ].join("\n\n"),
    );
  });

  test.each([
    ["UTF-8", [0xc3, 0x9c, 0x62, 0x65, 0x72, 0x20, 0xc4, 0x8d]],
    [
      "UTF-8 with a mark in front",
      [0xef, 0xbb, 0xbf, 0xc3, 0x9c, 0x62, 0x65, 0x72, 0x20, 0xc4, 0x8d],
    ],
    [
      "UTF-16",
      [0xff, 0xfe, 0xdc, 0, 0x62, 0, 0x65, 0, 0x72, 0, 0x20, 0, 0x0d, 0x01],
    ],
    [
      "UTF-16, the other way around",
      [0xfe, 0xff, 0, 0xdc, 0, 0x62, 0, 0x65, 0, 0x72, 0, 0x20, 0x01, 0x0d],
    ],
  ])("reads a text file in %s", async (_, bytes) => {
    const file = new File([new Uint8Array(bytes)], "tips.txt");

    expect(await readSourceFile(file)).toBe("Über č");
  });

  test("reads a text file from an older Windows program", async () => {
    const bytes = new Uint8Array([0x63, 0x61, 0x66, 0xe9]);

    expect(await readSourceFile(new File([bytes], "tips.md"))).toBe("café");
  });

  test.each([
    [
      "a locked Word file",
      "locked.docx",
      undefined,
      /protected with a password/,
    ],
    ["a locked PDF", "locked.pdf", undefined, /protected with a password/],
    [
      "a Word file from before .docx",
      "older-word.doc",
      undefined,
      /older Word/,
    ],
    ["a scan", "scan.pdf", undefined, /only pictures of it/],
    ["a picture", "picture.png", undefined, /^The app reads PDF, Word/],
    [
      "a picture named .pdf",
      "picture.png",
      "cv-tips.pdf",
      /not what its name says/,
    ],
    [
      "a picture named .txt",
      "picture.png",
      "cv-tips.txt",
      /not what its name says/,
    ],
  ])("says what to do about %s", async (_, name, as, message) => {
    const reading = read(name, as);

    await expect(reading).rejects.toThrow(SourceFileError);
    await expect(reading).rejects.toThrow(message);
  });

  test("says what to do about a file that's cut off", async () => {
    for (const name of ["careers-handout.docx", "careers-handout.pdf"]) {
      const bytes = (await fixtureBytes(name)).slice(0, 3_000);

      await expect(readSourceFile(new File([bytes], name))).rejects.toThrow(
        /can't be opened|no text/,
      );
    }
  });

  test("refuses a file over the size limit before opening it", async () => {
    const file = new File(["x"], "guide.pdf");
    Object.defineProperty(file, "size", { value: 21 * 1024 * 1024 });

    await expect(readSourceFile(file)).rejects.toThrow(/up to 20 MB/);
  });

  test("says how many pages are too many", async () => {
    await expect(readSourceFile(blankPdf(101))).rejects.toThrow(
      /has 101 pages, and the app reads up to 100/,
    );
    await expect(readSourceFile(blankPdf(100))).rejects.toThrow(
      /only pictures of it/,
    );
  });

  test("gives up on a PDF that takes too long", async () => {
    const timeout = vi
      .spyOn(AbortSignal, "timeout")
      .mockImplementationOnce(() => {
        const limit = new AbortController();
        queueMicrotask(() => {
          limit.abort();
        });
        return limit.signal;
      });

    await expect(read("careers-handout.pdf")).rejects.toThrow(
      /takes too long to read/,
    );
    expect(timeout).toHaveBeenCalledWith(30_000);
  });

  test("refuses an empty file", async () => {
    await expect(
      readSourceFile(new File([" \n "], "tips.txt")),
    ).rejects.toThrow("There's no text in that file.");
  });
});

describe("unzipFile", () => {
  test("stops unpacking at the limit", async () => {
    const zip = await fixtureBytes("careers-handout.docx");

    await expect(unzipFile(zip, "word/document.xml", 1_000)).rejects.toThrow(
      ZipTooLargeError,
    );
    expect(await unzipFile(zip, "word/nothing.xml", 1_000)).toBeUndefined();
  });
});

describe("tidyText", () => {
  test("turns bullet symbols into dashes and drops what can't be seen", () => {
    expect(
      tidyText(
        "\uf0b7 One\r\n \u2022Two\u00a0words \n\n\n\nsoft\u00adly\u0007",
      ),
    ).toBe("- One\n- Two words\n\nsoftly");
  });
});

describe("titleFromFileName", () => {
  test.each([
    ["cv_tips-2024.pdf", "cv tips 2024"],
    ["Guide v1.2.docx", "Guide v1.2"],
    [".pdf", ".pdf"],
  ])("makes %s into %s", (name, title) => {
    expect(titleFromFileName(name)).toBe(title);
  });
});
