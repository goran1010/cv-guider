import {
  ARTICLE_PATH,
  articleSchema,
  serverErrorSchema,
  type Article,
  type ServerError,
  type ServerProblem,
} from "@cv-guider/core";

const LOCAL_SERVER = "http://localhost:3001";

// the server itself gives up on a slow site sooner
const MAX_SECONDS = 30;

const OUR_FAULT =
  "Something went wrong on the app's server. Try again in a while, or paste the text instead.";

const PASTE = "Open it yourself and paste the text instead.";

const PROBLEMS: Record<ServerProblem, string> = {
  "bad-address":
    "There's no public page at that address. Check the link for a typo.",
  "page-not-found":
    "That site has no page at that address. Check the link for a typo.",
  "site-refused": `That site doesn't let the app read its pages. ${PASTE}`,
  "site-unreachable": "That site doesn't answer. It may be down for a while.",
  "not-a-web-page":
    "That link leads to a file, not to a page. Download it and add it as a file.",
  "page-too-large": `That page is too big for the app to read. ${PASTE}`,
  "no-article": `The app found no article on that page. ${PASTE}`,
  "too-many-requests":
    "You've added a lot of links in a short time. Try again in a few minutes.",
  busy: "The app's server is busy right now. Try again in a minute.",
  "bad-request": OUR_FAULT,
  "wrong-origin": OUR_FAULT,
  "no-such-route": OUR_FAULT,
  "server-error": OUR_FAULT,
};

// message is written to be shown to the person as it is
export class LinkError extends Error {}

function serverUrl(): string | undefined {
  const { VITE_API_URL: configured, DEV } = import.meta.env;
  const url = configured ?? (DEV ? LOCAL_SERVER : "");
  return url === "" ? undefined : url;
}

// The app works without a server too: then the person pastes an article's text.
export function canReadLinks(): boolean {
  return serverUrl() !== undefined;
}

function problemText({ code, retryAfterSeconds }: ServerError["error"]) {
  if (code !== "too-many-requests" || retryAfterSeconds === undefined) {
    return PROBLEMS[code];
  }
  const minutes = Math.ceil(retryAfterSeconds / 60);
  return `You've added a lot of links in a short time. Try again in ${minutes === 1 ? "a minute" : `${String(minutes)} minutes`}.`;
}

async function bodyOf(response: Response): Promise<unknown> {
  try {
    return await response.json();
  } catch {
    return undefined;
  }
}

// Has our server read the page behind a link. The server gets the link and nothing else.
export async function readLink(
  url: string,
  signal: AbortSignal,
): Promise<Article> {
  const server = serverUrl();
  if (server === undefined) throw new Error("There's no server to ask");

  let response: Response;
  try {
    response = await fetch(new URL(ARTICLE_PATH, server), {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ url }),
      credentials: "omit",
      referrerPolicy: "no-referrer",
      signal: AbortSignal.any([
        signal,
        AbortSignal.timeout(MAX_SECONDS * 1000),
      ]),
    });
  } catch (error) {
    signal.throwIfAborted();
    throw new LinkError(
      "The app can't reach its server. Check your connection and try again, or paste the text instead.",
      { cause: error },
    );
  }

  const body = await bodyOf(response);
  signal.throwIfAborted();
  if (response.ok) {
    const article = articleSchema.safeParse(body);
    if (article.success) return article.data;
  }
  const answer = serverErrorSchema.safeParse(body);
  throw new LinkError(
    answer.success ? problemText(answer.data.error) : OUR_FAULT,
  );
}
