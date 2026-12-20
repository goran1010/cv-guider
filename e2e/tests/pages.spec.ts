import type { Page } from "@playwright/test";
import { expectSoundPage } from "./checks.ts";
import { expect, SAMPLE_STATE, setUpAi, test } from "./site.ts";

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

const PAGES = [
  "/",
  ...PROFILE_SECTIONS.map((section) => `/profile/${section}`),
  "/cvs",
  "/cvs/new",
  "/guidance",
  "/ai",
  "/data",
  "/no-such-page",
];

async function openEverything(page: Page): Promise<void> {
  await page.evaluate(() => {
    for (const details of document.querySelectorAll("details")) {
      details.open = true;
    }
  });
}

async function openSampleCv(page: Page): Promise<void> {
  await page.goto("/cvs");
  await page.getByRole("link", { name: "Junior web developer roles" }).click();
  await expect(
    page.getByRole("heading", { name: "Junior web developer roles" }),
  ).toBeVisible();
}

test.describe("a new visitor", () => {
  for (const path of PAGES) {
    test(path, async ({ page }) => {
      await page.goto(path);
      await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
      await expectSoundPage(page);
    });
  }
});

test.describe("with a sample", () => {
  test.use({ storageState: SAMPLE_STATE });

  for (const path of PAGES) {
    test(path, async ({ page }) => {
      await page.goto(path);
      await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
      await openEverything(page);
      await expectSoundPage(page);
    });
  }

  test("a CV without a key", async ({ page }) => {
    await openSampleCv(page);
    await openEverything(page);
    await expectSoundPage(page);
  });

  test("a CV with a key", async ({ page }) => {
    await openSampleCv(page);
    await setUpAi(page);
    await openEverything(page);
    await expectSoundPage(page);
  });

  test("a question before something is deleted", async ({ page }) => {
    await page.goto("/cvs");
    await page.getByRole("button", { name: "Delete" }).click();
    await expect(page.getByRole("dialog")).toBeVisible();
    await expect(page.getByRole("button", { name: "Cancel" })).toBeFocused();
    await expectSoundPage(page);
  });
});
