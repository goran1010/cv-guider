import { PHOTO_MAX_LENGTH } from "../../../core/index.ts";

export const PHOTO_SIDE = 600;
const MAX_FILE_BYTES = 25 * 1024 * 1024;
const QUALITIES = [0.85, 0.75, 0.6];

export class PhotoError extends Error {}

// The largest square in the image: centred across, and a third of the way down a
// tall image, which keeps the top of the head in a portrait.
export function squareCrop(width: number, height: number) {
  const side = Math.min(width, height);
  return {
    x: Math.round((width - side) / 2),
    y: Math.round((height - side) / 3),
    side,
  };
}

// Draws the image onto a canvas and encodes a new JPEG from its pixels, so nothing
// of the original file comes along, such as the GPS location a phone records.
export async function photoFromFile(file: File): Promise<string> {
  if (!file.type.startsWith("image/")) {
    throw new PhotoError(
      "That file isn't an image. Choose a photo, such as a JPEG or PNG.",
    );
  }
  if (file.size > MAX_FILE_BYTES) {
    throw new PhotoError("That file is over 25 MB. Choose a smaller photo.");
  }
  let image: ImageBitmap;
  try {
    image = await createImageBitmap(file, { imageOrientation: "from-image" });
  } catch {
    throw new PhotoError(
      "This browser can't read that image. Try a JPEG or PNG.",
    );
  }
  try {
    const { x, y, side } = squareCrop(image.width, image.height);
    const size = Math.min(PHOTO_SIDE, side);
    const canvas = document.createElement("canvas");
    canvas.width = size;
    canvas.height = size;
    const context = canvas.getContext("2d");
    if (context === null) {
      throw new PhotoError("This browser can't prepare the photo.");
    }
    // JPEG has no transparency; a transparent PNG would turn black
    context.fillStyle = "#fff";
    context.fillRect(0, 0, size, size);
    context.imageSmoothingQuality = "high";
    context.drawImage(image, x, y, side, side, 0, 0, size, size);
    for (const quality of QUALITIES) {
      const photo = canvas.toDataURL("image/jpeg", quality);
      if (photo.length <= PHOTO_MAX_LENGTH) return photo;
    }
    throw new PhotoError("That photo is too detailed to store. Try another.");
  } finally {
    image.close();
  }
}
