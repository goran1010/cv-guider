import { emptyWorkspace } from "@cv-guider/core";
import { fixtureWorkspace } from "@cv-guider/core/testing/fixtures.ts";
import { screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { storeWith } from "../test/render-with-store.tsx";
import { renderApp } from "../test/render.tsx";

const links = () =>
  within(screen.getByRole("main"))
    .getAllByRole("link")
    .slice(0, 2)
    .map((link) => [link.textContent, link.getAttribute("href")]);

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("HomePage", () => {
  it("shows a new visitor the steps and where to start", () => {
    renderApp({ store: storeWith(emptyWorkspace()) });

    expect(
      screen
        .getAllByRole("heading", { level: 3 })
        .map(({ textContent }) => textContent),
    ).toEqual([
      "Fill in your profile",
      "Say what the CV is for",
      "Write it, with AI or yourself",
      "Read it through and download it",
    ]);
    expect(links()).toEqual([
      ["Start with your profile", "/profile/basics"],
      ["Look around with a sample", "/settings#samples"],
    ]);
  });

  it("leads somebody with a profile to their first CV", () => {
    const workspace = fixtureWorkspace("graduate");
    workspace.drafts = [];
    renderApp({ store: storeWith(workspace) });

    expect(links()).toEqual([
      ["Make your first CV", "/cvs/new"],
      ["Your profile", "/profile"],
    ]);
  });

  it("leads somebody with a CV back to it", () => {
    const workspace = fixtureWorkspace("career-changer");
    renderApp({ store: storeWith(workspace) });

    expect(links()).toEqual([
      [
        "Go on with QA automation roles",
        `/cvs/${workspace.drafts[0]?.id ?? ""}`,
      ],
      ["New CV", "/cvs/new"],
    ]);
  });

  it.each([
    ["https://api.example.com", 1],
    ["", 0],
  ])("says where links go when there's a server: %j", (url, times) => {
    vi.stubEnv("VITE_API_URL", url);
    renderApp({ store: storeWith(emptyWorkspace()) });

    expect(
      screen.queryAllByText(/the app's server gets the link.*keeps nothing/),
    ).toHaveLength(times);
  });
});
