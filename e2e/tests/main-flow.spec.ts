import { expectSoundPage } from "./checks.ts";
import { playProvider } from "./provider.ts";
import { expect, openPreview, test } from "./site.ts";

const projectId = (message: string) =>
  /proj_\w+/.exec(message)?.[0] ?? "no project was sent";

const section = (message: string, bullet: string) => ({
  kind: "projects",
  items: [
    { profileItemId: projectId(message), bullets: [bullet], skillNames: [] },
  ],
});

test("from the home page to a downloaded CV, by the main buttons", async ({
  page,
}) => {
  const next = (name: string | RegExp) =>
    page.getByRole("main").getByRole("link", { name }).last().click();
  const press = (name: string | RegExp) =>
    page.getByRole("button", { name }).click();
  const sent: string[] = [];
  await playProvider(page, {
    "Propose an approach": (message) => {
      sent.push(message);
      return {
        requestsToApplicants: [],
        conflicts: [],
        recommendations: [
          {
            text: "Open with Bike Map",
            basis: { guidelineIds: [], preferences: true, general: false },
          },
        ],
        missingInfo: [],
      };
    },
    "Write the CV": (message) => {
      sent.push(message);
      return {
        requestsToApplicants: [],
        headline: "Junior web developer",
        summary: "Cyclist who learned to code to map the safe streets.",
        sections: [
          {
            ...section(message, "Built a map of safe streets for cyclists"),
            title: null,
          },
        ],
      };
    },
    "Revise the headline": (message) => {
      sent.push(message);
      return {
        requestsToApplicants: [],
        textsToChange: ["summary"],
        notFollowed: null,
        headline: null,
        summary: "Cyclist who learned to code to map safe streets.",
      };
    },
    "Revise the section": (message) => {
      sent.push(message);
      return {
        requestsToApplicants: [],
        itemsToChange: [projectId(message)],
        notFollowed: null,
        section: section(message, "Mapped safe streets for cyclists"),
      };
    },
  });

  await page.goto("/");
  await next("Start with your info");
  await page.getByLabel("Full name").fill("Noor Haddad");
  await next("Next: Projects");
  await press("Add a project");
  await page.getByLabel("Name", { exact: true }).fill("Bike Map");
  await page
    .getByLabel(/^About the project/)
    .fill("A map of safe streets for cyclists");
  await expectSoundPage(page);

  await next("Make your first CV");
  await page.getByLabel(/^Target role/).fill("Junior web developer");
  await expectSoundPage(page);
  await press("Write it with AI");

  await next("Set up AI");
  await page.getByRole("radio", { name: "Gemini" }).check();
  await page.getByLabel("Gemini key").fill("not-a-real-key");
  await press("Save and test");
  await next("Go on with Junior web developer");

  await press("Plan it first");
  await expect(page.getByRole("heading", { name: "The plan" })).toBeFocused();
  await expectSoundPage(page);
  await press("Accept all");
  await press("Write the whole CV");
  await expect(page.getByText("The AI has written this CV.")).toBeVisible();
  await page.getByRole("tab", { name: "Edit" }).click();
  await expect(page.getByRole("textbox", { name: /^Headline/ })).toHaveValue(
    "Junior web developer",
  );

  await press("Change with AI: Headline and summary");
  await press("Make it shorter");
  await press("Suggest a change");
  await expect(page.getByText(/to map safe streets/)).toBeVisible();
  await expectSoundPage(page);
  await press("Apply");
  await expect(page.getByLabel(/^Summary/)).toHaveValue(/to map safe streets/);

  await press("Change with AI: Projects");
  await press("Make it shorter");
  await press("Suggest a change");
  await expect(
    page.getByText("Mapped safe streets for cyclists"),
  ).toBeVisible();
  await expectSoundPage(page);
  await press("Apply");
  await expect(page.getByText(/^Applied/)).toHaveCount(2);

  await openPreview(page);
  const download = page.waitForEvent("download");
  await page
    .getByRole("group", { name: "Download" })
    .getByRole("button", { name: "PDF" })
    .click();
  expect((await download).suggestedFilename()).toBe(
    "Noor-Haddad-CV-English.pdf",
  );

  expect(sent).toHaveLength(4);
  expect(sent[1]).toContain("Open with Bike Map");
  for (const message of sent) {
    expect(message).toContain("Junior web developer");
    expect(message).not.toContain("Haddad");
  }
});
