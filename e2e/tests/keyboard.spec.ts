import type { Locator, Page } from "@playwright/test";
import { playProvider } from "./provider.ts";
import { expect, test } from "./site.ts";

// The focused element, unless its focus is drawn as the site draws it. Past the last
// stop the browser's own controls have it, and the page has nothing.
async function hiddenFocus(page: Page): Promise<string | null> {
  return page.evaluate(() => {
    const element = document.activeElement;
    if (element === null || element === document.body) return null;
    const style = getComputedStyle(element);
    const isShown =
      element.matches(":focus-visible") &&
      style.outlineStyle !== "none" &&
      parseFloat(style.outlineWidth) > 0;
    return isShown ? null : element.outerHTML.slice(0, 200);
  });
}

// for reading the stops: SHOW_STOPS=1 npx playwright test -c e2e keyboard
async function showFocus(page: Page, mark: string): Promise<void> {
  if (process.env["SHOW_STOPS"] === undefined) return;
  const focused = await page.evaluate(() => {
    const element = document.activeElement;
    if (element === null) return "nothing";
    const label =
      element instanceof HTMLInputElement ||
      element instanceof HTMLTextAreaElement ||
      element instanceof HTMLSelectElement
        ? (element.labels?.[0]?.textContent ?? "")
        : (element.getAttribute("aria-label") ?? element.textContent);
    return `${element.tagName} ${label.trim().slice(0, 40)}`;
  });
  console.log(`${mark} ${focused}`);
}

// Tab, stop by stop, to the target; at every stop the focus has to show
async function tabTo(page: Page, target: Locator): Promise<void> {
  await showFocus(page, "from");
  for (let stop = 0; stop < 120; stop++) {
    await page.keyboard.press("Tab");
    expect(await hiddenFocus(page)).toBeNull();
    await showFocus(page, "  ");
    const isThere = await target.evaluate(
      (element) => element === document.activeElement,
    );
    if (isThere) return;
  }
  throw new Error("Tab never reached it");
}

// a radio group or a tab list: Tab reaches the chosen one, arrows move on
async function arrowTo(page: Page, chosen: Locator, target: Locator) {
  await tabTo(page, chosen);
  for (let step = 0; step < 5; step++) {
    const isThere = await target.evaluate(
      (element) => element === document.activeElement,
    );
    if (isThere) return;
    await page.keyboard.press("ArrowRight");
  }
  throw new Error("The arrows never reached it");
}

function projectId(message: string): string {
  return /proj_\w+/.exec(message)?.[0] ?? "no project was sent";
}

test("from the home page to a downloaded CV, by keyboard alone", async ({
  page,
}) => {
  const main = page.getByRole("main");
  await playProvider(page, {
    "Write the CV": (message) => ({
      requestsToApplicants: [],
      headline: "Junior web developer",
      summary: "Cyclist who learned to code to map the safe streets.",
      sections: [
        {
          kind: "projects",
          title: null,
          items: [
            {
              profileItemId: projectId(message),
              bullets: ["Built a map of safe streets for cyclists"],
              skillNames: [],
            },
          ],
        },
      ],
    }),
  });

  const heading = page.getByRole("heading", { level: 1 });
  await page.goto("/");
  await page.keyboard.press("Tab");
  await expect(
    page.getByRole("link", { name: "Skip to content" }),
  ).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(heading).toBeFocused();
  await tabTo(page, main.getByRole("link", { name: "Start with your info" }));
  await page.keyboard.press("Enter");
  await expect(heading).toHaveText("Your info");
  await expect(heading).toBeFocused();

  await tabTo(page, page.getByLabel("Full name"));
  await page.keyboard.type("Noor Haddad");
  await tabTo(page, main.getByRole("link", { name: "Next: Projects" }));
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/\/profile\/projects$/);
  await expect(heading).toBeFocused();

  await tabTo(page, page.getByRole("button", { name: "Add a project" }));
  await page.keyboard.press("Enter");
  await expect(page.getByLabel("Name", { exact: true })).toBeFocused();
  await page.keyboard.type("Bike Map");
  await tabTo(page, page.getByLabel(/^About the project/));
  await page.keyboard.type("A map of safe streets for cyclists");
  await tabTo(page, main.getByRole("link", { name: "Make your first CV" }));
  await page.keyboard.press("Enter");
  await expect(heading).toHaveText("New CV");
  await expect(heading).toBeFocused();

  await tabTo(page, page.getByLabel(/^Target role/));
  await page.keyboard.type("Junior web developer");
  await tabTo(page, page.getByRole("button", { name: "Write it with AI" }));
  await page.keyboard.press("Enter");
  await expect(heading).toHaveText("Junior web developer");
  await expect(heading).toBeFocused();

  await tabTo(page, main.getByRole("link", { name: "Set up AI" }).last());
  await page.keyboard.press("Enter");
  await expect(page.getByRole("region", { name: "AI key" })).toBeFocused();
  await arrowTo(
    page,
    page.getByRole("radio", { checked: true }),
    page.getByRole("radio", { name: "Gemini" }),
  );
  await expect(page.getByRole("radio", { name: "Gemini" })).toBeChecked();
  await tabTo(page, page.getByLabel("Gemini key"));
  await page.keyboard.type("not-a-real-key");
  await tabTo(page, page.getByRole("button", { name: "Save and test" }));
  await page.keyboard.press("Enter");
  await expect(page.getByText(/^It works/)).toBeVisible();
  await tabTo(
    page,
    main.getByRole("link", { name: "Go on with Junior web developer" }),
  );
  await page.keyboard.press("Enter");
  await expect(heading).toHaveText("Junior web developer");
  await expect(heading).toBeFocused();

  await tabTo(page, page.getByRole("button", { name: "Write a version" }));
  await page.keyboard.press("Enter");
  await expect(
    page.getByRole("heading", { name: "The AI's version is ready" }),
  ).toBeFocused();
  await tabTo(page, page.getByRole("button", { name: "Use this version" }));
  await page.keyboard.press("Enter");
  await expect(page.locator(":focus")).toContainText(
    "This is the AI's version now",
  );

  const { width = 0 } = page.viewportSize() ?? {};
  if (width < 1024) {
    await arrowTo(
      page,
      page.getByRole("tab", { selected: true }),
      page.getByRole("tab", { name: "Preview" }),
    );
    await page.keyboard.press("Enter");
  }
  const download = page.waitForEvent("download");
  await tabTo(
    page,
    page
      .getByRole("group", { name: "Download" })
      .getByRole("button", { name: "PDF" }),
  );
  await page.keyboard.press("Enter");
  expect((await download).suggestedFilename()).toBe(
    "Noor-Haddad-CV-English.pdf",
  );
});
