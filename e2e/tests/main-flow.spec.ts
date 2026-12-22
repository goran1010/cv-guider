import { readFile } from "node:fs/promises";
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
  const openTab = (name: string) => page.getByRole("tab", { name }).click();
  const askToChange = (part: string) =>
    page.getByRole("link", { name: `Ask AI to change ${part}` }).click();
  // every place the page connects to, to hold against the privacy page
  const origins = new Set<string>();
  page.on("request", (request) => {
    const { protocol, origin } = new URL(request.url());
    if (protocol === "https:" || protocol === "http:") origins.add(origin);
  });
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
  await expect(page.getByText(/^It works/)).toBeInViewport();
  await next("Go on with Junior web developer");

  await press("Show me a plan first");
  await expect(page.getByRole("heading", { name: "The plan" })).toBeFocused();
  await expectSoundPage(page);
  await press("Accept all");
  await press("Write a version");
  await expect(
    page.getByRole("heading", { name: "The AI's version is ready" }),
  ).toBeFocused();
  await expectSoundPage(page);
  await openPreview(page);
  await expect(page.getByRole("radio", { name: "Your CV" })).toBeVisible();
  await expectSoundPage(page);
  await press("Use this version");
  await expect(page.getByText(/This is the AI's version now/)).toBeVisible();
  await expectSoundPage(page);
  await expect(page.getByRole("textbox", { name: /^Headline/ })).toHaveValue(
    "Junior web developer",
  );

  await askToChange("Headline and summary");
  await press("Make it shorter");
  await press("Suggest a change");
  await expect(page.getByText(/to map safe streets/)).toBeVisible();
  await expectSoundPage(page);
  await press("Use this text");
  await openTab("Edit");
  await expect(page.getByLabel(/^Summary/)).toHaveValue(/to map safe streets/);

  await askToChange("Projects");
  await press("Make it shorter");
  await press("Suggest a change");
  await expect(
    page.getByText("Mapped safe streets for cyclists"),
  ).toBeVisible();
  await expectSoundPage(page);
  await press("Use this text");
  await openTab("Edit");
  await press(/^Bike Map/);
  await expect(page.getByRole("textbox", { name: "Bullet 1" })).toHaveValue(
    "Mapped safe streets for cyclists",
  );

  await openPreview(page);
  const download = page.waitForEvent("download");
  await page
    .getByRole("group", { name: "Download" })
    .getByRole("button", { name: "PDF" })
    .click();
  expect((await download).suggestedFilename()).toBe(
    "Noor-Haddad-CV-English.pdf",
  );

  const wordDownload = page.waitForEvent("download");
  await page
    .getByRole("group", { name: "Download" })
    .getByRole("button", { name: "Word" })
    .click();
  const word = await wordDownload;
  expect(word.suggestedFilename()).toBe("Noor-Haddad-CV-English.docx");

  const site = new URL(page.url()).origin;
  expect([...origins].filter((origin) => origin !== site)).toEqual([
    "https://generativelanguage.googleapis.com",
  ]);

  expect(sent).toHaveLength(4);
  expect(sent[1]).toContain("Open with Bike Map");
  for (const message of sent) {
    expect(message).toContain("Junior web developer");
    expect(message).not.toContain("Haddad");
  }

  // the app's own reader, which the import uses, gets the CV back out of it
  await page.goto("/profile/import");
  await page.getByLabel("CV file").setInputFiles({
    name: word.suggestedFilename(),
    mimeType:
      "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    buffer: await readFile(await word.path()),
  });
  await expect(
    page.getByText("This is the text of Noor-Haddad-CV-English.docx"),
  ).toBeVisible();
  const text = page.getByRole("textbox", { name: "Text" });
  await expect(text).toHaveValue(/Noor Haddad/);
  await expect(text).toHaveValue(/Mapped safe streets for cyclists/);
});
