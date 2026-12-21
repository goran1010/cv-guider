const END_OF_DIRECTORY = 0x06054b50;
const DIRECTORY_ENTRY = 0x02014b50;
const END_LENGTH = 22;
const LONGEST_COMMENT = 0xffff;
const STORED = 0;
const DEFLATED = 8;

export class ZipTooLargeError extends Error {}

function endOfDirectory(view: DataView): number {
  const first = Math.max(0, view.byteLength - END_LENGTH - LONGEST_COMMENT);
  for (let at = view.byteLength - END_LENGTH; at >= first; at--) {
    if (view.getUint32(at, true) === END_OF_DIRECTORY) return at;
  }
  throw new Error("No zip directory");
}

// A few kilobytes can unpack to gigabytes, so it stops at the limit rather than
// believing the size the file gives.
async function inflate(
  packed: Uint8Array<ArrayBuffer>,
  maxBytes: number,
): Promise<Uint8Array> {
  const stream = new Response(packed).body?.pipeThrough(
    new DecompressionStream("deflate-raw"),
  );
  if (!stream) throw new Error("Nothing to unpack");
  const chunks: Uint8Array[] = [];
  let length = 0;
  for await (const chunk of stream) {
    length += chunk.length;
    if (length > maxBytes) throw new ZipTooLargeError();
    chunks.push(chunk);
  }
  const all = new Uint8Array(length);
  let at = 0;
  for (const chunk of chunks) {
    all.set(chunk, at);
    at += chunk.length;
  }
  return all;
}

// One file out of a zip, or undefined when it isn't in there.
export async function unzipFile(
  zip: Uint8Array<ArrayBuffer>,
  name: string,
  maxBytes: number,
): Promise<Uint8Array | undefined> {
  const view = new DataView(zip.buffer, zip.byteOffset, zip.byteLength);
  const end = endOfDirectory(view);
  const count = view.getUint16(end + 10, true);
  let at = view.getUint32(end + 16, true);

  for (let index = 0; index < count; index++) {
    if (view.getUint32(at, true) !== DIRECTORY_ENTRY) {
      throw new Error("Not a zip directory entry");
    }
    const nameLength = view.getUint16(at + 28, true);
    const nameStart = at + 46;
    const entryName = new TextDecoder().decode(
      zip.subarray(nameStart, nameStart + nameLength),
    );
    if (entryName === name) {
      const method = view.getUint16(at + 10, true);
      const packedSize = view.getUint32(at + 20, true);
      const header = view.getUint32(at + 42, true);
      // the header in front of the data has lengths of its own for the same fields
      const start =
        header +
        30 +
        view.getUint16(header + 26, true) +
        view.getUint16(header + 28, true);
      const packed = zip.subarray(start, start + packedSize);
      if (method === STORED) {
        if (packed.length > maxBytes) throw new ZipTooLargeError();
        return packed;
      }
      if (method === DEFLATED) return inflate(packed, maxBytes);
      throw new Error("Packed in a way that isn't supported");
    }
    at =
      nameStart +
      nameLength +
      view.getUint16(at + 30, true) +
      view.getUint16(at + 32, true);
  }
  return undefined;
}
