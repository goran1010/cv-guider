import { expectSoundPage } from "./checks.ts";
import { playProvider } from "./provider.ts";
import { expect, setUpAi, test } from "./site.ts";

const LINK = "https://blog.example/show-your-work";

test("an article by its link, from the address to its guidelines", async ({
  page,
}) => {
  const press = (name: string) =>
    page.getByRole("button", { name, exact: true }).click();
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

  await press("Add an article");
  await expectSoundPage(page);
  await page
    .getByLabel("Link", { exact: true })
    .fill(
      "theodinproject.com/lessons/node-path-getting-hired-what-companies-want",
    );
  await press("Go on");
  await expectSoundPage(page);
  await press("Show it");
  await expect(page.locator("summary:focus")).toContainText(
    "What Companies Want",
  );
  await expect(page.locator("summary:focus")).toBeInViewport();

  await press("Add an article");
  await page.getByLabel("Link", { exact: true }).fill(LINK);
  await press("Go on");
  await page.getByLabel("Title").fill("Show your work");
  await page.getByLabel("Text").fill("Link the code of every project.");
  await expectSoundPage(page);
  await press("See what the AI takes from it");
  await expect(
    page.getByText("Give each project a link to its code"),
  ).toBeVisible();
  await expectSoundPage(page);
});
