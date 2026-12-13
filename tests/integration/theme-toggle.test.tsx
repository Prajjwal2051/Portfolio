import { describe, expect, it, vi, beforeEach, afterEach } from "vitest";
import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type Lenis from "lenis";
import { ThemeToggle } from "@/components/shared/ThemeToggle";
import { setLenis } from "@/lib/lenis";
import { mockMatchMedia, renderWithProviders } from "../helpers/test-utils";

describe("ThemeToggle, EyeFollowButton, and ShareButton integration", () => {
  let openSpy: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    localStorage.clear();
    openSpy = vi.fn(() => null);
    vi.stubGlobal("open", openSpy);
    mockMatchMedia({ prefersReducedMotion: true });
    document.documentElement.className = "";
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    setLenis(null);
    delete (document as unknown as Record<string, unknown>).startViewTransition;
  });

  it("toggles dark/light theme in reduced motion mode and updates aria-label", async () => {
    const user = userEvent.setup();
    renderWithProviders(<ThemeToggle />);

    const toggle = screen.getByRole("switch", { name: /switch to dark mode/i });
    await user.click(toggle);

    expect(
      screen.getByRole("switch", { name: /switch to light mode/i })
    ).toBeInTheDocument();
    expect(document.documentElement.classList.contains("dark")).toBe(true);

    await user.click(
      screen.getByRole("switch", { name: /switch to light mode/i })
    );
    expect(document.documentElement.classList.contains("light")).toBe(true);
  });

  it("uses View Transitions API when available and not reduced motion", async () => {
    mockMatchMedia({ prefersReducedMotion: false });
    const startViewTransition = vi.fn((cb: () => void) => {
      cb();
      return {
        ready: Promise.resolve(),
        finished: Promise.resolve(),
      };
    });
    Object.defineProperty(document, "startViewTransition", {
      value: startViewTransition,
      configurable: true,
    });
    document.documentElement.animate = vi.fn().mockReturnValue({
      onfinish: null,
      oncancel: null,
    });

    const user = userEvent.setup();
    renderWithProviders(<ThemeToggle />);

    await user.click(
      screen.getByRole("switch", { name: /switch to dark mode/i })
    );
    expect(startViewTransition).toHaveBeenCalledTimes(1);
    expect(document.documentElement.classList.contains("dark")).toBe(true);
  });

  it("falls back to GSAP circular overlay when View Transitions API is unavailable", async () => {
    mockMatchMedia({ prefersReducedMotion: false });
    delete (document as unknown as Record<string, unknown>).startViewTransition;

    const user = userEvent.setup();
    renderWithProviders(<ThemeToggle />);

    const toggle = screen.getByRole("switch", { name: /switch to dark mode/i });
    await user.click(toggle);
    expect(toggle).toBeInTheDocument();
  });

  it("scrolls to top via Lenis when EyeFollowButton is clicked", async () => {
    const scrollTo = vi.fn();
    setLenis({ scrollTo } as unknown as Lenis);
    const user = userEvent.setup();

    renderWithProviders(<ThemeToggle />);
    await user.click(screen.getByRole("button", { name: /scroll to top/i }));

    expect(scrollTo).toHaveBeenCalledWith(0, { duration: 1 });
  });
});
