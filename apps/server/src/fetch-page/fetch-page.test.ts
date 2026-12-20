import type { RequestListener } from "node:http";
import { createGzip, gzipSync } from "node:zlib";
import { buildConnector } from "undici";
import { describe, expect, it, vi } from "vitest";
import { start } from "../testing/start.ts";
import { fetchPage, type FetchPageOptions } from "./fetch-page.ts";
import type { Resolve } from "./public-address.ts";

const PUBLIC = "93.184.215.14";

// A site on this computer that the fetcher believes to be at a public address: `dialed`
// has the addresses it tried to connect to.
async function site(
  listener: RequestListener,
  addresses: Record<string, string[]> = {},
) {
  const { port } = new URL(await start(listener));
  const dialed: string[] = [];
  const connectLocally = buildConnector({});
  const resolve = vi.fn<Resolve>((hostname) =>
    Promise.resolve(addresses[hostname] ?? [PUBLIC]),
  );
  const options = {
    resolve,
    connect: (target, callback) => {
      dialed.push(target.hostname);
      connectLocally({ ...target, hostname: "127.0.0.1", port }, callback);
    },
  } satisfies FetchPageOptions;
  return { options, resolve, dialed };
}

const html: RequestListener = (_request, response) => {
  response.setHeader("content-type", "text/html; charset=utf-8");
  response.end("<p>Hello</p>");
};

const redirects =
  (targets: Record<string, string>): RequestListener =>
  (request, response) => {
    const target = targets[`${request.headers.host ?? ""}${request.url ?? ""}`];
    if (target === undefined) {
      html(request, response);
      return;
    }
    response.writeHead(302, { location: target, "set-cookie": "seen=1" });
    response.end();
  };

const refused = (code: string) => ({ name: "Refusal", code });

