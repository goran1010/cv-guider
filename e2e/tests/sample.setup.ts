import { expect, SAMPLE_STATE, test } from "./site.ts";

test("load an example", async ({ page }) => {
  await page.goto("/cvs");
  await page
    .getByRole("button", { name: "Try it out: First developer job" })
    .click();
  await page.getByRole("button", { name: "Fill it in" }).click();
  await expect(
    page.getByRole("heading", { name: "Junior web developer roles" }),
  ).toBeVisible();
  await page.context().storageState({ path: SAMPLE_STATE });
});
