export type CvFileExtension = "pdf" | "docx" | "md" | "txt" | "json";

const UNSAFE_FILE_NAME_CHARACTERS = /[\\/:*?"<>|]/g;

export function cvFileName(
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
