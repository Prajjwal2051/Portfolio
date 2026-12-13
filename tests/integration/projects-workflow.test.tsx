import { describe, expect, it, vi, beforeEach, afterEach } from "vitest";
import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type Lenis from "lenis";
import { Projects } from "@/sections/Projects";
import { setLenis } from "@/lib/lenis";
import { renderWithProviders } from "../helpers/test-utils";

describe("Projects, RealFolder, and ProjectModal workflow", () => {
  const stop = vi.fn();
  const start = vi.fn();

  beforeEach(() => {
    stop.mockClear();
    start.mockClear();
    setLenis({ stop, start, scrollTo: vi.fn() } as unknown as Lenis);
  });

  afterEach(() => {
    setLenis(null);
  });

  it("renders default Web Platforms collection summary and switches collections via folder dots", async () => {
    const user = userEvent.setup();
    renderWithProviders(<Projects />);

    expect(screen.getAllByText("orbit code").length).toBeGreaterThanOrEqual(1);

    // Switch to Systems & Security collection
    await user.click(
      screen.getByRole("button", { name: /choose systems & security collection/i })
    );
    expect(screen.getAllByText("chat-connect").length).toBeGreaterThanOrEqual(1);

    // Switch to IoT & Hardware collection
    await user.click(
      screen.getByRole("button", { name: /choose iot & hardware collection/i })
    );
    expect(screen.getAllByText("smart-dustbin").length).toBeGreaterThanOrEqual(1);
  });

  it("opens ProjectModal via details button, pauses Lenis, and closes via Escape and Close button", async () => {
    const user = userEvent.setup();
    renderWithProviders(<Projects />);

    await user.click(screen.getByRole("button", { name: /details/i }));

    expect(
      await screen.findByText(/architecture & highlights/i)
    ).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /visit live site/i })).toHaveAttribute(
      "href",
      "https://builditup.onrender.com/"
    );
    expect(screen.getByRole("link", { name: /view source code/i })).toHaveAttribute(
      "href",
      "https://github.com/Prajjwal2051/BuildItUp"
    );
    expect(stop).toHaveBeenCalledTimes(1);

    // Close via Escape key
    await user.keyboard("{Escape}");
    await waitFor(() => {
      expect(
        screen.queryByText(/architecture & highlights/i)
      ).not.toBeInTheDocument();
    });
    expect(start).toHaveBeenCalled();

    // Re-open and close via Close button
    await user.click(screen.getByRole("button", { name: /details/i }));
    expect(
      await screen.findByText(/architecture & highlights/i)
    ).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: /^close$/i }));
    await waitFor(() => {
      expect(
        screen.queryByText(/architecture & highlights/i)
      ).not.toBeInTheDocument();
    });
  });

  it("toggles folder flap open/closed state with aria-expanded", async () => {
    const user = userEvent.setup();
    renderWithProviders(<Projects />);

    const toggleBtn = screen.getByRole("button", {
      name: /close web platforms folder/i,
    });
    expect(toggleBtn).toHaveAttribute("aria-expanded", "true");

    await user.click(toggleBtn);
    expect(
      screen.getByRole("button", { name: /open web platforms folder/i })
    ).toHaveAttribute("aria-expanded", "false");
  });
});
