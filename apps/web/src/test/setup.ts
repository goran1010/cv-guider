import "@testing-library/jest-dom/vitest";
import { cleanup } from "@testing-library/react";
import { afterEach } from "vitest";

afterEach(() => {
  cleanup();
});

// jsdom has no object URLs; tests spy on these
Object.assign(URL, {
  createObjectURL: () => "blob:test",
  revokeObjectURL: () => undefined,
});

// jsdom lays nothing out, so there's nowhere to scroll and no size to watch. Some tests run without a DOM
if ("window" in globalThis) {
  Object.assign(window, { scrollTo: () => undefined });
  Object.assign(Element.prototype, { scrollIntoView: () => undefined });
  Object.assign(globalThis, {
    ResizeObserver: class {
      observe = () => undefined;
      disconnect = () => undefined;
    },
  });
}

// jsdom has no PDF viewer flag; browsers that show PDFs in a page report true
Object.defineProperty(navigator, "pdfViewerEnabled", {
  configurable: true,
  get: () => true,
});
