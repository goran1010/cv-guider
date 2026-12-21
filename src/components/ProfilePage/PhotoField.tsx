import { useId, useRef, useState } from "react";
import { isPhoto } from "../../core/index.ts";
import { PhotoError, photoFromFile } from "./utils/photo.ts";
import { Button } from "../sharedComponents/Button.tsx";
import { useIssues, type IssuePath } from "../../customHooks/useWorkspace.ts";

type Reading =
  { step: "idle" } | { step: "reading" } | { step: "failed"; message: string };

export function PhotoField({
  photo,
  path,
  onChange,
}: {
  photo: string | undefined;
  path: IssuePath;
  onChange: (photo: string | undefined) => void;
}) {
  const headingId = useId();
  const input = useRef<HTMLInputElement>(null);
  const [reading, setReading] = useState<Reading>({ step: "idle" });
  const issues = [
    ...new Set(
      useIssues()
        .at(path)
        .map(({ message }) => message),
    ),
  ];

  async function choose(file: File) {
    setReading({ step: "reading" });
    try {
      onChange(await photoFromFile(file));
      setReading({ step: "idle" });
    } catch (error) {
      if (!(error instanceof PhotoError)) console.error(error);
      setReading({
        step: "failed",
        message:
          error instanceof PhotoError
            ? error.message
            : "This browser can't read that image. Try a JPEG or PNG.",
      });
    }
  }

  return (
    <div
      role="group"
      aria-labelledby={headingId}
      className="flex flex-col gap-2"
    >
      <h3 id={headingId} className="text-sm font-medium text-stone-800">
        Photo <span className="font-normal text-stone-500">(optional)</span>
      </h3>
      <p className="-mt-1 text-xs text-stone-500">
        Shown top right on your CVs' PDFs; each CV can hide it. It's cut to a
        square, stays in this browser and never goes to the AI.
      </p>
      <div className="flex items-center gap-4">
        {isPhoto(photo) && (
          <img
            src={photo}
            alt="Your photo"
            className="size-24 rounded-lg border border-stone-200 object-cover"
          />
        )}
        <div className="flex flex-wrap gap-2">
          <Button
            disabled={reading.step === "reading"}
            onClick={() => {
              input.current?.click();
            }}
          >
            {photo === undefined ? "Add a photo" : "Replace the photo"}
          </Button>
          {photo !== undefined && (
            <Button
              variant="quiet"
              onClick={() => {
                onChange(undefined);
                setReading({ step: "idle" });
              }}
            >
              Remove the photo
            </Button>
          )}
          <input
            ref={input}
            type="file"
            accept="image/*"
            aria-label="Photo file"
            hidden
            onChange={(event) => {
              const field = event.currentTarget;
              const file = field.files?.[0];
              field.value = "";
              if (file) void choose(file);
            }}
          />
        </div>
      </div>
      <p role="status" className="text-xs font-medium text-stone-700">
        {reading.step === "reading" && "Preparing the photo…"}
        {reading.step === "failed" && reading.message}
      </p>
      {issues.length > 0 && (
        <p className="text-xs font-medium text-red-700">{issues.join(" ")}</p>
      )}
    </div>
  );
}
