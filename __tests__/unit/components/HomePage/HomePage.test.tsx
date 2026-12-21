import { screen, within } from "@testing-library/react";
import { describe, expect, test } from "vitest";
import { emptyWorkspace } from "../../../../src/core/index.ts";
import { fixtureWorkspace } from "../../../../src/core/testing/fixtures.ts";
import { storeWith } from "../../../utils/renderWithStore.tsx";
import { renderApp } from "../../../utils/render.tsx";

const links = (count: number) =>
  within(screen.getByRole("main"))
    .getAllByRole("link")
    .slice(0, count)
    .map((link) => [link.textContent, link.getAttribute("href")]);

describe("HomePage", () => {
  test("shows a new visitor the steps and where to start", () => {
    renderApp({ store: storeWith(emptyWorkspace()) });

    expect(
      screen
        .getAllByRole("heading", { level: 3 })
        .map(({ textContent }) => textContent),
    ).toEqual([
      "Fill in your info",
      "Say what the CV is for",
      "Write it, with AI or yourself",
      "Read it through and download it",
    ]);
    expect(links(3)).toEqual([
      ["Start with your info", "/profile/basics"],
      ["Import your CV", "/profile/import"],
      ["See an example", "/cvs#examples"],
    ]);
  });

  test("leads somebody with a profile to their first CV", () => {
    const workspace = fixtureWorkspace("graduate");
    workspace.drafts = [];
    renderApp({ store: storeWith(workspace) });

    expect(links(2)).toEqual([
      ["Make your first CV", "/cvs/new"],
      ["Your info", "/profile"],
    ]);
  });

  test("leads somebody with a CV back to it", () => {
    const workspace = fixtureWorkspace("career-changer");
    renderApp({ store: storeWith(workspace) });

    expect(links(2)).toEqual([
      [
        "Go on with QA automation roles",
        `/cvs/${workspace.drafts[0]?.id ?? ""}`,
      ],
      ["New CV", "/cvs/new"],
    ]);
  });
});
