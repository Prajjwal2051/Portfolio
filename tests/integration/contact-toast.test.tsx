import { describe, expect, it, vi, beforeEach, afterEach } from "vitest";
import { screen, waitFor, act } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MotionGlobalConfig } from "framer-motion";
import { Contact } from "@/sections/Contact";
import { Toast } from "@/components/shared/Toast";
import { portfolioData } from "@/data/portfolio";
import { renderWithProviders } from "../helpers/test-utils";

describe("Contact section & Toast integration", () => {
  let openSpy: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    openSpy = vi.fn(() => null);
    vi.stubGlobal("open", openSpy);
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it("renders all social channels and copies email with Toast notification", async () => {
    const user = userEvent.setup();
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, "clipboard", {
      value: { writeText },
      configurable: true,
    });

    renderWithProviders(<Contact />);

    for (const s of portfolioData.socials) {
      expect(screen.getByText(s.label)).toBeInTheDocument();
    }

    await user.click(screen.getByRole("button", { name: /copy email/i }));
    expect(writeText).toHaveBeenCalledWith(portfolioData.email);

    await waitFor(() => {
      expect(screen.getByText("email copied to clipboard!")).toBeInTheDocument();
    });
  });

  it("shows fallback toast message when clipboard writeText rejects", async () => {
    const user = userEvent.setup();
    const writeText = vi.fn().mockRejectedValue(new Error("Permission denied"));
    Object.defineProperty(navigator, "clipboard", {
      value: { writeText },
      configurable: true,
    });

    renderWithProviders(<Contact />);

    await user.click(screen.getByRole("button", { name: /copy email/i }));
    await waitFor(() => {
      expect(screen.getByText("unable to copy email")).toBeInTheDocument();
    });
  });

  it("auto-hides Toast via onHide after 2200ms", async () => {
    vi.useFakeTimers();
    MotionGlobalConfig.skipAnimations = true;
    const onHide = vi.fn();

    const { rerender } = renderWithProviders(
      <Toast message="email copied to clipboard!" visible={true} onHide={onHide} />
    );
    expect(screen.getByText("email copied to clipboard!")).toBeInTheDocument();

    await act(async () => {
      await vi.advanceTimersByTimeAsync(2200);
    });
    expect(onHide).toHaveBeenCalledTimes(1);

    rerender(
      <Toast message="email copied to clipboard!" visible={false} onHide={onHide} />
    );
    await act(async () => {
      await vi.advanceTimersByTimeAsync(500);
    });
    expect(
      screen.queryByText("email copied to clipboard!")
    ).not.toBeInTheDocument();
    MotionGlobalConfig.skipAnimations = false;
  });

  it("opens mailto link with subject when 'send me an email' is clicked", async () => {
    const user = userEvent.setup();
    renderWithProviders(<Contact />);

    await user.click(screen.getByRole("button", { name: /send me an email/i }));
    expect(openSpy).toHaveBeenCalledWith(
      `mailto:${portfolioData.email}?subject=Hello`,
      "_blank",
      "noopener,noreferrer"
    );
  });
});
