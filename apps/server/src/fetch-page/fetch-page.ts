import { Agent, buildConnector, fetch, type Response } from "undici";
import { Refusal } from "../refusal.ts";
import { publicAddress, resolveName, type Resolve } from "./public-address.ts";

const MAX_REDIRECTS = 5;

const HEADERS = {
  // the README there says what it reads and how a site can turn it away
  "user-agent":
    "Mozilla/5.0 (compatible; CVGuider/1.0; +https://github.com/goran1010/cv-guider)",
  accept: "text/html,application/xhtml+xml",
  "accept-language": "en,*;q=0.5",
};

export interface Page {
  // where the redirects led
  url: string;
  contentType: string;
  body: Uint8Array;
}

export interface FetchPageOptions {
  resolve?: Resolve;
  connect?: buildConnector.connector;
  timeoutMs?: number;
  maxBytes?: number;
}

function pageUrl(address: string, base?: string): string {
  const url = URL.parse(address, base);
  if (
    url === null ||
    !/^https?:$/.test(url.protocol) ||
    // empty for the protocol's usual one
    url.port !== "" ||
    url.username !== "" ||
    url.password !== ""
  ) {
    throw new Refusal(422, "bad-address");
  }
  url.hash = "";
  return url.href;
}

// Looks a name up once and connects to the very address that was checked: looking it up
// again for the connection would let its owner answer with a private one the second time.
function connectToPublic(
  resolve: Resolve,
  connect: buildConnector.connector,
): buildConnector.connector {
  return (options, callback) => {
    publicAddress(options.hostname, resolve).then(
      (address) => {
        connect({ ...options, hostname: address }, callback);
      },
      (error: unknown) => {
        callback(error as Error, null);
      },
    );
  };
}

function refusalIn(error: unknown): Refusal | undefined {
  if (error instanceof Refusal) return error;
  return error instanceof Error ? refusalIn(error.cause) : undefined;
}

async function fromSite<T>(reply: Promise<T>): Promise<T> {
  try {
    return await reply;
  } catch (error) {
    throw refusalIn(error) ?? new Refusal(422, "site-unreachable");
  }
}

function checkStatus({ ok, status }: Response): void {
  if (ok) return;
  if (status === 404 || status === 410) {
    throw new Refusal(422, "page-not-found");
  }
  const isRefused = status >= 400 && status < 500;
  throw new Refusal(422, isRefused ? "site-refused" : "site-unreachable");
}

function htmlType({ headers }: Response): string {
  const contentType = headers.get("content-type") ?? "";
  if (!/^(?:text\/html|application\/xhtml\+xml)\s*(?:;|$)/i.test(contentType)) {
    throw new Refusal(422, "not-a-web-page");
  }
  return contentType;
}

// counts what comes out unpacked, so a small reply can't unpack into a huge page
async function readUpTo(maxBytes: number, { body }: Response) {
  const chunks: Uint8Array[] = [];
  let size = 0;
  for await (const chunk of body ?? []) {
    const bytes = chunk as Uint8Array;
    size += bytes.length;
    if (size > maxBytes) throw new Refusal(422, "page-too-large");
    chunks.push(bytes);
  }
  return Buffer.concat(chunks);
}

export async function fetchPage(
  address: string,
  {
    resolve = resolveName,
    connect = buildConnector({ timeout: 5_000 }),
    timeoutMs = 10_000,
    maxBytes = 2 * 1024 * 1024,
  }: FetchPageOptions = {},
): Promise<Page> {
  let url = pageUrl(address);
  const signal = AbortSignal.timeout(timeoutMs);
  const agent = new Agent({ connect: connectToPublic(resolve, connect) });
  try {
    for (let redirects = 0; redirects <= MAX_REDIRECTS; redirects++) {
      const response = await fromSite(
        fetch(url, {
          dispatcher: agent,
          redirect: "manual",
          signal,
          headers: HEADERS,
        }),
      );
      const location = response.headers.get("location");
      if (response.status < 300 || response.status > 399 || !location) {
        checkStatus(response);
        const contentType = htmlType(response);
        const body = await fromSite(readUpTo(maxBytes, response));
        return { url, contentType, body };
      }
      url = pageUrl(location, url);
      await response.body?.cancel();
    }
    throw new Refusal(422, "site-unreachable");
  } finally {
    await agent.destroy();
  }
}
