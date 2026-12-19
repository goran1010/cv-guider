const dataUrls = import.meta.glob<string>("../../../../fixtures/files/*", {
  query: "?url&inline",
  import: "default",
});

export async function fixtureBytes(
  name: string,
): Promise<Uint8Array<ArrayBuffer>> {
  const load = dataUrls[`../../../../fixtures/files/${name}`];
  if (!load) throw new Error(`no fixture file called ${name}`);
  const base64 = (await load()).replace(/^.*;base64,/, "");
  // not with fetch, which tests put a stub in place of
  return Uint8Array.from(atob(base64), (byte) => byte.charCodeAt(0));
}

export async function fixtureFile(name: string, as = name): Promise<File> {
  return new File([await fixtureBytes(name)], as);
}
