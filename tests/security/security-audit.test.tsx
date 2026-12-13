import fs from "node:fs";
import path from "node:path";
import { describe, expect, it, vi, afterEach } from "vitest";
import { screen, waitFor } from "@testing-library/react";
import { portfolioData } from "@/data/portfolio";
import { ProjectModal } from "@/components/shared/ProjectModal";
import { Blog } from "@/sections/Blog";
import { createJsonResponse, renderWithProviders } from "../helpers/test-utils";

const ROOT = process.cwd();
const SRC_DIR = path.join(ROOT, "src");

function collectSourceFiles(dir: string): string[] {
  const entries = fs.readdirSync(dir, { withFileTypes: true });
  const files: string[] = [];
  for (const entry of entries) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      files.push(...collectSourceFiles(full));
    } else if (/\.(ts|tsx)$/.test(entry.name)) {
      files.push(full);
    }
  }
  return files;
}

describe("Frontend security & configuration audit", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("enforces required HTTP security headers in vercel.json", () => {
    const vercel = JSON.parse(
      fs.readFileSync(path.join(ROOT, "vercel.json"), "utf8")
    );
    const rootHeadersBlock = (vercel.headers ?? []).find(
      (h: { source: string }) => h.source === "/(.*)"
    );
    expect(rootHeadersBlock).toBeDefined();

    const headerMap = new Map<string, string>(
      (rootHeadersBlock.headers ?? []).map((h: { key: string; value: string }) => [
        h.key.toLowerCase(),
        h.value,
      ])
    );

    expect(headerMap.get("x-content-type-options")).toBe("nosniff");
    expect(headerMap.get("x-frame-options")).toBe("DENY");
    expect(headerMap.get("x-xss-protection")).toBe("1; mode=block");
    expect(headerMap.get("referrer-policy")).toBe(
      "strict-origin-when-cross-origin"
    );
  });

  it("contains zero dangerous DOM sinks (eval, innerHTML, dangerouslySetInnerHTML, document.write)", () => {
    const files = collectSourceFiles(SRC_DIR);
    expect(files.length).toBeGreaterThan(10);

    const dangerousPatterns = [
      /dangerouslySetInnerHTML/,
      /\beval\s*\(/,
      /\bnew\s+Function\s*\(/,
      /\.innerHTML\s*=/,
      /\.outerHTML\s*=/,
      /document\.write\s*\(/,
    ];

    for (const file of files) {
      const content = fs.readFileSync(file, "utf8");
      for (const pattern of dangerousPatterns) {
        expect(content, `${path.relative(ROOT, file)} matched ${pattern}`).not.toMatch(
          pattern
        );
      }
    }
  });

  it("contains zero hardcoded secrets, tokens, or private keys in src/ and index.html", () => {
    const files = [...collectSourceFiles(SRC_DIR), path.join(ROOT, "index.html")];
    const secretPatterns = [
      /ghp_[A-Za-z0-9]{20,}/,
      /github_pat_[A-Za-z0-9_]{20,}/,
      /sk-[A-Za-z0-9]{20,}/,
      /AKIA[0-9A-Z]{16}/,
      /-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----/,
    ];

    for (const file of files) {
      const content = fs.readFileSync(file, "utf8");
      for (const pattern of secretPatterns) {
        expect(content, `${path.relative(ROOT, file)} matched ${pattern}`).not.toMatch(
          pattern
        );
      }
    }
  });

  it("ensures every target=\"_blank\" link has rel=\"noopener\" or \"noreferrer\"", () => {
    const files = collectSourceFiles(SRC_DIR);
    const blankRegex = /<a\b[^>]*target=["']_blank["'][^>]*>/gs;

    for (const file of files) {
      const content = fs.readFileSync(file, "utf8");
      const matches = content.match(blankRegex) ?? [];
      for (const tag of matches) {
        expect(
          tag,
          `${path.relative(ROOT, file)} has _blank link without noopener/noreferrer: ${tag}`
        ).toMatch(/rel=["'][^"']*(noopener|noreferrer)[^"']*["']/);
      }
    }
  });

  it("ensures all portfolioData URLs reject javascript: or data: schemes", () => {
    const urls: string[] = [
      ...portfolioData.projects.flatMap((p) =>
        [p.link, p.githubUrl, p.liveUrl].filter(Boolean) as string[]
      ),
      ...portfolioData.experience.flatMap((e) => (e.link ? [e.link] : [])),
      ...portfolioData.socials.map((s) => s.href),
    ];

    for (const url of urls) {
      expect(url.toLowerCase()).not.toMatch(/^(javascript|data|vbscript):/);
    }
  });

  it("safely escapes XSS payloads rendered in ProjectModal and external Blog API responses", async () => {
    const xssTitle = `<img src=x onerror="alert(1)"> <script>window.__xss=true</script>`;
    renderWithProviders(
      <ProjectModal
        project={{
          id: "xss-test",
          name: xssTitle,
          description: "<script>alert('xss')</script>",
          link: "https://example.com",
          tags: ["<b>tag</b>"],
          highlights: ["<svg onload=alert(1)>"],
        }}
        onClose={vi.fn()}
      />
    );

    expect(await screen.findByText(xssTitle)).toBeInTheDocument();
    const injectedScripts = Array.from(document.querySelectorAll("script")).filter(
      (s) => s.textContent?.includes("__xss") || s.textContent?.includes("alert(")
    );
    expect(injectedScripts).toHaveLength(0);
    expect((window as unknown as Record<string, unknown>).__xss).toBeUndefined();

    // Also test untrusted external API JSON payload in Blog
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        createJsonResponse({
          data: {
            publication: {
              posts: {
                edges: [
                  {
                    node: {
                      id: "xss-post",
                      title: "<script>alert('blog')</script>Safe Title",
                      brief: "<img src=x onerror=alert(1)>",
                      slug: "safe-slug",
                      publishedAt: "2026-01-01T00:00:00.000Z",
                    },
                  },
                ],
              },
            },
          },
        })
      )
    );

    renderWithProviders(<Blog />);
    await waitFor(() => {
      expect(
        screen.getByText("<script>alert('blog')</script>Safe Title")
      ).toBeInTheDocument();
    });
    const blogInjectedScripts = Array.from(document.querySelectorAll("script")).filter(
      (s) => s.textContent?.includes("alert(")
    );
    expect(blogInjectedScripts).toHaveLength(0);
  });
});
