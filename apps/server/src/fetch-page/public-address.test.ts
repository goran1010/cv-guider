import { describe, expect, it } from "vitest";
import { isPublic, publicAddress } from "./public-address.ts";

describe("isPublic", () => {
  it.each([
    "1.1.1.1",
    "93.184.215.14",
    "172.15.0.1",
    "172.32.0.1",
    "192.167.1.1",
    "2606:4700:4700::1111",
    "2a00:1450:400d:80c::200e",
  ])("lets %s through", (address) => {
    expect(isPublic(address)).toBe(true);
  });

  it.each([
    ["this host", "0.0.0.0"],
    ["this network", "0.1.2.3"],
    ["loopback", "127.0.0.1"],
    ["the rest of loopback", "127.255.255.254"],
    ["private, 10", "10.0.0.5"],
    ["private, 172, where Docker's networks are", "172.18.0.4"],
    ["private, 172, the end", "172.31.255.255"],
    ["private, 192", "192.168.1.1"],
    ["shared by a provider's customers", "100.64.0.1"],
    ["Alibaba's metadata", "100.100.100.200"],
    ["link-local, with the metadata of most clouds", "169.254.169.254"],
    ["Amazon's container credentials", "169.254.170.2"],
    ["Oracle's metadata", "192.0.0.192"],
    ["Azure's platform address", "168.63.129.16"],
    ["documentation 1", "192.0.2.1"],
    ["documentation 2", "198.51.100.1"],
    ["documentation 3", "203.0.113.1"],
    ["6to4 relays", "192.88.99.1"],
    ["benchmarks", "198.18.0.1"],
    ["the end of benchmarks", "198.19.255.255"],
    ["multicast", "224.0.0.1"],
    ["reserved", "240.0.0.1"],
    ["broadcast", "255.255.255.255"],
    ["IPv6 unspecified", "::"],
    ["IPv6 loopback", "::1"],
    ["IPv4 in IPv6, loopback", "::ffff:127.0.0.1"],
    ["IPv4 in IPv6, written in hex", "::ffff:a9fe:a9fe"],
    ["IPv4 in IPv6, the old form", "::127.0.0.1"],
    ["IPv4 in IPv6, translated", "::ffff:0:127.0.0.1"],
    ["IPv4 in IPv6, NAT64", "64:ff9b::7f00:1"],
    ["IPv4 in IPv6, local NAT64", "64:ff9b:1::7f00:1"],
    ["IPv4 in IPv6, 6to4", "2002:7f00:1::"],
    ["IPv4 in IPv6, Teredo", "2001:0:4136:e378:8000:63bf:3fff:fdd2"],
    ["IPv6 private", "fd00:ec2::254"],
    ["IPv6 private, the other half", "fc00::1"],
    ["IPv6 link-local", "fe80::1"],
    ["IPv6 link-local with a zone", "fe80::1%eth0"],
    ["IPv6 site-local", "fec0::1"],
    ["IPv6 documentation", "2001:db8::1"],
    ["IPv6 documentation, the newer range", "3fff::1"],
    ["IPv6 benchmarks", "2001:2::1"],
    ["IPv6 multicast", "ff02::1"],
    ["IPv6 to nowhere", "100::1"],
    ["not an address", "example.com"],
    ["nothing", ""],
  ])("keeps out %s: %s", (_name, address) => {
    expect(isPublic(address)).toBe(false);
  });
});

describe("publicAddress", () => {
  it("gives the first of a name's addresses", async () => {
    const resolve = () => Promise.resolve(["1.1.1.1", "2606:4700:4700::1111"]);
    expect(await publicAddress("site.example", resolve)).toBe("1.1.1.1");
  });

  it.each([
    ["one private address among public ones", ["1.1.1.1", "10.0.0.5"]],
    ["no address", []],
  ])("refuses a name with %s", async (_name, addresses) => {
    await expect(
      publicAddress("site.example", () => Promise.resolve(addresses)),
    ).rejects.toMatchObject({ code: "bad-address" });
  });

  it.each([
    ["ENOTFOUND", "bad-address"],
    ["EAI_AGAIN", "site-unreachable"],
  ])("answers the lookup's %s with %s", async (code, expected) => {
    const failed = Object.assign(new Error("lookup"), { code });
    await expect(
      publicAddress("site.example", () => Promise.reject(failed)),
    ).rejects.toMatchObject({ code: expected });
  });
});
