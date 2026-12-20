import type { Article } from "@cv-guider/core";
import { extractArticle } from "./extract/extract-article.ts";
import { fetchPage } from "./fetch-page/fetch-page.ts";

export async function readArticle(url: string): Promise<Article> {
  return extractArticle(await fetchPage(url));
}
