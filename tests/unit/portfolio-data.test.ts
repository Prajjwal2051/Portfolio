import { describe, expect, it } from "vitest";
import { portfolioData } from "@/data/portfolio";
import type { SectionId } from "@/types";

const VALID_SECTIONS: SectionId[] = [
  "hero",
  "about",
  "skills",
  "github",
  "experience",
  "projects",
  "education",
  "contact",
];

describe("portfolioData integrity", () => {
  it("contains required personal metadata and valid contact details", () => {
    expect(portfolioData.name.trim().length).toBeGreaterThan(0);
    expect(portfolioData.initials.trim().length).toBeGreaterThan(0);
    expect(portfolioData.email).toMatch(/^[^\s@]+@[^\s@]+\.[^\s@]+$/);
    expect(portfolioData.phone).toMatch(/^\d{10}$/);
    expect(portfolioData.bioHighlights.length).toBeGreaterThanOrEqual(1);
    for (const h of portfolioData.bioHighlights) {
      expect(["pink", "yellow", "blue"]).toContain(h.color);
    }
  });

  it("has unique IDs across projects, experience, and education", () => {
    const projectIds = portfolioData.projects.map((p) => p.id);
    const expIds = portfolioData.experience.map((e) => e.id);
    const eduIds = portfolioData.education.map((e) => e.id);

    expect(new Set(projectIds).size).toBe(projectIds.length);
    expect(new Set(expIds).size).toBe(expIds.length);
    expect(new Set(eduIds).size).toBe(eduIds.length);
  });

  it("validates every project has name, description, tags, and safe links", () => {
    expect(portfolioData.projects.length).toBeGreaterThan(0);
    for (const project of portfolioData.projects) {
      expect(project.name.trim().length).toBeGreaterThan(0);
      expect(project.description.trim().length).toBeGreaterThan(0);
      expect(project.tags.length).toBeGreaterThan(0);
      expect(project.link).toMatch(/^https:\/\//);
      if (project.githubUrl) expect(project.githubUrl).toMatch(/^https:\/\//);
      if (project.liveUrl) expect(project.liveUrl).toMatch(/^https:\/\//);
    }
  });

  it("maps all navItems to valid SectionId anchors", () => {
    expect(portfolioData.navItems.length).toBeGreaterThan(0);
    for (const item of portfolioData.navItems) {
      expect(item.href.startsWith("#")).toBe(true);
      const id = item.href.slice(1) as SectionId;
      expect(VALID_SECTIONS).toContain(id);
    }
  });

  it("contains categorized skills and valid social links", () => {
    const validCategories = new Set(["frontend", "backend", "languages", "tools"]);
    for (const skill of portfolioData.skills) {
      expect(skill.name.trim().length).toBeGreaterThan(0);
      expect(validCategories.has(skill.category)).toBe(true);
    }

    for (const social of portfolioData.socials) {
      expect(social.label.trim().length).toBeGreaterThan(0);
      expect(social.href).toMatch(/^(https:\/\/|mailto:|tel:)/);
      expect(social.icon).toBeDefined();
    }
  });
});
