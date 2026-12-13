import { describe, expect, it, vi, afterEach } from "vitest";
import { screen, waitFor } from "@testing-library/react";
import { LeetCodeStats } from "@/components/shared/LeetCodeStats";
import { createJsonResponse, renderWithProviders } from "../helpers/test-utils";

describe("LeetCode API integration (LeetCodeStats)", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("renders solved stats, rank, profile link, and UTC heatmap from primary endpoint", async () => {
    const now = new Date();
    const todayUtcSeconds = Math.floor(
      Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()) / 1000
    ).toString();

    const fetchMock = vi.fn().mockResolvedValueOnce(
      createJsonResponse({
        totalSolved: 185,
        totalQuestions: 3200,
        easySolved: 90,
        totalEasy: 800,
        mediumSolved: 80,
        totalMedium: 1600,
        hardSolved: 15,
        totalHard: 800,
        ranking: 42150,
        submissionCalendar: {
          [todayUtcSeconds]: 4,
        },
      })
    );

    vi.stubGlobal("fetch", fetchMock);
    renderWithProviders(
      <LeetCodeStats
        username="prajjwal25"
        profileUrl="https://leetcode.com/u/prajjwal25/"
      />
    );

    await waitFor(() => {
      expect(screen.getByText("185")).toBeInTheDocument();
    });
    expect(screen.getByText(/\/3200 solved/i)).toBeInTheDocument();
    expect(screen.getByText("90 easy")).toBeInTheDocument();
    expect(screen.getByText("80 medium")).toBeInTheDocument();
    expect(screen.getByText("15 hard")).toBeInTheDocument();
    expect(screen.getByText(/rank #42,150/i)).toBeInTheDocument();

    const profileLink = screen.getByRole("link", { name: /view profile/i });
    expect(profileLink).toHaveAttribute("href", "https://leetcode.com/u/prajjwal25/");
    expect(profileLink).toHaveAttribute("rel", "noreferrer");

    // Verify today's UTC submission count is reflected in heatmap tooltip
    expect(screen.getByTitle(/4 submissions/i)).toBeInTheDocument();
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(fetchMock.mock.calls[0]![0]).toContain(
      "leetcode-api-faisalshohag.vercel.app/prajjwal25"
    );
  });

  it("falls back to secondary LeetCode API endpoint when primary returns HTTP 500", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(createJsonResponse({ error: "Upstream error" }, 500))
      .mockResolvedValueOnce(
        createJsonResponse({
          totalSolved: 210,
          totalQuestions: 3300,
          easySolved: 100,
          totalEasy: 800,
          mediumSolved: 90,
          totalMedium: 1600,
          hardSolved: 20,
          totalHard: 900,
          ranking: 31000,
          submissionCalendar: {},
        })
      );

    vi.stubGlobal("fetch", fetchMock);
    renderWithProviders(
      <LeetCodeStats
        username="prajjwal25"
        profileUrl="https://leetcode.com/u/prajjwal25/"
      />
    );

    await waitFor(() => {
      expect(screen.getByText("210")).toBeInTheDocument();
    });
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(fetchMock.mock.calls[1]![0]).toContain(
      "alfa-leetcode-api.onrender.com/userProfile/prajjwal25"
    );
  });

  it("renders nothing when all endpoints fail or return invalid non-numeric schema", async () => {
    const fetchMock = vi
      .fn()
      .mockRejectedValueOnce(new Error("Network error"))
      .mockResolvedValueOnce(createJsonResponse({ status: "error", totalSolved: "invalid" }));

    vi.stubGlobal("fetch", fetchMock);
    const { container } = renderWithProviders(
      <LeetCodeStats
        username="prajjwal25"
        profileUrl="https://leetcode.com/u/prajjwal25/"
      />
    );

    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledTimes(2);
    });
    expect(container.querySelector("[class*='space-y']")).toBeNull();
    expect(screen.queryByText(/solved/i)).not.toBeInTheDocument();
  });
});
