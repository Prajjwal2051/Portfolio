import { test, expect, type Page } from "@playwright/test";

async function mockExternalApis(page: Page) {
  await page.route("https://api.github.com/**", async (route) => {
    const url = route.request().url();
    if (url.includes("/events")) {
      return route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify([
          {
            type: "PushEvent",
            repo: { name: "Prajjwal2051/Portfolio" },
            payload: {
              head: "1234567890abcdef",
              commits: [{ sha: "1234567", message: "test: add automated QA suite" }],
            },
          },
        ]),
      });
    }
    return route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify([
        {
          id: 1,
          name: "BuildItUp",
          html_url: "https://github.com/Prajjwal2051/BuildItUp",
          description: "Multiplayer browser-based IDE",
          stargazers_count: 25,
          forks_count: 5,
          language: "TypeScript",
        },
      ]),
    });
  });

  await page.route("https://github-contributions-api.jogruber.de/**", async (route) => {
    const today = new Date().toISOString().slice(0, 10);
    return route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        total: { lastYear: 420 },
        contributions: [
          { date: "2026-01-01", count: 2, level: 1 },
          { date: today, count: 5, level: 3 },
        ],
      }),
    });
  });

  await page.route("https://leetcode-api-faisalshohag.vercel.app/**", async (route) => {
    return route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        totalSolved: 150,
        totalQuestions: 3200,
        easySolved: 70,
        totalEasy: 800,
        mediumSolved: 65,
        totalMedium: 1600,
        hardSolved: 15,
        totalHard: 800,
        ranking: 50000,
        submissionCalendar: {},
      }),
    });
  });
}

test.describe("Portfolio E2E user journeys", () => {
  test.beforeEach(async ({ page }) => {
    await mockExternalApis(page);
    await page.addInitScript(() => {
      sessionStorage.setItem("portfolio_loaded", "1");
    });
  });

  test("loads portfolio cleanly with zero runtime errors and renders core sections", async ({
    page,
  }) => {
    const pageErrors: Error[] = [];
    page.on("pageerror", (err) => pageErrors.push(err));

    await page.goto("/");

    await expect(page).toHaveTitle(/Prajjwal Sahu/i);
    await expect(
      page.locator("section#hero:visible h1")
    ).toContainText("hello!");
    await expect(page.locator("section#about:visible")).toBeVisible();
    await expect(page.locator("section#projects:visible")).toBeVisible();
    await expect(page.locator("section#contact:visible")).toBeVisible();

    expect(pageErrors).toHaveLength(0);
  });

  test("toggles dark and light theme via ThemeToggle switch", async ({ page }) => {
    await page.goto("/");

    const switchBtn = page.getByRole("switch", {
      name: /switch to dark mode/i,
    });
    await expect(switchBtn).toBeVisible();
    await switchBtn.click();

    await expect(page.locator("html")).toHaveClass(/dark/);

    const lightSwitch = page.getByRole("switch", {
      name: /switch to light mode/i,
    });
    await lightSwitch.click();
    await expect(page.locator("html")).not.toHaveClass(/dark/);
  });

  test("switches project collections in RealFolder and opens/closes ProjectModal", async ({
    page,
  }) => {
    await page.goto("/");

    const projectsSection = page.locator("section#projects:visible");
    await projectsSection.scrollIntoViewIfNeeded();

    await expect(projectsSection.getByText("orbit code").first()).toBeVisible();

    await projectsSection
      .getByRole("button", { name: /choose systems & security collection/i })
      .click();
    await expect(projectsSection.getByText("chat-connect").first()).toBeVisible();

    await projectsSection.getByRole("button", { name: /details/i }).click();
    await expect(
      page.getByText(/architecture & highlights/i)
    ).toBeVisible();

    await page.keyboard.press("Escape");
    await expect(
      page.getByText(/architecture & highlights/i)
    ).toBeHidden();
  });

  test("copies email to clipboard and displays Toast notification", async ({
    page,
    context,
    browserName,
  }) => {
    if (browserName === "chromium") {
      await context.grantPermissions(["clipboard-read", "clipboard-write"]);
    }

    await page.goto("/");
    const contactSection = page.locator("section#contact:visible");
    await contactSection.scrollIntoViewIfNeeded();

    await contactSection.getByRole("button", { name: /copy email/i }).click();
    await expect(page.getByText("email copied to clipboard!")).toBeVisible();
  });

  test("navigates via Desktop Sidebar or MobileBottomNav depending on viewport", async ({
    page,
    isMobile,
  }) => {
    await page.goto("/");

    if (isMobile) {
      await expect(page.locator("section#contact:visible")).toBeAttached();
      const mobileNav = page.getByLabel("Mobile navigation");
      await expect(mobileNav).toBeVisible();
      await mobileNav.getByRole("button", { name: "contact" }).click();
      await expect(page.locator("section#contact:visible")).toBeInViewport();
    } else {
      await expect(page.locator("section#projects:visible")).toBeAttached();
      const mainNav = page.getByLabel("Main navigation");
      await expect(mainNav).toBeVisible();
      const projectsLink = mainNav.locator('a[href="#projects"]');
      await expect(projectsLink).toBeVisible();
      await projectsLink.click();
      await expect(page.locator("section#projects:visible")).toBeInViewport();
    }
  });

  test("displays 404 NotFound page for unknown routes and navigates back home", async ({
    page,
  }) => {
    await page.goto("/this-route-does-not-exist");

    await expect(page.getByRole("heading", { name: "404" })).toBeVisible();
    await page.getByRole("button", { name: /go back home/i }).click();

    await expect(page).toHaveURL(/\/$/);
    await expect(page.locator("section#hero:visible h1")).toContainText("hello!");
  });

  test("ensures all external _blank links in rendered DOM include noopener/noreferrer", async ({
    page,
  }) => {
    await page.goto("/");
    const unsafeCount = await page.evaluate(() => {
      const links = Array.from(
        document.querySelectorAll<HTMLAnchorElement>('a[target="_blank"]')
      );
      return links.filter((a) => {
        const rel = (a.getAttribute("rel") || "").toLowerCase();
        return !rel.includes("noopener") && !rel.includes("noreferrer");
      }).length;
    });

    expect(unsafeCount).toBe(0);
  });
});
