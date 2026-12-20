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

export async function loadSample(page: Page): Promise<void> {
  await page.goto("/data");
  await page.getByRole("button", { name: "First developer job" }).click();
  await expect(page.getByText(/^Profile of Robin Hale/)).toBeVisible();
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
