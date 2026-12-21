import { useState } from "react";
import { sourceAt, webAddress, type Resource } from "../../core/index.ts";
import { FieldFrame, inputClass } from "../fields/FieldFrame.tsx";
import { Button } from "../sharedComponents/Button.tsx";
import { Notice } from "../sharedComponents/Notice.tsx";
import { useWorkspace } from "../../customHooks/useWorkspace.ts";

interface LinkFormProps {
  onLink: (url: string) => void;
  onShow: (resourceId: string) => void;
  onCancel: () => void;
}

export function LinkForm({ onLink, onShow, onCancel }: LinkFormProps) {
  const { resources } = useWorkspace();
  const [link, setLink] = useState("");
  const [problem, setProblem] = useState<string>();
  const [known, setKnown] = useState<Resource>();

  const goOn = () => {
    const url = webAddress(link);
    const source = url === undefined ? undefined : sourceAt(resources, url);
    setKnown(source);
    setProblem(undefined);
    if (url === undefined) {
      setProblem(
        link.trim() === ""
          ? "Paste the link first."
          : "That isn't a web address. One looks like https://example.com/article.",
      );
    } else if (!source) {
      onLink(url);
    }
  };

  return (
    <form
      aria-label="Link of the article"
      className="space-y-3"
      noValidate
      onSubmit={(event) => {
        event.preventDefault();
        goOn();
      }}
    >
      <FieldFrame
        label="Link"
        required
        hint="Where the article is. The app doesn't open web pages, so you paste the text in the next step."
        messages={problem === undefined ? [] : [problem]}
      >
        {({ id, describedBy, invalid }) => (
          <input
            id={id}
            type="url"
            autoFocus
            autoComplete="off"
            className={inputClass}
            value={link}
            placeholder="https://"
            aria-describedby={describedBy}
            aria-invalid={invalid}
            onChange={(event) => {
              setLink(event.currentTarget.value);
            }}
          />
        )}
      </FieldFrame>
      {known && (
        <Notice>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p>You have that one already: {known.title}</p>
            <Button
              onClick={() => {
                onShow(known.id);
              }}
            >
              Show it
            </Button>
          </div>
        </Notice>
      )}
      <div className="flex flex-wrap gap-2">
        <Button type="submit" variant="primary">
          Go on
        </Button>
        <Button variant="quiet" onClick={onCancel}>
          Cancel
        </Button>
      </div>
    </form>
  );
}
