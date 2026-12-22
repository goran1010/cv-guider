import { expect, PAGES, SAMPLE_STATE, test } from "./site.ts";

// what's left of a 1280 by 1024 screen zoomed to 400%, and of 1280 by 800 at 200%
const ZOOMED = [
  { zoom: "400%", viewport: { width: 320, height: 256 } },
  { zoom: "200%", viewport: { width: 640, height: 400 } },
];

test.use({ storageState: SAMPLE_STATE });

for (const { zoom, viewport } of ZOOMED) {
  test.describe(`zoomed to ${zoom}`, () => {
    test.use({ viewport });

    for (const path of PAGES) {
      test(path, async ({ page }) => {
        test.skip(test.info().project.name === "phone", "the size is set here");
        await page.goto(path);
        await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
        const beyondTheEdge = await page.evaluate(() => {
          const { scrollWidth, clientWidth } = document.documentElement;
          return scrollWidth - clientWidth;
        });
        expect(beyondTheEdge).toBeLessThanOrEqual(0);
      });
    }
  });
}

test("nothing moves when motion is turned off", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/profile/projects");
  const project = page.getByRole("listitem").filter({ hasText: "Shift Swap" });
  await project.locator("summary").focus();
  await page.keyboard.press("Enter");

  await expect(project.getByLabel("Name", { exact: true })).toBeVisible();
  const running = await page.evaluate(() => document.getAnimations().length);
  expect(running).toBe(0);
});
