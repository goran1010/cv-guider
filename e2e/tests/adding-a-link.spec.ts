import type { Page } from "@playwright/test";
import { expectSoundPage } from "./checks.ts";
import { playProvider } from "./provider.ts";
import { expect, setUpAi, test } from "./site.ts";

const LINK = "https://blog.example/show-your-work";

// plays the app's own server, and keeps what it was sent
async function playServer(page: Page, article: object): Promise<unknown[]> {
  const sent: unknown[] = [];
  await page.route(
    "https://api.cv-guider.goranjovic.dev/api/extract-url",
    async (route) => {
      sent.push(route.request().postDataJSON());
      await route.fulfill({
        headers: { "access-control-allow-origin": "*" },
        json: article,
      });
    },
  );
  return sent;
}

test("an article by its link, from the address to its guidelines", async ({
  page,
}) => {
  const press = (name: string) =>
    page.getByRole("button", { name, exact: true }).click();
  const sent = await playServer(page, {
    url: LINK,
    title: "Show your work",
    author: "Robin Vale",
    published: "2026-05-17",
    text: "Link the code of every project.",
  });
  await playProvider(page, {
    "Take the CV advice": () => ({
      aboutTheCv: [],
      guidelines: [
        {
          quote: "Link the code of every project",
          text: "Give each project a link to its code",
          category: "content",
          caveat: null,
          mayBeOutOfDate: false,
        },
      ],
      ignored: [],
      summary: "Show the work behind every project.",
    }),
  });
  await page.goto("/guidance");
  await setUpAi(page);

  await press("Add a link");
  await expectSoundPage(page);
  await page
    .getByLabel("Link", { exact: true })
    .fill(
      "theodinproject.com/lessons/node-path-getting-hired-what-companies-want",
    );
  await press("Read the article");
  await expectSoundPage(page);
  await press("Show it");
  await expect(page.locator("summary:focus")).toContainText(
    "What Companies Want",
  );
  await expect(page.locator("summary:focus")).toBeInViewport();
  expect(sent).toEqual([]);

  await press("Add a link");
  await page.getByLabel("Link", { exact: true }).fill(LINK);
  await press("Read the article");
  await expect(page.getByLabel("Title")).toHaveValue("Show your work");
  await expectSoundPage(page);
  await press("See what the AI takes from it");
  await expect(
    page.getByText("Give each project a link to its code"),
  ).toBeVisible();
  await expectSoundPage(page);

  expect(sent).toEqual([{ url: LINK }]);
});
