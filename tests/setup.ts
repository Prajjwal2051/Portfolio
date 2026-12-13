import "@testing-library/jest-dom/vitest";
import { cleanup } from "@testing-library/react";
import { afterEach, beforeEach, vi } from "vitest";

function createMemoryStorage(): Storage {
  let store = new Map<string, string>();
  return {
    get length() {
      return store.size;
    },
    clear() {
      store = new Map<string, string>();
    },
    getItem(key: string) {
      return store.has(key) ? store.get(key)! : null;
    },
    key(index: number) {
      return Array.from(store.keys())[index] ?? null;
    },
    removeItem(key: string) {
      store.delete(key);
    },
    setItem(key: string, value: string) {
      store.set(String(key), String(value));
    },
  };
}

function ensureStoragePolyfill(name: "localStorage" | "sessionStorage") {
  const existing = (globalThis as Record<string, unknown>)[name] as
    | Partial<Storage>
    | undefined;
  if (
    !existing ||
    typeof existing.getItem !== "function" ||
    typeof existing.setItem !== "function" ||
    typeof existing.clear !== "function"
  ) {
    const polyfill = createMemoryStorage();
    Object.defineProperty(globalThis, name, {
      value: polyfill,
      writable: true,
      configurable: true,
    });
    if (typeof window !== "undefined") {
      Object.defineProperty(window, name, {
        value: polyfill,
        writable: true,
        configurable: true,
      });
    }
  }
}

ensureStoragePolyfill("localStorage");
ensureStoragePolyfill("sessionStorage");

// Automatically clean up rendered DOM trees after every test
afterEach(() => {
  cleanup();
  vi.clearAllTimers();
});

// Safe default mocks for browser APIs missing or partial in jsdom.
// Plain functions (not bare vi.fn()) are used so vitest restoreMocks doesn't wipe return values.
beforeEach(() => {
  ensureStoragePolyfill("localStorage");
  ensureStoragePolyfill("sessionStorage");

  if (typeof window !== "undefined") {
    Object.defineProperty(window, "matchMedia", {
      writable: true,
      configurable: true,
      value: (query: string) => ({
        matches: false,
        media: query,
        onchange: null,
        addListener: () => {},
        removeListener: () => {},
        addEventListener: () => {},
        removeEventListener: () => {},
        dispatchEvent: () => false,
      }),
    });

    window.HTMLElement.prototype.scrollIntoView = vi.fn();

    if (!window.ResizeObserver) {
      class MockResizeObserver {
        observe = vi.fn();
        unobserve = vi.fn();
        disconnect = vi.fn();
      }
      window.ResizeObserver = MockResizeObserver as unknown as typeof ResizeObserver;
    }

    if (!window.IntersectionObserver) {
      class MockIntersectionObserver {
        readonly root = null;
        readonly rootMargin = "";
        readonly thresholds: ReadonlyArray<number> = [];
        observe = vi.fn();
        unobserve = vi.fn();
        disconnect = vi.fn();
        takeRecords = vi.fn().mockReturnValue([]);
      }
      window.IntersectionObserver =
        MockIntersectionObserver as unknown as typeof IntersectionObserver;
    }
  }
});
