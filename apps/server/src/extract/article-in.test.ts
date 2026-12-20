import { articleSchema } from "@cv-guider/core";
import { describe, expect, it } from "vitest";
import { articleIn } from "./article-in.ts";

const PARAGRAPH =
  "Recruiters read a CV in seconds, so put the projects that show what you can do first, and say what each one does for the people who use it.";

interface PageParts {
  head?: string;
  body?: string;
}

const pageWith = ({ head = "", body = "" }: PageParts) =>
  `<!doctype html><html><head><title>Show your work</title>${head}</head><body>
    <nav><a href="/">Home</a><a href="/blog">Blog</a></nav>
    <article>${body}<h2>Projects first</h2><p>${PARAGRAPH}</p><p>${PARAGRAPH}</p>
    <ul><li>Link to the code</li><li>Link to the live site</li></ul></article>
    <footer>Subscribe to our newsletter</footer></body></html>`;

const read = (
  html: string | Uint8Array,
  contentType = "text/html; charset=utf-8",
) =>
  articleIn({
    url: "https://danas-blog.example/show-your-work",
    contentType,
    body: typeof html === "string" ? new TextEncoder().encode(html) : html,
  });

describe("articleIn", () => {
  it("gives the article without what's around it", () => {
    const article = read(
      pageWith({
        head: `<meta name="author" content="By Dana Reed">
          <meta property="article:published_time" content="2021-03-04T23:30:00-08:00">`,
      }),
    );
    expect(articleSchema.parse(article)).toEqual({
      url: "https://danas-blog.example/show-your-work",
      title: "Show your work",
      author: "Dana Reed",
      published: "2021-03-04",
      text: `## Projects first\n\n${PARAGRAPH}\n\n${PARAGRAPH}\n\n- Link to the code\n- Link to the live site`,
    });
  });

  it("gives only what the page has", () => {
    const article = read(pageWith({}));
    expect(Object.keys(article ?? {})).toEqual(["url", "title", "text"]);
  });

  it.each([
    ["<time datetime='2019-05-06'>last spring</time>", "2019-05-06"],
    ["<span itemprop='datePublished'>May 6, 2019</span>", "2019-05-06"],
    [
      "<meta itemprop='datePublished' content='2019-05-06T10:00Z'>",
      "2019-05-06",
    ],
    ["<time datetime='1970-01-01'>once</time>", undefined],
    ["<time datetime='2999-01-01'>one day</time>", undefined],
    ["<time datetime='PT5M'>5 minutes</time>", undefined],
  ])("finds the date in %s", (body, published) => {
    expect(read(pageWith({ body }))?.published).toBe(published);
  });

  it.each([
    ["Show it | Dana's Blog", "Show it"],
    ["Show it - Blog", "Show it"],
    ["Show it - Career Weekly", "Show it"],
    ["Show it - or don't", "Show it - or don't"],
  ])("takes the site's name off the title %j", (full, title) => {
    const html = pageWith({
      head: `<meta property="og:site_name" content="Career Weekly">`,
    }).replace("<title>Show your work<", `<title>${full}<`);
    expect(read(html)?.title).toBe(title);
  });

  it.each([
    ["by Dana Reed", "Dana Reed"],
    ["Posted by Dana Reed", "Dana Reed"],
    ["Dana Reed View All Posts by Dana Reed", "Dana Reed"],
    ["Byron Reed", "Byron Reed"],
  ])("takes the author's name from %j", (content, author) => {
    const head = `<meta name="author" content="${content}">`;
    expect(read(pageWith({ head }))?.author).toBe(author);
  });

  it.each([
    "https://social.example/dana",
    "About the author.",
    "x".repeat(101),
    " ",
  ])("takes no author from %j", (content) => {
    const head = `<meta name="author" content="${content}">`;
    expect(read(pageWith({ head }))?.author).toBeUndefined();
  });

  it.each([
    ["the type it came with", "text/html; charset=windows-1250", ""],
    ["the page itself", "text/html", "<meta charset='windows-1250'>"],
  ])("reads the characters by %s", (_name, contentType, head) => {
    const html = pageWith({ head, body: "<p>Milica Petrović</p>" });
    // ć in Windows' central European character set
    const bytes = Buffer.from(html.replace("ć", "\u00E6"), "latin1");
    expect(read(bytes, contentType)?.text).toContain("Milica Petrović");
  });

  it("reads a page that calls itself XHTML and isn't", () => {
    expect(
      read(pageWith({ body: "<br><p>Unclosed" }), "application/xhtml+xml"),
    ).toBeDefined();
  });

  it.each([
    ["nothing", ""],
    ["a notice", "<body><p>Please enable JavaScript to run this app.</p>"],
    ["a list of links", "<body><ul><li><a href='/a'>One</a></ul>"],
  ])("finds no article in %s", (_name, html) => {
    expect(read(html)).toBeUndefined();
  });

  it("runs nothing that's in the page", () => {
    const article = read(
      pageWith({
        body: `<script>document.querySelector("article").textContent = "hacked";</script>
          <img src="x" onerror="document.title = 'hacked'">`,
      }),
    );
    expect(JSON.stringify(article)).not.toContain("hacked");
  });
});
