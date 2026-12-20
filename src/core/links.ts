import { httpUrlSchema } from "./schemas/common.ts";
import type { Resource } from "./schemas/resource.ts";

// What a person typed or pasted as a web address, which is often without its https://.
export function webAddress(text: string): string | undefined {
  const typed = text.trim();
  const url = URL.parse(
    /^[a-z][a-z\d+.-]*:/i.test(typed) ? typed : `https://${typed}`,
  );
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

export function sourceAt(
  resources: readonly Resource[],
  url: string,
): Resource | undefined {
  const key = pageKey(url);
  return resources.find(
    (resource) =>
      key !== undefined &&
      resource.kind === "url" &&
      pageKey(resource.url) === key,
  );
}
