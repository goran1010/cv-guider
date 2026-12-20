import type { Article } from "@cv-guider/core";
import { Readability } from "@mozilla/readability";
import { JSDOM, VirtualConsole } from "jsdom";
import type { Page } from "../fetch-page/fetch-page.ts";
import { textOf } from "./text-of.ts";

// less is a notice, such as one to turn JavaScript on
const MIN_TEXT_LENGTH = 200;

const DATE_IN_PAGE =
  "[itemprop='datePublished'], time[pubdate], article time[datetime]";

// The day as the page gives it, whatever the time zone. A date in words is read too.
function dayIn(text: string | null | undefined): string | undefined {
  if (!text) return undefined;
  const written = /^\s*(\d{4}-\d{2}-\d{2})(?!\d)/.exec(text)?.[1];
  const date = new Date(written ?? `${text} UTC`);
  if (Number.isNaN(date.getTime())) return undefined;
  const year = date.getUTCFullYear();
  // a page without a date may give the start of the computer's time instead
  if (year < 1990 || date.getTime() > Date.now() + 24 * 60 * 60 * 1000) {
    return undefined;
  }
  return date.toISOString().slice(0, 10);
}

function dateInPage(document: Document): string | undefined {
  const element = document.querySelector(DATE_IN_PAGE);
  return dayIn(
    element?.getAttribute("datetime") ??
      element?.getAttribute("content") ??
      element?.textContent,
  );
}

const onOneLine = (text: string | null | undefined) =>
  (text ?? "").replace(/\s+/g, " ").trim();

const letters = (text: string) =>
  text.toLowerCase().replace(/[^\p{L}\p{N}]/gu, "");

// "Show your work | Career Weekly" on career-weekly.example is "Show your work"
function titleWithoutSite(
  title: string,
  siteName: string | null | undefined,
  url: string,
): string {
  const [, rest, last] =
    /^(.+) [|\-\u2013\u2014\u00B7\u00BB] (.+)$/.exec(title) ?? [];
  if (rest === undefined || last === undefined) return title;
  const site = letters(last);
  const isSite =
    site !== "" &&
    (site === letters(siteName ?? "") ||
      letters(new URL(url).hostname).includes(site));
  return isSite ? rest : title;
}

function authorIn(byline: string | null | undefined): string | undefined {
  const name = onOneLine(byline)
    .replace(/^(?:(?:posted|written) )?by:? /i, "")
    .replace(/ view all posts\b.*$/i, "");
  // some pages give the address of a profile, or the heading of a box about the author
  const isName =
    name !== "" && name.length <= 100 && !/^(?:https?:|about\b)/i.test(name);
  return isName ? name : undefined;
}

// Nothing in the page runs or loads: jsdom does neither unless it's asked to.
export function articleIn({
  url,
  contentType,
  body,
}: Page): Article | undefined {
  const { document } = new JSDOM(body, {
    url,
    // a page that calls itself XHTML is seldom well-formed, and then can't be read as that
    contentType: contentType.replace(/^[^;]*/, "text/html"),
    virtualConsole: new VirtualConsole(),
  }).window;
  // before Readability, which takes the page apart
  const shownDate = dateInPage(document);
  const found = new Readability(document, {
    serializer: (node) => node as Element,
  }).parse();
  const text = found?.content ? textOf(found.content) : "";
  if (text.length < MIN_TEXT_LENGTH) return undefined;

  const title = titleWithoutSite(onOneLine(found?.title), found?.siteName, url);
  const author = authorIn(found?.byline);
  const published = dayIn(found?.publishedTime) ?? shownDate;
  return {
    url,
    ...(title === "" ? {} : { title }),
    ...(author === undefined ? {} : { author }),
    ...(published === undefined ? {} : { published }),
    text,
  };
}
