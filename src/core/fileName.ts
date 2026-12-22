type CvFileExtension = "pdf" | "docx" | "md" | "txt" | "json";

const UNSAFE_FILE_NAME_CHARACTERS = /[\\/:*?"<>|]/g;

function cvFileName(
  fullName: string,
  language: string,
  extension: CvFileExtension,
): string {
  const parts = [fullName, "CV", language]
    .flatMap((value) => value.trim().split(/\s+/))
    .map((part) => part.replace(UNSAFE_FILE_NAME_CHARACTERS, ""))
    .filter((part) => part.length > 0);

  return `${parts.join("-")}.${extension}`;
}

// in English whatever the CV's language, as in "Alex-Morgan-CV-Serbian.pdf"
function languageName(code: string): string {
  try {
    return new Intl.DisplayNames(["en"], { type: "language" }).of(code) ?? code;
  } catch {
    return code;
  }
}

export { cvFileName, languageName };
export type { CvFileExtension };
