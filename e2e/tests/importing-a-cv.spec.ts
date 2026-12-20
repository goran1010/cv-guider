import {
  SAMPLE_CV,
  sampleImportCvWire,
} from "../../src/core/testing/samples.ts";
import { expectSoundPage } from "./checks.ts";
import { playProvider } from "./provider.ts";
import { expect, setUpAi, test } from "./site.ts";

test("a CV the person has, from the home page into their info", async ({
  page,
}) => {
  const follow = (name: string) =>
    page.getByRole("main").getByRole("link", { name }).click();
  const press = (name: string) => page.getByRole("button", { name }).click();
  const sent: string[] = [];
  await playProvider(page, {
    "Sort this CV into the form": (message) => {
      sent.push(message);
      return sampleImportCvWire();
    },
  });

  await page.goto("/");
  await follow("Import your CV");
  await page.getByLabel("CV file").setInputFiles({
    name: "my-cv.txt",
    mimeType: "text/plain",
    buffer: Buffer.from(SAMPLE_CV),
  });
  await expect(page.getByText("This is the text of my-cv.txt")).toBeVisible();
  await expectSoundPage(page);
  await press("Go on");

  await expect(page.getByLabel("Full name")).toHaveValue("Ada Westbrook");
  await expect(page.getByRole("link", { name: "Set up AI" })).toBeVisible();
  await expectSoundPage(page);
  await setUpAi(page);
  await expectSoundPage(page);
  await press("Sort it with AI");

  await expect(
    page.getByRole("heading", { name: "3. Look it over" }),
  ).toBeInViewport();
  expect(sent.join()).toContain("Harrow Lane Pharmacy");
  expect(sent.join()).not.toMatch(/Westbrook|07700 900143/i);
  await expectSoundPage(page);
  await press("Add what's ticked to your info");

  await expect(
    page.getByRole("heading", { name: "It's in your info" }),
  ).toBeInViewport();
  await expectSoundPage(page);
  await follow("Fill in what's missing");
  await page.getByText("1 to fix", { exact: true }).last().click();
  await page.getByLabel("Level").fill("B2");
  await page
    .getByRole("navigation", { name: "Parts of your info" })
    .getByRole("link", { name: "Work" })
    .click();
  await expect(page.getByText("Harrow Lane Pharmacy").first()).toBeVisible();
});
