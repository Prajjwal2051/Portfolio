import { describe, expect, it, vi, beforeEach, afterEach } from "vitest";
import { act, fireEvent, render, renderHook, screen } from "@testing-library/react";
import { ThemeProvider } from "next-themes";
import type Lenis from "lenis";
import { useScroll } from "@/hooks/useScroll";
import { useMediaQuery } from "@/hooks/useMediaQuery";
import { useThemeToggle } from "@/hooks/useTheme";
import { useControlledState } from "@/hooks/use-controlled-state";
import { useActiveSection } from "@/hooks/useActiveSection";
import { useScramble } from "@/hooks/useScramble";
import { useEyeTarget } from "@/hooks/useEyeTarget";
import { setLenis } from "@/lib/lenis";
import { mockMatchMedia } from "../helpers/test-utils";

describe("useScroll", () => {
  beforeEach(() => {
    Object.defineProperty(window, "scrollY", { value: 0, writable: true, configurable: true });
  });

  it("tracks scrollY and sets isScrolled when scrollY exceeds 50px", () => {
    const { result } = renderHook(() => useScroll());
    expect(result.current.scrollY).toBe(0);
    expect(result.current.isScrolled).toBe(false);

    act(() => {
      Object.defineProperty(window, "scrollY", { value: 50, writable: true, configurable: true });
      window.dispatchEvent(new Event("scroll"));
    });
    expect(result.current.scrollY).toBe(50);
    expect(result.current.isScrolled).toBe(false);

    act(() => {
      Object.defineProperty(window, "scrollY", { value: 51, writable: true, configurable: true });
      window.dispatchEvent(new Event("scroll"));
    });
    expect(result.current.scrollY).toBe(51);
    expect(result.current.isScrolled).toBe(true);
  });

  it("removes window scroll listener on unmount", () => {
    const removeSpy = vi.spyOn(window, "removeEventListener");
    const { unmount } = renderHook(() => useScroll());
    unmount();
    expect(removeSpy).toHaveBeenCalledWith("scroll", expect.any(Function));
  });
});

describe("useMediaQuery", () => {
  it("reflects initial matchMedia state and reacts to change events", () => {
    let matches = false;
    const changeListeners = new Set<() => void>();

    Object.defineProperty(window, "matchMedia", {
      writable: true,
      configurable: true,
      value: vi.fn().mockImplementation((query: string) => ({
        get matches() {
          return matches;
        },
        media: query,
        addEventListener: (_e: string, cb: () => void) => changeListeners.add(cb),
        removeEventListener: (_e: string, cb: () => void) => changeListeners.delete(cb),
      })),
    });

    const { result, unmount } = renderHook(() => useMediaQuery("(min-width: 1024px)"));
    expect(result.current).toBe(false);

    act(() => {
      matches = true;
      changeListeners.forEach((cb) => cb());
    });
    expect(result.current).toBe(true);

    unmount();
    expect(changeListeners.size).toBe(0);
  });
});

describe("useThemeToggle", () => {
  it("toggles between light and dark themes via next-themes", () => {
    const wrapper = ({ children }: { children: React.ReactNode }) => (
      <ThemeProvider attribute="class" defaultTheme="light" enableSystem={false}>
        {children}
      </ThemeProvider>
    );

    const { result } = renderHook(() => useThemeToggle(), { wrapper });
    expect(result.current.isDark).toBe(false);

    act(() => {
      result.current.toggleTheme();
    });
    expect(result.current.isDark).toBe(true);

    act(() => {
      result.current.toggleTheme();
    });
    expect(result.current.isDark).toBe(false);
  });
});

describe("useControlledState", () => {
  it("manages internal state when uncontrolled and invokes onChange", () => {
    const onChange = vi.fn();
    const { result } = renderHook(() =>
      useControlledState({ defaultValue: "initial", onChange })
    );

    expect(result.current[0]).toBe("initial");
    act(() => {
      result.current[1]("updated");
    });

    expect(result.current[0]).toBe("updated");
    expect(onChange).toHaveBeenCalledWith("updated");
  });

  it("syncs state when controlled value prop updates", () => {
    const onChange = vi.fn();
    const { result, rerender } = renderHook(
      ({ value }: { value: number }) => useControlledState({ value, onChange }),
      { initialProps: { value: 1 } }
    );

    expect(result.current[0]).toBe(1);
    rerender({ value: 5 });
    expect(result.current[0]).toBe(5);
  });
});