describe("fetchPage", () => {
  it("gives the page, its type and its address without the part after #", async () => {
    const { options, dialed } = await site(html);
    const page = await fetchPage("http://site.example/a?b=1#part", options);
    expect(page.url).toBe("http://site.example/a?b=1");
    expect(page.contentType).toBe("text/html; charset=utf-8");
    expect(new TextDecoder().decode(page.body)).toBe("<p>Hello</p>");
    expect(dialed).toEqual([PUBLIC]);
  });

  it("says who's reading, and where that's explained", async () => {
    let name: string | undefined;
    const { options } = await site((request, response) => {
      name = request.headers["user-agent"];
      html(request, response);
    });

    await fetchPage("http://site.example/", options);

    expect(name).toContain("CVGuider/1.0; +https://github.com/");
  });

  it.each([
    "site.example",
    "//site.example",
    "",
    "ftp://site.example/",
    "file:///etc/passwd",
    "data:text/html,hello",
    "http://site.example:8080/",
    "https://site.example:80/",
    "http://somebody:secret@site.example/",
  ])("refuses an address that isn't a plain web address: %j", async (url) => {
    const { options, resolve } = await site(html);
    await expect(fetchPage(url, options)).rejects.toMatchObject(
      refused("bad-address"),
    );
    expect(resolve).not.toHaveBeenCalled();
  });

  it.each([
    "http://127.0.0.1/",
    "http://127.1/",
    "http://2130706433/",
    "http://0x7f000001/",
    "http://0177.0.0.1/",
    "http://127.0.0.1./",
    "http://①②⑦.0.0.1/",
    "http://0/",
    "http://[::1]/",
    "http://[::ffff:127.0.0.1]/",
    "http://[::ffff:a9fe:a9fe]/",
    "http://169.254.169.254/latest/meta-data/",
    "http://localhost/",
    "https://localhost/",
  ])("refuses a private address, however it's written: %s", async (url) => {
    const { options, dialed } = await site(html);
    await expect(
      fetchPage(url, { connect: options.connect }),
    ).rejects.toMatchObject(refused("bad-address"));
    expect(dialed).toEqual([]);
  });

  it("refuses a public name that points at a private address", async () => {
    const { options, dialed } = await site(html, {
      "inside.example": ["172.18.0.4"],
    });
    await expect(
      fetchPage("http://inside.example/", options),
    ).rejects.toMatchObject(refused("bad-address"));
    expect(dialed).toEqual([]);
  });

  it("connects to the address it checked, even if the name changes its answer", async () => {
    const { options, resolve, dialed } = await site(html);
    resolve.mockResolvedValueOnce([PUBLIC]).mockResolvedValue(["127.0.0.1"]);
    await fetchPage("http://changing.example/", options);
    expect(resolve).toHaveBeenCalledOnce();
    expect(dialed).toEqual([PUBLIC]);
  });

  describe("redirects", () => {
    it("follows them, without keeping cookies", async () => {
      const cookies: (string | undefined)[] = [];
      const { options } = await site((request, response) => {
        cookies.push(request.headers.cookie);
        redirects({
          "site.example/old": "http://www.site.example/new",
          "www.site.example/new": "/newer#top",
        })(request, response);
      });
      const page = await fetchPage("http://site.example/old", options);
      expect(page.url).toBe("http://www.site.example/newer");
      expect(cookies).toEqual([undefined, undefined, undefined]);
    });

    it.each([
      "http://127.0.0.1/",
      "http://inside.example/",
      "http://site.example:3000/",
      "file:///etc/passwd",
    ])("checks where each one leads: %s", async (target) => {
      const { options, dialed } = await site(
        redirects({ "site.example/": target }),
        { "127.0.0.1": ["127.0.0.1"], "inside.example": ["10.0.0.5"] },
      );
      await expect(
        fetchPage("http://site.example/", options),
      ).rejects.toMatchObject(refused("bad-address"));
      expect(dialed).toEqual([PUBLIC]);
    });

    it("stops after five", async () => {
      let asked = 0;
      const { options } = await site((_request, response) => {
        asked += 1;
        response.writeHead(302, { location: `/${asked.toString()}` });
        response.end();
      });
      await expect(
        fetchPage("http://site.example/", options),
      ).rejects.toMatchObject(refused("site-unreachable"));
      expect(asked).toBe(6);
    });
  });

  describe("limits", () => {
    it("stops reading a page that doesn't end", async () => {
      const { options } = await site((_request, response) => {
        response.setHeader("content-type", "text/html");
        const write = () => {
          while (response.write("x".repeat(10_000)));
        };
        response.on("drain", write);
        write();
      });
      await expect(
        fetchPage("http://site.example/", { ...options, maxBytes: 100_000 }),
      ).rejects.toMatchObject(refused("page-too-large"));
    });

    it("counts a packed page by its unpacked size", async () => {
      const { options } = await site((_request, response) => {
        response.writeHead(200, {
          "content-type": "text/html",
          "content-encoding": "gzip",
        });
        const gzip = createGzip();
        gzip.pipe(response);
        gzip.end("x".repeat(5_000_000));
      });
      await expect(
        fetchPage("http://site.example/", options),
      ).rejects.toMatchObject(refused("page-too-large"));
    });

    it("unpacks a page", async () => {
      const { options } = await site((_request, response) => {
        response.writeHead(200, {
          "content-type": "text/html",
          "content-encoding": "gzip",
        });
        response.end(gzipSync("<p>Hello</p>"));
      });
      const page = await fetchPage("http://site.example/", options);
      expect(new TextDecoder().decode(page.body)).toBe("<p>Hello</p>");
    });

    it.each<[string, RequestListener]>([
      ["never answers", () => undefined],
      [
        "never finishes",
        (_request, response) => {
          response.setHeader("content-type", "text/html");
          response.write("<p>");
        },
      ],
    ])("gives up on a page that %s", async (_name, listener) => {
      const { options } = await site(listener);
      await expect(
        fetchPage("http://site.example/", { ...options, timeoutMs: 100 }),
      ).rejects.toMatchObject(refused("site-unreachable"));
    });

    it("gives up on a name that isn't looked up in time", async () => {
      const { options } = await site(html);
      await expect(
        fetchPage("http://site.example/", {
          ...options,
          resolve: () => new Promise(() => undefined),
          timeoutMs: 100,
        }),
      ).rejects.toMatchObject(refused("site-unreachable"));
    });
  });

  it.each([
    [404, "page-not-found"],
    [410, "page-not-found"],
    [401, "site-refused"],
    [403, "site-refused"],
    [429, "site-refused"],
    [304, "site-unreachable"],
    [500, "site-unreachable"],
    [503, "site-unreachable"],
  ])("answers the site's %i with %s", async (status, code) => {
    const { options } = await site((_request, response) => {
      response.writeHead(status, { "content-type": "text/html" });
      response.end();
    });
    await expect(
      fetchPage("http://site.example/", options),
    ).rejects.toMatchObject(refused(code));
  });

  it.each(["application/pdf", "text/plain", "text/html-ish", undefined])(
    "refuses what isn't a web page: %s",
    async (type) => {
      const { options } = await site((_request, response) => {
        if (type !== undefined) response.setHeader("content-type", type);
        response.end("hello");
      });
      await expect(
        fetchPage("http://site.example/", options),
      ).rejects.toMatchObject(refused("not-a-web-page"));
    },
  );

  it("says so when nobody answers at the address", async () => {
    const { options } = await site((request) => {
      request.socket.destroy();
    });
    await expect(
      fetchPage("http://site.example/", options),
    ).rejects.toMatchObject(refused("site-unreachable"));
  });
});
