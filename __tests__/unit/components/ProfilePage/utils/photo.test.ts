import { describe, expect, test } from "vitest";
import {
  PhotoError,
  photoFromFile,
  squareCrop,
} from "../../../../../src/components/ProfilePage/utils/photo.ts";

describe("squareCrop", () => {
  test.each([
    ["a wide image across its middle", 1200, 800, { x: 200, y: 0, side: 800 }],
    [
      "a tall image a third of the way down",
      900,
      1500,
      { x: 0, y: 200, side: 900 },
    ],
    ["a square image whole", 640, 640, { x: 0, y: 0, side: 640 }],
  ])("keeps %s", (_case, width, height, crop) => {
    expect(squareCrop(width, height)).toEqual(crop);
  });
});

describe("photoFromFile", () => {
  test("refuses a file that isn't an image", async () => {
    const file = new File(["Dear hiring manager"], "letter.txt", {
      type: "text/plain",
    });

    await expect(photoFromFile(file)).rejects.toThrow(
      new PhotoError(
        "That file isn't an image. Choose a photo, such as a JPEG or PNG.",
      ),
    );
  });

  test("refuses an image over 25 MB before reading it", async () => {
    const file = new File(["not read"], "huge.jpg", { type: "image/jpeg" });
    Object.defineProperty(file, "size", { value: 25 * 1024 * 1024 + 1 });

    await expect(photoFromFile(file)).rejects.toThrow(
      new PhotoError("That file is over 25 MB. Choose a smaller photo."),
    );
  });
});
