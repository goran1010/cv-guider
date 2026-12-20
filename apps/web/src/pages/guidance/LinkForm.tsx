import {
  sourceAt,
  webAddress,
  type Article,
  type Resource,
} from "@cv-guider/core";
import { useEffect, useRef, useState } from "react";
import { canReadLinks, LinkError, readLink } from "../../api/read-link.ts";
import { FieldFrame, inputClass } from "../../fields/FieldFrame.tsx";
import { Button } from "../../ui/Button.tsx";
import { Notice } from "../../ui/Notice.tsx";
import { useWorkspace } from "../../workspace/hooks.ts";

type Status =
  | { name: "asking"; problem?: string }
  | { name: "reading" }
  | { name: "refused"; reason: string }
  | { name: "known"; source: Resource };

interface LinkFormProps {
  onArticle: (article: Article) => void;
  // the person brings the text of the page at this address
  onPaste: (url: string) => void;
  onShow: (resourceId: string) => void;
  onCancel: () => void;
}

export function LinkForm({
  onArticle,
  onPaste,
  onShow,
  onCancel,
}: LinkFormProps) {
  const { resources } = useWorkspace();
  const [link, setLink] = useState("");
  const [status, setStatus] = useState<Status>({ name: "asking" });
  const reading = useRef<AbortController>(null);
  const canRead = canReadLinks();
  const isReading = status.name === "reading";

  useEffect(
    () => () => {
      reading.current?.abort();
    },
    [],
  );

  async function read(url: string) {
    const { signal } = (reading.current = new AbortController());
    setStatus({ name: "reading" });
    try {
      const article = await readLink(url, signal);
      // the link may have led on to another address
      const source = sourceAt(resources, article.url);
      if (source) setStatus({ name: "known", source });
      else onArticle(article);
    } catch (error) {
      if (signal.aborted) return;
      if (!(error instanceof LinkError)) throw error;
      setStatus({ name: "refused", reason: error.message });
    }
  }

  const goOn = (next: (url: string) => void) => {
    const url = webAddress(link);
    if (url === undefined) {
      setStatus({
        name: "asking",
        problem:
          link.trim() === ""
            ? "Paste the link first."
            : "That isn't a web address. One looks like https://example.com/article.",
      });
      return;
    }
    const source = sourceAt(resources, url);
    if (source) setStatus({ name: "known", source });
    else next(url);
  };

  return (
    <form
      aria-label="Add a link"
      className="space-y-3"
      noValidate
      onSubmit={(event) => {
        event.preventDefault();
        if (isReading) return;
        goOn(canRead ? (url) => void read(url) : onPaste);
      }}
    >
      <FieldFrame
        label="Link"
        required
        hint={
          canRead
            ? "The link goes to the app's own server, which reads the page for you and keeps nothing."
            : "This copy of the app can't read web pages, so you paste the article's text in the next step."
        }
        messages={
          status.name === "asking" && status.problem !== undefined
            ? [status.problem]
            : []
        }
      >
        {({ id, describedBy, invalid }) => (
          <input
            id={id}
            type="url"
            autoFocus
            autoComplete="off"
            className={inputClass}
            value={link}
            readOnly={isReading}
            placeholder="https://"
            aria-describedby={describedBy}
            aria-invalid={invalid}
            onChange={(event) => {
              setLink(event.currentTarget.value);
            }}
          />
        )}
      </FieldFrame>
      <p role="status" className="text-sm text-stone-600 empty:hidden">
        {isReading && "Reading the page..."}
      </p>
      {status.name === "refused" && (
        <Notice tone="warning">{status.reason}</Notice>
      )}
      {status.name === "known" && (
        <Notice>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p>You have that one already: {status.source.title}</p>
            <Button
              onClick={() => {
                onShow(status.source.id);
              }}
            >
              Show it
            </Button>
          </div>
        </Notice>
      )}
      <div className="flex flex-wrap gap-2">
        <Button type="submit" variant="primary" aria-disabled={isReading}>
          {canRead ? "Read the article" : "Go on"}
        </Button>
        {canRead && (
          <Button
            onClick={() => {
              goOn(onPaste);
            }}
          >
            Paste the text instead
          </Button>
        )}
        <Button variant="quiet" onClick={onCancel}>
          Cancel
        </Button>
      </div>
    </form>
  );
}