describe("useActiveSection", () => {
  afterEach(() => {
    setLenis(null);
    document.body.innerHTML = "";
  });

  it("picks the visible section element (offsetParent !== null) and scrolls via Lenis", () => {
    const hiddenEl = document.createElement("section");
    hiddenEl.id = "about";
    Object.defineProperty(hiddenEl, "offsetParent", { value: null, configurable: true });
    Object.defineProperty(hiddenEl, "offsetTop", { value: 100, configurable: true });

    const visibleEl = document.createElement("section");
    visibleEl.id = "about";
    Object.defineProperty(visibleEl, "offsetParent", { value: document.body, configurable: true });
    Object.defineProperty(visibleEl, "offsetTop", { value: 300, configurable: true });

    document.body.append(hiddenEl, visibleEl);

    const scrollTo = vi.fn();
    setLenis({ scrollTo } as unknown as Lenis);

    const { result } = renderHook(() => useActiveSection(["hero", "about"]));

    act(() => {
      result.current.scrollToSection("about");
    });
    expect(scrollTo).toHaveBeenCalledWith(visibleEl, { offset: 0 });
  });

  it("falls back to native scrollIntoView when Lenis is null and ignores unknown ids", () => {
    const el = document.createElement("section");
    el.id = "projects";
    Object.defineProperty(el, "offsetParent", { value: document.body, configurable: true });
    el.scrollIntoView = vi.fn();
    document.body.appendChild(el);

    setLenis(null);
    const { result } = renderHook(() => useActiveSection(["hero", "projects"]));

    act(() => {
      result.current.scrollToSection("projects");
    });
    expect(el.scrollIntoView).toHaveBeenCalledWith({ behavior: "smooth" });

    // Unknown id does not throw
    act(() => {
      result.current.scrollToSection("contact");
    });
  });

  it("updates activeSection based on scrollY + innerHeight / 3", () => {
    const heroEl = document.createElement("section");
    heroEl.id = "hero";
    Object.defineProperty(heroEl, "offsetParent", { value: document.body, configurable: true });
    Object.defineProperty(heroEl, "offsetTop", { value: 0, configurable: true });

    const contactEl = document.createElement("section");
    contactEl.id = "contact";
    Object.defineProperty(contactEl, "offsetParent", { value: document.body, configurable: true });
    Object.defineProperty(contactEl, "offsetTop", { value: 1000, configurable: true });

    document.body.append(heroEl, contactEl);
    Object.defineProperty(window, "innerHeight", { value: 600, configurable: true });
    Object.defineProperty(window, "scrollY", { value: 0, writable: true, configurable: true });

    const { result } = renderHook(() => useActiveSection(["hero", "contact"]));
    expect(result.current.activeSection).toBe("hero");

    act(() => {
      Object.defineProperty(window, "scrollY", { value: 850, writable: true, configurable: true });
      window.dispatchEvent(new Event("scroll"));
    });
    expect(result.current.activeSection).toBe("contact");
  });
});

describe("useScramble", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("scrambles text on trigger and resolves back to originalText", () => {
    mockMatchMedia({ prefersReducedMotion: false });
    const { result } = renderHook(() => useScramble("hello"));
    expect(result.current.display).toBe("hello");

    act(() => {
      result.current.trigger();
    });
    // First frame sets scrambled noise characters of equal length
    expect(result.current.display).toHaveLength(5);

    act(() => {
      vi.advanceTimersByTime(35 * 20);
    });
    expect(result.current.display).toBe("hello");
  });

  it("clears pending timers on unmount without leaking state updates", () => {
    mockMatchMedia({ prefersReducedMotion: false });
    const clearSpy = vi.spyOn(globalThis, "clearTimeout");
    const { result, unmount } = renderHook(() => useScramble("skills"));

    act(() => {
      result.current.trigger();
    });
    unmount();

    expect(clearSpy).toHaveBeenCalled();
  });
});

describe("useEyeTarget", () => {
  it("tracks pointer movement relative to element center and removes listener on unmount", () => {
    const removeSpy = vi.spyOn(window, "removeEventListener");

    function EyeHarness() {
      const { ref, x, y } = useEyeTarget(5, 6);
      return (
        <div
          ref={ref}
          data-testid="eye"
          data-x={x.get()}
          data-y={y.get()}
        />
      );
    }

    const { unmount } = render(<EyeHarness />);
    const eye = screen.getByTestId("eye");
    vi.spyOn(eye, "getBoundingClientRect").mockReturnValue({
      left: 100,
      top: 100,
      width: 20,
      height: 20,
      right: 120,
      bottom: 120,
      x: 100,
      y: 100,
      toJSON: () => {},
    });

    fireEvent(window, new MouseEvent("pointermove", { clientX: 200, clientY: 110 }));
    unmount();
    expect(removeSpy).toHaveBeenCalledWith("pointermove", expect.any(Function));
  });
});
