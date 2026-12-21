import { describe, expect, test } from "vitest";
import { restoreNote } from "../../../../../src/components/GuidancePage/utils/restoreNote.ts";

const none = {
  sources: 0,
  guidelines: 0,
  reworded: 0,
  switched: 0,
  dropped: 0,
};

describe("restoreNote", () => {
  test("has nothing to say when nothing changes", () => {
    expect(restoreNote(none)).toBeUndefined();
  });

  test("names every change", () => {
    expect(restoreNote({ ...none, guidelines: 1 })).toBe(
      "This brings back 1 guideline. Your own guidelines stay as they are.",
    );
    expect(
      restoreNote({
        sources: 2,
        guidelines: 5,
        reworded: 1,
        switched: 3,
        dropped: 2,
      }),
    ).toBe(
      "This brings back 2 sources and 5 guidelines, undoes your edits to 1 guideline, switches 3 guidelines back on or off, and takes out 2 guidelines from an earlier set of defaults. Your own guidelines stay as they are.",
    );
  });
});
