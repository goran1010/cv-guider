import AxeBuilder from "@axe-core/playwright";
import { expect, type Page } from "@playwright/test";

async function expectNoAxeProblems(page: Page): Promise<void> {
  // a button caught halfway through its change of color has neither color's contrast
  await page.evaluate(() =>
    Promise.allSettled(
      document.getAnimations().map(({ finished }) => finished),
    ),
  );
  // At the top, the CV's sticky tabs are in their own place. Scrolled, they cover
  // whatever is under them just then, which axe counts as a target too small.
  const scrolledTo = await page.evaluate(() => {
    const { scrollY } = window;
    window.scrollTo({ top: 0, behavior: "instant" });
    return scrollY;
  });
  const { violations } = await new AxeBuilder({ page })
    .withTags([
      "wcag2a",
      "wcag2aa",
      "wcag21a",
      "wcag21aa",
      "wcag22aa",
      "best-practice",
    ])
    // the PDF in Chrome's own viewer
    .exclude("iframe")
    .analyze();
  await page.evaluate((top) => {
    window.scrollTo({ top, behavior: "instant" });
  }, scrolledTo);
  expect(
    violations.map(({ id, nodes }) => ({
      id,
      nodes: nodes.map(({ html, failureSummary }) => [html, failureSummary]),
    })),
  ).toEqual([]);
}

async function expectNoSidewaysScroll(page: Page): Promise<void> {
  const beyondTheEdge = await page.evaluate(() => {
    const { scrollWidth, clientWidth } = document.documentElement;
    return scrollWidth - clientWidth;
  });
  expect(beyondTheEdge).toBeLessThanOrEqual(0);
}

async function expectPointerOnControls(page: Page): Promise<void> {
  const without = await page.evaluate(() =>
    [
      ...document.querySelectorAll(
        "a[href], button:enabled, select:enabled, summary, label:has(input[type=checkbox], input[type=radio], input[type=file])",
      ),
    ]
      .filter(
        (control) =>
          control.checkVisibility() &&
          getComputedStyle(control).cursor !== "pointer",
      )
      .map(({ outerHTML }) => outerHTML.slice(0, 200)),
  );
  expect(without).toEqual([]);
}

// what holds for every page in every state
export async function expectSoundPage(page: Page): Promise<void> {
  await expectNoSidewaysScroll(page);
  await expectPointerOnControls(page);
  await expectNoAxeProblems(page);
}
