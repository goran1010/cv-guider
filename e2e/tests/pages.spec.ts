import type { Page } from "@playwright/test";
import { expectSoundPage } from "./checks.ts";
import { expect, PAGES, SAMPLE_STATE, setUpAi, test } from "./site.ts";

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

  for (const tab of ["Edit", "AI assistant"]) {
    test(`a CV's tab ${tab} without a key`, async ({ page }) => {
      await openSampleCv(page);
      await page.getByRole("tab", { name: tab }).click();
      await openEverything(page);
      await expectSoundPage(page);
    });

    test(`a CV's tab ${tab} with a key`, async ({ page }) => {
      await openSampleCv(page);
      await setUpAi(page);
      await page.getByRole("tab", { name: tab }).click();
      await openEverything(page);
      await expectSoundPage(page);
    });
  }

  test("a CV on a phone, where the preview is a tab", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 800 });
    await openSampleCv(page);
    await page.getByRole("tab", { name: "Preview" }).click();
    await expect(page.getByRole("heading", { name: "Preview" })).toBeVisible();
    await expect(page.getByRole("heading", { name: "Edit" })).toBeHidden();
    await expectSoundPage(page);
  });

  test("the CVs as large pictures, the person's own and the examples", async ({
    page,
  }) => {
    await page.goto("/cvs");
    const cards = page.getByRole("main").getByRole("listitem");
    await expect(cards).toHaveCount(5);
    for (const card of await cards.all()) {
      await card.scrollIntoViewIfNeeded();
      // getByRole leaves out what's hidden from screen readers, so the picture is found
      // only in a link they get as well
      const picture = card.getByRole("link").locator("img");
      await expect(picture).toBeVisible();
      const box = await picture.boundingBox();
      expect(box?.width).toBeGreaterThan(250);
    }
    await expectSoundPage(page);
  });

  test("the counts and check marks of the info menu in one column", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto("/profile");
    const links = page
      .getByRole("navigation", { name: "Parts of your info" })
      .getByRole("link");
    await expect(links.getByText("filled in")).not.toHaveCount(0);
    const middles = await links.evaluateAll((items) =>
      items.flatMap((item) =>
        [...(item.lastElementChild?.children ?? [])].map((mark) => {
          const { left, width } = mark.getBoundingClientRect();
          return left + width / 2;
        }),
      ),
    );
    expect(middles.length).toBeGreaterThan(5);
    expect(Math.max(...middles) - Math.min(...middles)).toBeLessThan(1);
  });

  test("a question before a CV is deleted", async ({ page }) => {
    await page.goto("/cvs");
    await page
      .getByRole("button", { name: "Delete Junior web developer roles" })
      .click();
    await expect(page.getByRole("dialog")).toBeVisible();
    await expect(page.getByRole("button", { name: "Cancel" })).toBeFocused();
    await expectSoundPage(page);
  });

  test("a question before every CV is deleted", async ({ page }) => {
    await page.goto("/cvs");
    await page.getByRole("button", { name: "Delete all CVs" }).click();
    await expect(
      page.getByRole("checkbox", { name: "Download a backup first" }),
    ).toBeFocused();
    await expectSoundPage(page);

    const download = page.waitForEvent("download");
    await page.getByRole("button", { name: "Yes, delete all" }).click();
    expect((await download).suggestedFilename()).toMatch(/^cv-guider-backup-/);
    await expect(page.getByText("Deleted all CVs.")).toBeFocused();
    await expect(page.getByText("No CVs yet.")).toBeVisible();
    await expectSoundPage(page);
  });

  test("the AI at work, and stopped", async ({ page }) => {
    await openSampleCv(page);
    await setUpAi(page);
    await page.route("https://generativelanguage.googleapis.com/**", () => {
      // no answer: the request waits until it's cancelled
    });
    await page.getByRole("tab", { name: "AI assistant" }).click();
    await page.getByRole("button", { name: "Write a version" }).click();
    await expect(page.getByRole("button", { name: "Cancel" })).toBeVisible();
    await expectSoundPage(page);

    await page.getByRole("button", { name: "Cancel" }).click();
    await expect(
      page.getByRole("button", { name: "Write a version" }),
    ).toBeVisible();
    await expectSoundPage(page);
  });

  test("the AI's reply refused", async ({ page }) => {
    await openSampleCv(page);
    await setUpAi(page);
    await page.route(
      "https://generativelanguage.googleapis.com/**",
      async (route) => {
        await route.fulfill({
          headers: { "access-control-allow-origin": "*" },
          json: { choices: [{ message: { content: "not JSON" } }] },
        });
      },
    );
    await page.getByRole("tab", { name: "AI assistant" }).click();
    await page.getByRole("button", { name: "Write a version" }).click();
    await expect(page.getByRole("button", { name: "Try again" })).toBeVisible();
    await expectSoundPage(page);
  });

  test("everything reset, with the message in view", async ({ page }) => {
    await page.goto("/settings");
    await setUpAi(page);
    await page.getByRole("button", { name: "Reset everything" }).click();
    await page.getByLabel("Download a backup first").uncheck();
    await page.getByRole("button", { name: "Yes, reset everything" }).click();
    await expect(
      page.getByText("Everything is as on your first visit."),
    ).toBeInViewport();
    await expect(page.getByText(/^No name yet, 0 CVs/)).toBeVisible();
    await expectSoundPage(page);
  });
});
