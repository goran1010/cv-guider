import { expect, SAMPLE_STATE, test } from "./site.ts";

test.use({ storageState: SAMPLE_STATE });

const scrolled = () => window.scrollY;

test("a page opened by its address starts at the top, and going back returns to the place", async ({
  page,
}) => {
  await page.goto("/guidance");
  await page
    .getByRole("link", { name: "Source code" })
    .scrollIntoViewIfNeeded();
  const before = await page.evaluate(scrolled);
  expect(before).toBeGreaterThan(0);

  await page.goto("/settings");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  expect(await page.evaluate(scrolled)).toBe(0);

  await page.goBack();
  await expect.poll(() => page.evaluate(scrolled)).toBe(before);
});
