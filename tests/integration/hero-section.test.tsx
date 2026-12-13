import { describe, expect, it, vi, beforeEach, afterEach } from "vitest";
import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import confetti from "canvas-confetti";
import { Hero } from "@/sections/Hero";
import { portfolioData } from "@/data/portfolio";
import { renderWithProviders } from "../helpers/test-utils";

vi.mock("canvas-confetti", () => ({
  default: vi.fn(),
}));

describe("Hero section integration", () => {
  let openSpy: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    openSpy = vi.fn(() => null);
    vi.stubGlobal("open", openSpy);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    document.body.innerHTML = "";
  });

  it("renders introduction, bio highlights, and action CTAs", () => {
    renderWithProviders(<Hero />);

    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("hello!");
    expect(screen.getByText(portfolioData.name.toLowerCase())).toBeInTheDocument();
    for (const h of portfolioData.bioHighlights) {
      expect(screen.getByText(h.text)).toBeInTheDocument();
    }
    expect(screen.getByRole("button", { name: /hire me/i })).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: /download resume/i })
    ).toBeInTheDocument();
  });

  it("fires confetti and scrolls to #contact when 'hire me' is clicked", async () => {
    const user = userEvent.setup();
    const contactEl = document.createElement("section");
    contactEl.id = "contact";
    contactEl.scrollIntoView = vi.fn();
    document.body.appendChild(contactEl);

    renderWithProviders(<Hero />);
    await user.click(screen.getByRole("button", { name: /hire me/i }));

    expect(confetti).toHaveBeenCalledWith(
      expect.objectContaining({
        particleCount: 160,
        spread: 70,
      })
    );
    expect(contactEl.scrollIntoView).toHaveBeenCalledWith({
      behavior: "smooth",
      block: "start",
    });
  });

  it("opens resume PDF in a new tab with noopener,noreferrer when 'download resume' is clicked", async () => {
    const user = userEvent.setup();
    renderWithProviders(<Hero />);

    await user.click(screen.getByRole("button", { name: /download resume/i }));

    expect(openSpy).toHaveBeenCalledWith(
      "/resume/PrajjwalSahuResume.pdf",
      "_blank",
      "noopener,noreferrer"
    );
  });
});
