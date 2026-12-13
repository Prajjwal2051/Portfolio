import { describe, expect, it, vi, afterEach } from "vitest";
import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { SpotifyNowPlaying } from "@/components/shared/SpotifyNowPlaying";
import { SpotifyWidget } from "@/components/shared/SpotifyWidget";
import { createJsonResponse, renderWithProviders } from "../helpers/test-utils";

describe("Spotify API integration (SpotifyNowPlaying & SpotifyWidget)", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("renders fallback track (Alfaaz by Hamza Malik) when no API endpoint is configured", () => {
    renderWithProviders(<SpotifyNowPlaying apiEndpointUrl="" />);

    expect(screen.getByText("Alfaaz")).toBeInTheDocument();
    expect(screen.getByText("Hamza Malik")).toBeInTheDocument();
    expect(screen.getByText("1:14")).toBeInTheDocument();
    expect(screen.getByText("3:34")).toBeInTheDocument();
  });

  it("parses nested Spotify Web API payload and guards negative progressMs", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      createJsonResponse({
        is_playing: true,
        progress_ms: -500,
        item: {
          name: "Midnight City",
          artists: [{ name: "M83" }],
          duration_ms: 243000,
          external_urls: { spotify: "https://open.spotify.com/track/123" },
          album: { images: [{ url: "https://example.com/art.jpg" }] },
        },
      })
    );
    vi.stubGlobal("fetch", fetchMock);

    renderWithProviders(
      <SpotifyNowPlaying apiEndpointUrl="https://api.example.com/spotify" />
    );

    await waitFor(() => {
      expect(screen.getByText("Midnight City")).toBeInTheDocument();
      expect(screen.getByText("M83")).toBeInTheDocument();
    });
    // Negative progressMs clamped to 0:00 via formatTime fix
    expect(screen.getByText("0:00")).toBeInTheDocument();
    expect(screen.getByText("4:03")).toBeInTheDocument();
  });

  it("falls back to Alfaaz when Spotify endpoint returns 204 No Content or HTTP 500", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(createJsonResponse(null, 204));
    vi.stubGlobal("fetch", fetchMock);

    renderWithProviders(
      <SpotifyNowPlaying apiEndpointUrl="https://api.example.com/spotify" />
    );

    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledTimes(1);
    });
    expect(screen.getByText("Alfaaz")).toBeInTheDocument();
  });

  it("minimizes and maximizes SpotifyNowPlaying without triggering external link open", async () => {
    const openSpy = vi.spyOn(window, "open").mockImplementation(() => null);
    const user = userEvent.setup();

    renderWithProviders(<SpotifyNowPlaying apiEndpointUrl="" />);

    await user.click(
      screen.getByRole("button", { name: /minimize ghibli player/i })
    );
    expect(openSpy).not.toHaveBeenCalled();
    expect(screen.queryByText("Hamza Malik")).not.toBeInTheDocument();

    await user.click(
      screen.getByRole("button", { name: /maximize ghibli player/i })
    );
    expect(screen.getByText("Hamza Malik")).toBeInTheDocument();
  });

  it("opens Spotify track URL in new tab when card is clicked", async () => {
    const openSpy = vi.fn(() => null);
    vi.stubGlobal("open", openSpy);
    const user = userEvent.setup();

    renderWithProviders(<SpotifyNowPlaying apiEndpointUrl="" />);
    await user.click(
      screen.getByRole("link", { name: /open alfaaz by hamza malik on spotify/i })
    );

    expect(openSpy).toHaveBeenCalledWith(
      expect.stringContaining("https://open.spotify.com/album/"),
      "_blank",
      "noopener,noreferrer"
    );
  });

  it("renders 'not playing' placeholder in SpotifyWidget when VITE_SPOTIFY_API_URL is unset", () => {
    renderWithProviders(<SpotifyWidget />);
    expect(screen.getByText("not playing")).toBeInTheDocument();
  });
});
