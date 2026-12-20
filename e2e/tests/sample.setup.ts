import { expect, SAMPLE_STATE, test } from "./site.ts";

test("load a sample", async ({ page }) => {
  await page.goto("/settings");
  await page.getByRole("button", { name: "First developer job" }).click();
  await expect(page.getByText(/^Profile of Robin Hale/)).toBeVisible();
  await page.context().storageState({ path: SAMPLE_STATE });
});
