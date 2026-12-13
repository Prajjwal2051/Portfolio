import { describe, expect, it, vi, afterEach } from "vitest";
import { screen, waitFor } from "@testing-library/react";
import { Blog } from "@/sections/Blog";
import { createJsonResponse, renderWithProviders } from "../helpers/test-utils";

describe("Hashnode GraphQL API integration (Blog)", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("sends POST GraphQL query and renders up to 6 Hashnode posts", async () => {
    const posts = Array.from({ length: 7 }, (_, i) => ({
      node: {
        id: `post-${i + 1}`,
        title: `Engineering Post ${i + 1}`,
        brief: `Summary for post ${i + 1}`,
        slug: `engineering-post-${i + 1}`,
        publishedAt: "2026-01-15T00:00:00.000Z",
        readTimeInMinutes: 4 + i,
      },
    }));

    const fetchMock = vi.fn().mockResolvedValue(
      createJsonResponse({
        data: {
          publication: {
            posts: { edges: posts },
          },
        },
      })
    );
    vi.stubGlobal("fetch", fetchMock);

    renderWithProviders(<Blog />);

    await waitFor(() => {
      expect(screen.getByText("Engineering Post 1")).toBeInTheDocument();
    });

    expect(fetchMock).toHaveBeenCalledWith(
      "https://gql.hashnode.com",
      expect.objectContaining({
        method: "POST",
        headers: { "Content-Type": "application/json" },
      })
    );
    expect(screen.getByText("Engineering Post 6")).toBeInTheDocument();
    expect(screen.queryByText("Engineering Post 7")).not.toBeInTheDocument();
  });

  it("renders nothing when Hashnode API returns empty edges or HTTP error", async () => {
    const fetchMock = vi.fn().mockResolvedValue(createJsonResponse({}, 502));
    vi.stubGlobal("fetch", fetchMock);

    const { container } = renderWithProviders(<Blog />);
    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledTimes(1);
    });
    expect(container.querySelector("section#blog")).toBeNull();
    expect(screen.queryByText("writing")).not.toBeInTheDocument();
  });
});
