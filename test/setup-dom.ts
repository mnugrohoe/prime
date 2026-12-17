import { cleanup, configure } from "@testing-library/react";
import { afterEach } from "vitest";

// Browser features jsdom lacks that Prime's components read. Stubs only: layout is tested in e2e/.

// hooks/use-mobile.ts and the theme read media queries; every query answers "no" (a computer)
if (!window.matchMedia) {
  window.matchMedia = (query: string) =>
    ({
      matches: false,
      media: query,
      onchange: null,
      addEventListener: () => {},
      removeEventListener: () => {},
      addListener: () => {},
      removeListener: () => {},
      dispatchEvent: () => false,
    }) as MediaQueryList;
}

// Base UI's popover and the scroll area watch their size
globalThis.ResizeObserver ??= class {
  observe() {}
  unobserve() {}
  disconnect() {}
};

// Base UI's scroll area waits for running animations before it measures
Element.prototype.getAnimations ??= () => [];

// one render per test
afterEach(() => cleanup());

// findBy and waitFor wait longer than the default second: a busy machine renders popups late
configure({ asyncUtilTimeout: 5_000 });
