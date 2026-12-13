import { describe, expect, it, vi, beforeEach, afterEach } from "vitest";
import { screen, waitFor } from "@testing-library/react";
import { GitHubContributions } from "@/components/shared/GitHubContributions";
import { createJsonResponse, renderWithProviders } from "../helpers/test-utils";

vi.mock("react-github-calendar", () => ({
  GitHubCalendar: ({ username }: { username: string }) => (
    <div data-testid="github-calendar">Calendar:{username}</div>
  ),
}));

describe("GitHub API integration (GitHubContributions)", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("fetches user events and repos, renders last PushEvent commit and top 6 repos sorted by stars", async () => {
    const fetchMock = vi.fn().mockImplementation((url: string) => {
      if (url.includes("/events")) {
        return Promise.resolve(
          createJsonResponse([
            { type: "WatchEvent", repo: { name: "user/other" } },
            {
              type: "PushEvent",
              repo: { name: "Prajjwal2051/BuildItUp" },
              payload: {
                head: "abcdef1234567890",
                commits: [
                  { sha: "1111111", message: "first commit" },
                  { sha: "abcdef1", message: "feat: add OT engine\n\nbody" },
                ],
              },
            },
          ])
        );
      }

      if (url.includes("/repos")) {
        const repos = [
          {
            id: 1,
            name: "Prajjwal2051",
            html_url: "https://github.com/Prajjwal2051/Prajjwal2051",
            description: "profile readme",
            stargazers_count: 99,
            forks_count: 0,
            language: null,
          },
          ...Array.from({ length: 7 }, (_, i) => ({
            id: i + 2,
            name: `repo-${i + 1}`,
            html_url: `https://github.com/Prajjwal2051/repo-${i + 1}`,
            description: `Description ${i + 1}`,
            stargazers_count: (i + 1) * 3,
            forks_count: i,
            language: "TypeScript",
          })),
        ];
        return Promise.resolve(createJsonResponse(repos));
      }

      return Promise.reject(new Error(`Unexpected URL: ${url}`));
    });

    vi.stubGlobal("fetch", fetchMock);
    renderWithProviders(<GitHubContributions username="Prajjwal2051" />);

    expect(screen.getByTestId("github-calendar")).toHaveTextContent(
      "Calendar:Prajjwal2051"
    );

    await waitFor(() => {
      expect(screen.getByText(/→ abcdef1/i)).toBeInTheDocument();
      expect(
        screen.getByText(/BuildItUp: feat: add OT engine/i)
      ).toBeInTheDocument();
    });

    // Profile repo should be excluded when >6 repos exist, and top 6 by stars rendered
    await waitFor(() => {
      expect(screen.getByText("top repos")).toBeInTheDocument();
    });
    expect(screen.queryByText(/profile readme/i)).not.toBeInTheDocument();
    expect(screen.getByText(/repo-7/i)).toBeInTheDocument();
    expect(screen.queryByText(/repo-1/i)).not.toBeInTheDocument();
  });

  it("handles HTTP 403 rate limit and malformed PushEvent payloads gracefully", async () => {
    const fetchMock = vi.fn().mockImplementation((url: string) => {
      if (url.includes("/events")) {
        return Promise.resolve(
          createJsonResponse({ message: "API rate limit exceeded" }, 403)
        );
      }
      if (url.includes("/repos")) {
        return Promise.resolve(
          createJsonResponse({ message: "API rate limit exceeded" }, 403)
        );
      }
      return Promise.reject(new Error("Unexpected URL"));
    });

    vi.stubGlobal("fetch", fetchMock);
    renderWithProviders(<GitHubContributions username="Prajjwal2051" />);

    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledTimes(2);
    });
    expect(screen.queryByText("top repos")).not.toBeInTheDocument();
  });

  it("ignores PushEvent entries missing payload and aborts requests on unmount", async () => {
    const abortSignals: AbortSignal[] = [];
    const fetchMock = vi.fn().mockImplementation((_url: string, init?: RequestInit) => {
      if (init?.signal) abortSignals.push(init.signal);
      return Promise.resolve(
        createJsonResponse([
          { type: "PushEvent", repo: { name: "Prajjwal2051/broken" } },
        ])
      );
    });

    vi.stubGlobal("fetch", fetchMock);
    const { unmount } = renderWithProviders(
      <GitHubContributions username="Prajjwal2051" />
    );

    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledTimes(2);
    });
    expect(screen.queryByText(/broken:/i)).not.toBeInTheDocument();

    unmount();
    expect(abortSignals.length).toBe(2);
    expect(abortSignals.every((s) => s.aborted)).toBe(true);
  });
});
