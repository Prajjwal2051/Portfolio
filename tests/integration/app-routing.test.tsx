import { describe, expect, it, vi, beforeEach } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Routes, Route } from "react-router-dom";
import App from "@/App";
import { NotFound } from "@/sections/NotFound";
import { createJsonResponse } from "../helpers/test-utils";

vi.mock("@vercel/analytics/react", () => ({
  Analytics: () => null,
}));

vi.mock("canvas-confetti", () => ({
  default: vi.fn(),
}));

vi.mock("react-github-calendar", () => ({
  GitHubCalendar: ({ username }: { username: string }) => (
    <div data-testid="github-calendar">Calendar:{username}</div>
  ),
}));

describe("App routing and session loading", () => {
  beforeEach(() => {
    sessionStorage.clear();
    localStorage.clear();
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(createJsonResponse([]))
    );
  });

  it("shows LoadingScreen on first visit and sets portfolio_loaded in sessionStorage", async () => {
    render(
      <MemoryRouter initialEntries={["/"]}>
        <Routes>
          <Route path="/" element={<App />} />
          <Route path="*" element={<NotFound />} />
        </Routes>
      </MemoryRouter>
    );

    expect(sessionStorage.getItem("portfolio_loaded")).toBe("1");
    expect(screen.getByText("loading...")).toBeInTheDocument();
    await waitFor(() => {
      expect(screen.getAllByText("hello!").length).toBeGreaterThan(0);
    });
  });

  it("skips LoadingScreen when portfolio_loaded is already present in sessionStorage", async () => {
    sessionStorage.setItem("portfolio_loaded", "1");

    render(
      <MemoryRouter initialEntries={["/"]}>
        <Routes>
          <Route path="/" element={<App />} />
          <Route path="*" element={<NotFound />} />
        </Routes>
      </MemoryRouter>
    );

    expect(screen.queryByText("loading...")).not.toBeInTheDocument();
    await waitFor(() => {
      expect(screen.getAllByText(/prajjwal sahu/i).length).toBeGreaterThan(0);
    });
  });

  it("renders 404 NotFound page on unknown routes and navigates back home", async () => {
    sessionStorage.setItem("portfolio_loaded", "1");
    const user = userEvent.setup();

    render(
      <MemoryRouter initialEntries={["/missing-page"]}>
        <Routes>
          <Route path="/" element={<App />} />
          <Route path="*" element={<NotFound />} />
        </Routes>
      </MemoryRouter>
    );

    expect(screen.getByRole("heading", { name: "404" })).toBeInTheDocument();
    expect(
      screen.getByText(/this page has vanished into thin air/i)
    ).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: /go back home/i }));

    await waitFor(() => {
      expect(screen.getAllByText("hello!").length).toBeGreaterThan(0);
    });
  });
});
