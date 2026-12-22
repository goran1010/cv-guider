import { httpUrlSchema } from "./schemas/common.ts";
import type { Resource } from "./schemas/resource.ts";

// What a person typed or pasted as a web address, which is often without its https://.
function webAddress(text: string): string | undefined {
  const typed = text.trim();
  const hasScheme = /^[a-z][a-z\d+.-]*:/i.test(typed);
  const url = URL.parse(hasScheme ? typed : `https://${typed}`);
  if (url === null || !httpUrlSchema.safeParse(url.href).success) {
    return undefined;
  }
  return url.hostname.includes(".") ? url.href : undefined;
}

const ARCHIVED =
  /^https?:\/\/web\.archive\.org\/web\/\d+[a-z_]*\/(?=https?:\/\/)/i;

// who sent the visitor, not which page it is
const TRACKING =
  /^(?:utm_.*|mc_[ce]id|fbclid|gclid|msclkid|igshid|ref|ref_src|source)$/i;

// the same for every way of writing one page's address
function pageKey(address: string): string | undefined {
  const url = URL.parse(address.replace(ARCHIVED, ""));
  if (url === null) return undefined;
  const query = [...url.searchParams]
    .filter(([name]) => !TRACKING.test(name))
    .map((pair) => pair.join("="))
    .sort();
  return [
    url.host.replace(/^www\./, ""),
    url.pathname.replace(/\/+$/, ""),
    ...query,
  ].join("\n");
}

function sourceAt(
  resources: readonly Resource[],
  url: string,
): Resource | undefined {
  const key = pageKey(url);
  if (key === undefined) return undefined;
  return resources.find(
    (resource) => resource.kind === "url" && pageKey(resource.url) === key,
  );
}

export { sourceAt, webAddress };
