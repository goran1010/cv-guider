import type { Page } from "@playwright/test";
import { expect, SAMPLE_STATE, test } from "./site.ts";

test.use({ storageState: SAMPLE_STATE });

const OLD = "22 coworkers use it every week";
const NEW = "40 coworkers use it every day";

async function newCv(page: Page, name: string): Promise<string> {
  await page.goto("/cvs/new");
  await page.getByLabel(/^Target role/).fill(name);
  await page.getByRole("button", { name: "Write it myself" }).click();
  await expect(page.getByRole("heading", { name, level: 1 })).toBeVisible();
  return page.url();
}

async function changeProfile(page: Page): Promise<void> {
  await page.goto("/profile/projects");
  await page
    .getByRole("main")
    .locator("summary", { hasText: "Shift Swap" })
    .click();
  await page.getByRole("textbox", { name: "Highlight 1" }).fill(NEW);
  await page.goto("/profile/languages");
  await page.getByRole("button", { name: "Add a language" }).click();
  await page.getByRole("textbox", { name: "Language" }).fill("Spanish");
}

const showAsText = (page: Page) =>
  page.locator("label", { hasText: "Plain text" }).click();

test("a CV nobody changed follows the profile", async ({ page }) => {
  const cv = await newCv(page, "Untouched");
  await changeProfile(page);

  await page.goto(cv);
  await showAsText(page);

  const preview = page.locator("pre");
  await expect(preview).toContainText(NEW);
  await expect(preview).not.toContainText(OLD);
  await expect(preview).toContainText("Spanish");
});
