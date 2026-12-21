import { webAddress } from "../links.ts";

interface FoundLink {
  // as the text has it
  written: string;
  url: string;
}

interface LinksInOptions {
  // also a name and nothing more, such as example.dev
  bare?: boolean | undefined;
}

// names such as Node.js or main.py, which look like addresses
const NOT_A_DOMAIN =
  /\.(?:jsx?|tsx?|mjs|py|rb|php|css|html?|json|ya?ml|xml|csv|txt|md|sh|pdf|docx?)$/;
const HOST = String.raw`(?:[a-z\d](?:[a-z\d-]{0,61}[a-z\d])?\.){1,5}[a-z]{2,20}`;

const LINK = new RegExp(
  [
    String.raw`https?:\/\/[^\s<>|"]+`,
    String.raw`(?<![\p{L}\d@./-])www\.[^\s<>|"]+`,
    String.raw`(?<![\p{L}\d@./-])${HOST}\/[^\s<>|"]*`,
  ].join("|"),
  "gu",
);
const BARE = new RegExp(
  String.raw`(?<![\p{L}\d@./-])${HOST}(?![\p{L}\d@/-]|\.\p{L})`,
  "gu",
);
const TRAILING_PUNCTUATION = /[.,;:!?)\]'’]+$/;

const BROKEN = new RegExp(
  String.raw`(?<![\p{L}\d@./-])((?:https?:\/\/|www\.|${HOST}\/)\S*-)\n(?=[\p{L}\d])`,
  "gu",
);

// a long address runs on to the next line after a hyphen
function withoutBrokenLinks(text: string): string {
  return text.replaceAll(BROKEN, "$1");
}

// Web addresses, also without their https://. One that is a name and nothing more, such
// as example.dev, could be a product as well, so it counts only where asked for.
function linksIn(
  text: string,
  { bare = false }: LinksInOptions = {},
): FoundLink[] {
  const matches = [...text.matchAll(LINK)];
  if (bare) matches.push(...text.matchAll(BARE));
  const written = matches.map(([match]) =>
    match.replace(TRAILING_PUNCTUATION, ""),
  );

  const links: FoundLink[] = [];
  for (const address of new Set(written)) {
    const url = webAddress(address);
    if (url === undefined) continue;
    if (NOT_A_DOMAIN.test(new URL(url).hostname)) continue;
    links.push({ written: address, url });
  }
  return links;
}

const KNOWN_HOSTS = [
  { pattern: /^github\./, label: "GitHub" },
  { pattern: /^gitlab\./, label: "GitLab" },
  { pattern: /^codeberg\./, label: "Codeberg" },
  { pattern: /^bitbucket\./, label: "Bitbucket" },
  { pattern: /^(?:[a-z]{2}\.)?linkedin\./, label: "LinkedIn" },
  { pattern: /^git\./, label: "Git" },
  { pattern: /^stackoverflow\./, label: "Stack Overflow" },
];

function hostLabel(url: string): string | undefined {
  const host = new URL(url).hostname.replace(/^www\./, "");
  const known = KNOWN_HOSTS.find(({ pattern }) => pattern.test(host));
  return known?.label;
}

function linkLabel(url: string): string {
  return hostLabel(url) ?? "Website";
}

const CODE_HOSTS = new Set([
  "GitHub",
  "GitLab",
  "Codeberg",
  "Bitbucket",
  "Git",
]);

function isCodeLink(url: string): boolean {
  return CODE_HOSTS.has(hostLabel(url) ?? "");
}

export { isCodeLink, linkLabel, linksIn, withoutBrokenLinks };
export type { FoundLink };
