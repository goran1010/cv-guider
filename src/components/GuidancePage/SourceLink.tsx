import { siteOf } from "../../utils/format.ts";

// a restored backup can hold any text here, so only a web address becomes a link
export function SourceLink({ url }: { url: string }) {
  const site = siteOf(url);
  if (site === undefined) return null;
  return (
    <p className="text-sm">
      <a
        className="font-medium text-accent-700 underline hover:text-accent-800"
        href={url}
        target="_blank"
        rel="noreferrer"
      >
        Read it on {site}
      </a>
    </p>
  );
}
