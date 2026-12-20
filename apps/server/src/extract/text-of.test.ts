import { JSDOM } from "jsdom";
import { describe, expect, it } from "vitest";
import { textOf } from "./text-of.ts";

const read = (html: string) => textOf(new JSDOM(html).window.document.body);

describe("textOf", () => {
  it("puts a blank line between headings and paragraphs", () => {
    expect(
      read(`<h2>Keep it
        short</h2><p>One <b>page</b> is
        enough.</p><p>Really.</p>`),
    ).toBe("## Keep it short\n\nOne page is enough.\n\nReally.");
  });

  it("marks the items of lists, also in one another", () => {
    expect(
      read(`<p>Show:</p><ul><li>projects<ul><li>yours</li><li>a team's</li></ul></li>
        <li> </li><li><p>tests</p><p>and docs</p></li></ul><ol><li>First</li><li>Second</li></ol>`),
    ).toBe(
      "Show:\n\n- projects\n  - yours\n  - a team's\n- tests\n  and docs\n1. First\n2. Second",
    );
  });

  it("keeps the line breaks of the page, not those of its source", () => {
    expect(read("<p>Dear\nreader,<br>hello<br/>\n  there</p>")).toBe(
      "Dear reader,\nhello\nthere",
    );
  });

  it("makes paragraphs of text next to blocks and of links around blocks", () => {
    expect(
      read(
        "<div>Loose <i>text</i><p>A paragraph</p>more<a href='#'><h3>Title</h3>Body</a></div>",
      ),
    ).toBe("Loose text\n\nA paragraph\n\nmore\n\n### Title\n\nBody");
  });

  it("writes a table row by row, and a page laid out with one as paragraphs", () => {
    expect(
      read(
        "<table><tr><th>Do</th><th>Don't</th></tr><tr><td>Show<br>work</td><td>List</td></tr></table>",
      ),
    ).toBe("Do | Don't\nShow work | List");
    expect(
      read(
        "<table><tr><td>Menu</td><td><p>First.</p><table><tr><td>a</td><td>b</td></tr></table></td></tr></table>",
      ),
    ).toBe("Menu\n\nFirst.\n\na | b");
  });

  it("leaves out what isn't text, and characters nobody sees", () => {
    expect(
      read(
        "<p>port\u00ADfolio\u200B<script>alert(1)</script><style>p{}</style></p><svg><text>icon</text></svg><button>Share</button>",
      ),
    ).toBe("portfolio");
  });

  it("keeps the lines of code", () => {
    expect(read("<pre>const a = 1;\n  run(a);\n</pre>")).toBe(
      "const a = 1;\n  run(a);",
    );
  });
});
