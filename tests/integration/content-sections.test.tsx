import { describe, expect, it, vi, beforeEach, afterEach } from "vitest";
import { screen, act } from "@testing-library/react";
import { MotionGlobalConfig } from "framer-motion";
import { About } from "@/sections/About";
import { Skills } from "@/sections/Skills";
import { Experience } from "@/sections/Experience";
import { Education } from "@/sections/Education";
import { GitHub } from "@/sections/GitHub";
import { VisitorCounter } from "@/components/shared/VisitorCounter";
import { LoadingScreen } from "@/components/shared/LoadingScreen";
import { SeasonalAmbient } from "@/components/shared/SeasonalAmbient";
import { portfolioData } from "@/data/portfolio";
import { createJsonResponse, mockMatchMedia, renderWithProviders } from "../helpers/test-utils";

vi.mock("react-github-calendar", () => ({
  GitHubCalendar: ({ username }: { username: string }) => (
    <div data-testid="github-calendar">Calendar:{username}</div>
  ),
}));

describe("Core portfolio content sections & VisitorCounter", () => {
  beforeEach(() => {
    sessionStorage.clear();
    localStorage.clear();
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it("renders About section narrative and likes/dislikes columns", () => {
    renderWithProviders(<About />);

    expect(screen.getByRole("heading", { name: "about" })).toBeInTheDocument();
    expect(screen.getByText(/bengaluru, india/i)).toBeInTheDocument();
    expect(screen.getByText("things i like")).toBeInTheDocument();
    expect(screen.getByText("things i don't like")).toBeInTheDocument();

    for (const like of portfolioData.likesAndDislikes!.likes) {
      expect(screen.getByText(like)).toBeInTheDocument();
    }
    for (const dislike of portfolioData.likesAndDislikes!.dislikes) {
      expect(screen.getByText(dislike)).toBeInTheDocument();
    }
  });

  it("renders Skills section with both LogoLoop rows containing all skills", () => {
    renderWithProviders(<Skills />);

    expect(screen.getByRole("heading", { name: "skills" })).toBeInTheDocument();
    expect(screen.getByLabelText("Skills row 1")).toBeInTheDocument();
    expect(screen.getByLabelText("Skills row 2")).toBeInTheDocument();

    for (const skill of portfolioData.skills) {
      expect(screen.getAllByText(skill.name).length).toBeGreaterThanOrEqual(1);
    }
  });

  it("renders Experience timeline entries, highlights, and tags", () => {
    renderWithProviders(<Experience />);

    expect(screen.getByRole("heading", { name: "experience" })).toBeInTheDocument();
    for (const exp of portfolioData.experience) {
      expect(screen.getByText(exp.role)).toBeInTheDocument();
      expect(screen.getByText(exp.period)).toBeInTheDocument();
    }
  });

  it("renders Education institutions, degrees, and periods", () => {
    renderWithProviders(<Education />);

    expect(screen.getByRole("heading", { name: "education" })).toBeInTheDocument();
    for (const edu of portfolioData.education) {
      expect(screen.getByText(edu.institution)).toBeInTheDocument();
      expect(screen.getByText(edu.degree)).toBeInTheDocument();
      expect(screen.getByText(edu.period)).toBeInTheDocument();
    }
  });

  it("increments VisitorCounter once per session and recovers from corrupted localStorage", () => {
    // Corrupted non-numeric localStorage should fall back to base (843) -> 844
    localStorage.setItem("pf_visitor_count", "not-a-number");
    const { unmount } = renderWithProviders(<VisitorCounter />);

    expect(screen.getByText("844")).toBeInTheDocument();
    expect(localStorage.getItem("pf_visitor_count")).toBe("844");
    expect(sessionStorage.getItem("pf_visited_session")).toBe("1");
    unmount();

    // Same session reload should NOT increment again
    renderWithProviders(<VisitorCounter />);
    expect(screen.getByText("844")).toBeInTheDocument();
  });

  it("handles storage errors gracefully in VisitorCounter", () => {
    vi.stubGlobal("sessionStorage", {
      getItem: () => {
        throw new Error("SecurityError");
      },
      setItem: () => {
        throw new Error("SecurityError");
      },
      clear: () => {},
      removeItem: () => {},
      key: () => null,
      length: 0,
    });

    renderWithProviders(<VisitorCounter />);
    expect(screen.getByText("843")).toBeInTheDocument();
    vi.unstubAllGlobals();
  });

  it("completes LoadingScreen progress and unmounts overlay", async () => {
    vi.useFakeTimers();
    MotionGlobalConfig.skipAnimations = true;
    renderWithProviders(<LoadingScreen />);

    expect(screen.getByText("loading...")).toBeInTheDocument();

    // Advance in steps so React commits setProgress -> setVisible(false) -> AnimatePresence exit
    for (let i = 0; i < 6; i++) {
      await act(async () => {
        await vi.advanceTimersByTimeAsync(500);
      });
    }
    expect(screen.queryByText("loading...")).not.toBeInTheDocument();
    MotionGlobalConfig.skipAnimations = false;
  });

  it("renders GitHub section and desktop viewport motion variants cleanly", async () => {
    mockMatchMedia({ isDesktop: true, prefersReducedMotion: false });
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(createJsonResponse([])));

    renderWithProviders(
      <>
        <GitHub />
        <About />
        <Skills />
        <Experience />
        <Education />
      </>
    );

    expect(screen.getByRole("heading", { name: "github" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "leetcode" })).toBeInTheDocument();
    expect(screen.getByTestId("github-calendar")).toBeInTheDocument();
    vi.unstubAllGlobals();
  });

  it("renders SeasonalAmbient petals in light mode and rain in dark mode", () => {
    const { container, unmount } = renderWithProviders(<SeasonalAmbient />);
    expect(container.querySelectorAll("[style*='petal-fall']").length).toBe(18);
    unmount();

    localStorage.setItem("theme", "dark");
    const darkRender = renderWithProviders(<SeasonalAmbient />);
    expect(darkRender.container.querySelectorAll("[style*='rain-fall']").length).toBe(38);
    localStorage.clear();
  });

  it("renders TypewriterText and GlitchText through timer cycles", async () => {
    vi.useFakeTimers();
    const { GlitchText } = await import("@/components/shared/GlitchText");
    const { TypewriterText } = await import("@/components/shared/TypewriterText");

    renderWithProviders(
      <>
        <GlitchText text="hi" />
        <TypewriterText words={["dev", "ops"]} speed={20} deleteSpeed={10} pauseTime={50} />
      </>
    );

    await act(async () => {
      await vi.advanceTimersByTimeAsync(1200);
    });
    expect(screen.getByText("hi")).toBeInTheDocument();
  });
});
