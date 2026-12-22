import { fileURLToPath } from "node:url";
import { test as base, expect, type Page } from "@playwright/test";

const IGNORED_MESSAGES = [
  // Chrome's own PDF viewer, not the site
  /chrome-extension:/,
];

interface SiteFixtures {
  // what went wrong on the pages of a test, which fails when there's anything in it
  problems: string[];
}

// A test on the built site. Nothing it does reaches another server, and an error in the
// console, a CSP violation among them, fails it.
export const test = base.extend<SiteFixtures>({
  problems: [
    async ({ page, baseURL }, use) => {
      const problems: string[] = [];
      page.on("console", (message) => {
        const text = `${message.text()} (${message.location().url})`;
        if (
          message.type() === "error" &&
          !IGNORED_MESSAGES.some((pattern) => pattern.test(text))
        ) {
          problems.push(text);
        }
      });
      page.on("pageerror", (error) => {
        problems.push(error.message);
      });
      await page.route(
        (url) => url.protocol === "https:" && url.origin !== baseURL,
        async (route) => {
          problems.push(`A request to ${route.request().url()}`);
          await route.abort();
        },
      );
      await use(problems);
      expect(problems).toEqual([]);
    },
    { auto: true },
  ],
});

export { expect };

const PROFILE_SECTIONS = [
  "basics",
  "projects",
  "work",
  "education",
  "skills",
  "languages",
  "certificates",
  "awards",
  "volunteer",
  "notes",
];

// every address of the site, one for each kind of page
export const PAGES = [
  "/",
  ...PROFILE_SECTIONS.map((section) => `/profile/${section}`),
  "/profile/import",
  "/cvs",
  "/cvs/new",
  "/cvs/examples/graduate",
  "/guidance",
  "/settings",
  "/privacy",
  "/no-such-page",
];

// what a browser holds once the sample is loaded, for test.use({ storageState })
export const SAMPLE_STATE = fileURLToPath(
  new URL("../test-results/sample.json", import.meta.url),
);

// On a CV's page. A phone has the preview in a tab, a wide screen beside the others.
export async function openPreview(page: Page): Promise<void> {
  const { width = 0 } = page.viewportSize() ?? {};
  if (width < 1024) await page.getByRole("tab", { name: "Preview" }).click();
}

// The provider isn't called: the requests are aborted or answered by the test.
export async function setUpAi(page: Page): Promise<void> {
  await page.evaluate(() => {
    sessionStorage.setItem(
      "cv-guider:ai-settings",
      JSON.stringify({
        provider: "gemini",
        apiKey: "not-a-real-key",
        model: "gemini-3.1-flash-lite",
        remember: false,
      }),
    );
  });
  await page.reload();
}
