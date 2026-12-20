import { webAddress } from "../links.ts";

export interface FoundLink {
  // as the text has it
  written: string;
  url: string;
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

const BROKEN = new RegExp(
  String.raw`(?<![\p{L}\d@./-])((?:https?:\/\/|www\.|${HOST}\/)\S*-)\n(?=[\p{L}\d])`,
  "gu",
);

// a long address runs on to the next line after a hyphen
export function withoutBrokenLinks(text: string): string {
  return text.replaceAll(BROKEN, "$1");
}

// Web addresses, also without their https://. One that is a name and nothing more, such
// as example.dev, could be a product as well, so it counts only where asked for.
export function linksIn(text: string, { bare = false } = {}): FoundLink[] {
  const matches = [
    ...text.matchAll(LINK),
    ...(bare ? text.matchAll(BARE) : []),
  ].map(([match]) => match.replace(/[.,;:!?)\]'’]+$/, ""));
  return [...new Set(matches)].flatMap((written) => {
    const url = webAddress(written);
    const isHost =
      url !== undefined && !NOT_A_DOMAIN.test(new URL(url).hostname);
    return isHost ? [{ written, url }] : [];
  });
}

const KNOWN_HOSTS: readonly [RegExp, string][] = [
  [/^github\./, "GitHub"],
  [/^gitlab\./, "GitLab"],
  [/^codeberg\./, "Codeberg"],
  [/^bitbucket\./, "Bitbucket"],
  [/^(?:[a-z]{2}\.)?linkedin\./, "LinkedIn"],
  [/^git\./, "Git"],
  [/^stackoverflow\./, "Stack Overflow"],
];

function hostLabel(url: string): string | undefined {
  const host = new URL(url).hostname.replace(/^www\./, "");
  return KNOWN_HOSTS.find(([pattern]) => pattern.test(host))?.[1];
}

export function linkLabel(url: string): string {
  return hostLabel(url) ?? "Website";
}

const CODE_HOSTS = new Set([
  "GitHub",
  "GitLab",
  "Codeberg",
  "Bitbucket",
  "Git",
]);

export function isCodeLink(url: string): boolean {
  return CODE_HOSTS.has(hostLabel(url) ?? "");
}
