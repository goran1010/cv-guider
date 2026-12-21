import { useState, type ReactNode, type RefObject } from "react";
import { SOURCE_FILE_TYPES } from "../../utils/sourceFiles/readSourceFile.ts";

interface FileDropProps {
  // the file field, which has no look of its own: a button in the area clicks it
  input: RefObject<HTMLInputElement | null>;
  label: string;
  isBusy: boolean;
  onFile: (file: File) => void;
  onSeveralFiles: () => void;
  children: ReactNode;
}

// an area to pick a file in or drop one on
export function FileDrop({
  input,
  label,
  isBusy,
  onFile,
  onSeveralFiles,
  children,
}: FileDropProps) {
  const [isOver, setIsOver] = useState(false);

  const take = (files: FileList) => {
    const [file] = files;
    if (file === undefined) return;
    if (files.length > 1) onSeveralFiles();
    else onFile(file);
  };

  return (
    <div
      className={`flex flex-wrap items-center gap-x-3 gap-y-2 rounded-lg border border-dashed p-4 ${isOver ? "border-accent-700 bg-accent-50" : "border-stone-300"}`}
      onDragOver={(event) => {
        if (!event.dataTransfer.types.includes("Files")) return;
        event.preventDefault();
        setIsOver(true);
      }}
      onDragLeave={() => {
        setIsOver(false);
      }}
      onDrop={(event) => {
        event.preventDefault();
        setIsOver(false);
        if (!isBusy) take(event.dataTransfer.files);
      }}
    >
      {children}
      <input
        ref={input}
        type="file"
        accept={SOURCE_FILE_TYPES}
        aria-label={label}
        hidden
        onChange={(event) => {
          const field = event.currentTarget;
          if (field.files) take(field.files);
          field.value = "";
        }}
      />
    </div>
  );
}

// fileName: the file being read
export function FileDropHint({ fileName }: { fileName: string | undefined }) {
  return (
    <p role="status" className="text-sm break-words text-stone-600">
      {fileName !== undefined ? (
        `Getting the text out of ${fileName}...`
      ) : (
        <>
          A file can be PDF, Word, text or Markdown.
          <span className="pointer-coarse:hidden">
            {" "}
            You can also drop it here.
          </span>
        </>
      )}
    </p>
  );
}
