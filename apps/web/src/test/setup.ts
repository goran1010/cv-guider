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
  Object.assign(window, {
    scrollTo: () => undefined,
    // a wide screen, until a test says otherwise
    matchMedia: () => ({
      matches: true,
      addEventListener: () => undefined,
      removeEventListener: () => undefined,
    }),
  });
  Object.assign(Element.prototype, { scrollIntoView: () => undefined });
  Object.assign(globalThis, {
    ResizeObserver: class {
      observe = () => undefined;
      disconnect = () => undefined;
    },
    IntersectionObserver: class {
      observe = () => undefined;
      disconnect = () => undefined;
    },
  });

  // nor has it modal dialogs: these move the keyboard in and back as a browser does
  const focusedBefore = new WeakMap<HTMLDialogElement, Element | null>();
  Object.assign(HTMLDialogElement.prototype, {
    showModal(this: HTMLDialogElement) {
      focusedBefore.set(this, document.activeElement);
      this.open = true;
      this.querySelector<HTMLElement>("input, button")?.focus();
    },
    close(this: HTMLDialogElement) {
      if (!this.open) return;
      this.open = false;
      const before = focusedBefore.get(this);
      if (before instanceof HTMLElement) before.focus();
      setTimeout(() => this.dispatchEvent(new Event("close")));
    },
  });
}

// jsdom has no PDF viewer flag; browsers that show PDFs in a page report true
Object.defineProperty(navigator, "pdfViewerEnabled", {
  configurable: true,
  get: () => true,
});
