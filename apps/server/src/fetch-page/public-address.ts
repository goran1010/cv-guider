import { lookup } from "node:dns/promises";
import ipaddr from "ipaddr.js";
import { Refusal } from "../refusal.ts";

// the only part of IPv6 in public use: outside it are the old forms that carry an IPv4
// address, private networks and what isn't assigned
const PUBLIC_IPV6 = ipaddr.IPv6.parseCIDR("2000::/3");

// a public address by its number, but inside Azure it gives a machine its secrets
const AZURE_PLATFORM = "168.63.129.16";

export function isPublic(address: string): boolean {
  if (!ipaddr.isValid(address)) return false;
  const parsed = ipaddr.parse(address);
  return (
    parsed.range() === "unicast" &&
    (parsed instanceof ipaddr.IPv4 || parsed.match(PUBLIC_IPV6)) &&
    parsed.toString() !== AZURE_PLATFORM
  );
}

export type Resolve = (hostname: string) => Promise<string[]>;

export const resolveName: Resolve = async (hostname) => {
  const found = await lookup(hostname, { all: true, order: "ipv4first" });
  return found.map(({ address }) => address);
};

function isUnknownName(error: unknown): boolean {
  return (
    error instanceof Error &&
    "code" in error &&
    (error.code === "ENOTFOUND" || error.code === "ENODATA")
  );
}

// A private address gets the same answer as a name that doesn't exist, so nobody can
// learn the names on our network by asking.
export async function publicAddress(
  hostname: string,
  resolve: Resolve,
): Promise<string> {
  let addresses: string[];
  try {
    addresses = await resolve(hostname);
  } catch (error) {
    throw new Refusal(
      422,
      isUnknownName(error) ? "bad-address" : "site-unreachable",
    );
  }
  const [first] = addresses;
  if (first === undefined || !addresses.every(isPublic)) {
    throw new Refusal(422, "bad-address");
  }
  return first;
}
