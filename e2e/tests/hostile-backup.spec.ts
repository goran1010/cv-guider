import { fixtureWorkspace } from "../../src/core/testing/fixtures.ts";
import { expectSoundPage } from "./checks.ts";
import { expect, openPreview, test } from "./site.ts";

// what a page would run if it put the text in as HTML
const MARKUP = `<img src="x" onerror="document.title='run'">`;
const SCRIPT = `<script>document.title='run'</script>`;

function hostileBackup(): string {
  const workspace = fixtureWorkspace("career-changer");
  const [project, ...projects] = workspace.profile.projects;
  const [draft, ...drafts] = workspace.drafts;
  const guideline = workspace.guidelines.find(
    ({ origin }) => origin === "user",
  );
  if (project === undefined || draft === undefined || guideline === undefined) {
    throw new Error("Not in the fixture");
  }
  guideline.text = `Bold names ${SCRIPT}`;
  return JSON.stringify({
    ...workspace,
    profile: {
      ...workspace.profile,
      projects: [{ ...project, name: `Test Suite ${MARKUP}` }, ...projects],
    },
    drafts: [{ ...draft, summary: `Tester ${SCRIPT}` }, ...drafts],
  });
}

test("a backup with markup in it shows the markup as text", async ({
  page,
}) => {
  await page.goto("/settings");
  await page.getByLabel("Backup file").setInputFiles({
    name: "backup.json",
    mimeType: "application/json",
    buffer: Buffer.from(hostileBackup()),
  });
  await page.getByRole("button", { name: "Restore this backup" }).click();
  await page.getByRole("button", { name: "Replace my data with it" }).click();
  await expect(page.getByText(/^Restored/)).toBeVisible();

  await page.goto("/profile/projects");
  await expect(page.getByText(`Test Suite ${MARKUP}`)).toBeVisible();
  await page.goto("/guidance");
  // in a source's card, which starts closed
  await expect(page.getByText(`Bold names ${SCRIPT}`).first()).toBeAttached();
  await page.goto("/cvs");
  await page.getByRole("link", { name: "QA automation roles" }).click();
  await expect(page.getByLabel(/^Summary/)).toHaveValue(`Tester ${SCRIPT}`);
  await openPreview(page);
  await page.locator("label", { hasText: "Plain text" }).click();
  await expect(page.getByText(`Tester ${SCRIPT}`).last()).toBeVisible();

  expect(await page.title()).not.toBe("run");
  await expect(page.locator('img[src="x"]')).toHaveCount(0);
  await expectSoundPage(page);
});
