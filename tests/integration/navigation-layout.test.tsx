import { describe, expect, it, vi, beforeEach, afterEach } from "vitest";
import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type Lenis from "lenis";
import { Layout } from "@/components/layout/Layout";
import { setLenis, getLenis } from "@/lib/lenis";
import { portfolioData } from "@/data/portfolio";
import { renderWithProviders } from "../helpers/test-utils";

vi.mock("lenis", () => {
  return {
    default: class MockLenis {
      on = vi.fn();
      raf = vi.fn();
      destroy = vi.fn();
      scrollTo = vi.fn();
      stop = vi.fn();
      start = vi.fn();
    },
  };
});

describe("Layout, Sidebar, and MobileBottomNav integration", () => {
  beforeEach(() => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("offline")));
  });

  afterEach(() => {
    setLenis(null);
    document.body.innerHTML = "";
  });

  it("renders CoverHeader, Sidebar navigation items, MobileBottomNav, and registers Lenis", () => {
    renderWithProviders(
      <Layout>
        <section id="hero">Hero Content</section>
        <section id="about">About Content</section>
        <section id="contact">Contact Content</section>
      </Layout>
    );

    expect(getLenis()).not.toBeNull();
    expect(screen.getAllByAltText("Cover").length).toBeGreaterThanOrEqual(1);
    expect(screen.getByLabelText("Main navigation")).toBeInTheDocument();
    expect(screen.getByLabelText("Mobile navigation")).toBeInTheDocument();

    for (const item of portfolioData.navItems) {
      expect(
        screen.getAllByText(item.label).length
      ).toBeGreaterThanOrEqual(1);
    }
  });

  it("scrolls to target section when Sidebar nav link is clicked", async () => {
    const user = userEvent.setup();
    renderWithProviders(
      <Layout>
        <section id="hero">Hero</section>
        <section id="about">About</section>
      </Layout>
    );

    const lenis = getLenis() as unknown as Lenis & { scrollTo: ReturnType<typeof vi.fn> };
    const aboutLinks = screen.getAllByRole("link", { name: /about/i });
    await user.click(aboutLinks[0]!);

    expect(lenis.scrollTo).toHaveBeenCalled();
  });

  it("scrolls to top when Sidebar initials button is clicked", async () => {
    const user = userEvent.setup();
    renderWithProviders(
      <Layout>
        <section id="hero">Hero</section>
      </Layout>
    );

    const lenis = getLenis() as unknown as Lenis & { scrollTo: ReturnType<typeof vi.fn> };
    const goTopBtn = screen.getByRole("button", { name: /go to top/i });
    await user.click(goTopBtn);

    expect(lenis.scrollTo).toHaveBeenCalled();
  });
});
