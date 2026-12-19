const dataUrls = import.meta.glob<string>("../../../../fixtures/files/*", {
  query: "?url&inline",
  import: "default",
});

export async function fixtureBytes(
  name: string,
): Promise<Uint8Array<ArrayBuffer>> {
  const load = dataUrls[`../../../../fixtures/files/${name}`];
  if (!load) throw new Error(`no fixture file called ${name}`);
  const response = await fetch(await load());
  return new Uint8Array(await response.arrayBuffer());
}

export async function fixtureFile(name: string, as = name): Promise<File> {
  return new File([await fixtureBytes(name)], as);
}
