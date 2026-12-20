import { mergeCv } from "@cv-guider/core";
import { fixtureWorkspace } from "@cv-guider/core/testing/fixtures.ts";
import { act, render, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { pictureOf } from "../pdf/picture.ts";
import { CvPicture } from "./CvPicture.tsx";

vi.mock("../pdf/render.tsx", () => ({
  renderCvPdf: () => Promise.resolve(new Blob([])),
}));
vi.mock("../pdf/picture.ts", () => ({ pictureOf: vi.fn() }));

// shows every element to its observer when told to
let scrollTo: () => void;

beforeEach(() => {
  vi.stubGlobal(
    "IntersectionObserver",
    class {
      constructor(show: (entries: { isIntersecting: boolean }[]) => void) {
        scrollTo = () => {
          show([{ isIntersecting: true }]);
        };
      }
      observe = () => undefined;
      disconnect = () => undefined;
    },
  );
  vi.mocked(pictureOf).mockReset().mockResolvedValue("data:image/webp;first");
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

const { drafts, profile } = fixtureWorkspace("graduate");
const cvNamed = (name: string) => {
  const [draft] = drafts;
  if (draft === undefined) throw new Error("Not in the fixture");
  return mergeCv(draft, {
    ...profile,
    basics: { ...profile.basics, name },
  });
};

function show(id: string, name = "Sam Carter") {
  const { container, unmount } = render(
    <MemoryRouter>
      <CvPicture id={id} cv={cvNamed(name)} to="/cvs/1" />
    </MemoryRouter>,
  );
  return {
    unmount,
    picture: () => container.querySelector("img")?.getAttribute("src"),
  };
}

it("is drawn once it's near the screen", async () => {
  const { picture } = show("near");
  expect(picture()).toBeUndefined();
  expect(pictureOf).not.toHaveBeenCalled();

  act(scrollTo);

  await waitFor(() => {
    expect(picture()).toBe("data:image/webp;first");
  });
});

it("keeps the last picture until there's a new one", async () => {
  const first = show("again");
  act(scrollTo);
  await waitFor(() => {
    expect(first.picture()).toBe("data:image/webp;first");
  });
  first.unmount();

  const same = show("again");
  expect(same.picture()).toBe("data:image/webp;first");
  act(scrollTo);
  same.unmount();

  vi.mocked(pictureOf).mockResolvedValue("data:image/webp;second");
  const changed = show("again", "Samantha Carter");
  expect(changed.picture()).toBe("data:image/webp;first");
  act(scrollTo);
  await waitFor(() => {
    expect(changed.picture()).toBe("data:image/webp;second");
  });
  expect(pictureOf).toHaveBeenCalledTimes(2);
});

it("stays a drawing when the CV can't be drawn, and the next one still is", async () => {
  vi.spyOn(console, "error").mockReturnValue();
  vi.mocked(pictureOf).mockRejectedValueOnce(new Error("No canvas"));
  const broken = show("broken");
  act(scrollTo);
  const fine = show("fine");
  act(scrollTo);

  await waitFor(() => {
    expect(fine.picture()).toBe("data:image/webp;first");
  });
  expect(broken.picture()).toBeUndefined();
});

it("isn't drawn when the page was left before its turn", async () => {
  const left = show("left");
  act(scrollTo);
  left.unmount();
  const stays = show("stays");
  act(scrollTo);

  await waitFor(() => {
    expect(stays.picture()).toBe("data:image/webp;first");
  });
  expect(pictureOf).toHaveBeenCalledOnce();
});
