import fs from "node:fs";
import path from "node:path";
import { renderDashboardReport } from "./dashboard-formatter.mjs";

const CATEGORY_MAP = [
  { match: /[/\\]tests[/\\]unit[/\\]/, label: "Unit Tests" },
  { match: /[/\\]tests[/\\]integration[/\\]/, label: "Integration Tests" },
  { match: /[/\\]tests[/\\]api[/\\]/, label: "API Tests" },
  { match: /[/\\]tests[/\\]security[/\\]/, label: "Security Tests" },
];

function classifyModule(moduleId) {
  for (const entry of CATEGORY_MAP) {
    if (entry.match.test(moduleId)) return entry.label;
  }
  return "Other Tests";
}

function summarizeError(err) {
  if (!err) return "Test assertion failed";
  const msg = String(err.message || err.stack || err).split("\n")[0].trim();
  return msg.length > 140 ? `${msg.slice(0, 137)}...` : msg;
}

export default class VitestDashboardReporter {
  constructor() {
    this.startTime = Date.now();
    this.ctx = null;
    this.pendingSummary = null;
  }

  onInit(ctx) {
    this.ctx = ctx;
    this.startTime = Date.now();
  }

  onTestRunStart() {
    this.startTime = Date.now();
    this.pendingSummary = null;
  }

  collectSummary(testModules, unhandledErrors) {
    const categoriesMap = new Map();
    const failures = [];
    let total = 0;
    let passed = 0;
    let failed = 0;
    let skipped = 0;

    for (const mod of testModules) {
      const catLabel = classifyModule(mod.moduleId || "");
      if (!categoriesMap.has(catLabel)) {
        categoriesMap.set(catLabel, {
          label: catLabel,
          total: 0,
          passed: 0,
          failed: 0,
          skipped: 0,
        });
      }
      const cat = categoriesMap.get(catLabel);

      // Module-level execution error before tests could run
      const modErrors = typeof mod.errors === "function" ? mod.errors() : [];
      if (modErrors.length > 0 && Array.from(mod.children.allTests()).length === 0) {
        total += 1;
        failed += 1;
        cat.total += 1;
        cat.failed += 1;
        failures.push({
          name: path.relative(process.cwd(), mod.moduleId || "unknown"),
          error: summarizeError(modErrors[0]),
        });
        continue;
      }

      for (const testCase of mod.children.allTests()) {
        const result = testCase.result();
        const state = result?.state ?? "pending";
        total += 1;
        cat.total += 1;

        if (state === "passed") {
          passed += 1;
          cat.passed += 1;
        } else if (state === "failed") {
          failed += 1;
          cat.failed += 1;
          const err = result?.errors?.[0];
          failures.push({
            name: testCase.fullName || testCase.name,
            error: summarizeError(err),
          });
        } else {
          skipped += 1;
          cat.skipped += 1;
        }
      }
    }

    for (const err of unhandledErrors ?? []) {
      failed += 1;
      total += 1;
      failures.push({
        name: "Unhandled Runner Error",
        error: summarizeError(err),
      });
    }

    const orderedLabels = [
      "Unit Tests",
      "Integration Tests",
      "API Tests",
      "Security Tests",
      "Other Tests",
    ];
    const categories = orderedLabels
      .filter((l) => categoriesMap.has(l))
      .map((l) => categoriesMap.get(l));

    let projectName = "portfolio";
    try {
      const pkg = JSON.parse(
        fs.readFileSync(path.join(process.cwd(), "package.json"), "utf8")
      );
      if (pkg?.name) projectName = pkg.name;
    } catch {
      // fallback
    }

    return {
      project: projectName,
      environment: process.env.NODE_ENV || "Test",
      date: new Date(),
      total,
      passed,
      failed,
      skipped,
      categories,
      failures,
      durationMs: Date.now() - this.startTime,
      isGitHook: process.env.GIT_HOOK_PRE_PUSH === "1",
    };
  }

  onTestRunEnd(testModules, unhandledErrors) {
    if (process.env.DASHBOARD_SKIP === "1") return;
    const summary = this.collectSummary(testModules, unhandledErrors);
    const coverageEnabled = Boolean(this.ctx?.config?.coverage?.enabled);

    if (coverageEnabled) {
      this.pendingSummary = summary;
      return;
    }

    process.stdout.write(renderDashboardReport(summary));
  }

  onCoverage(coverageMap) {
    if (process.env.DASHBOARD_SKIP === "1") return;
    const summary = this.pendingSummary;
    if (!summary) return;

    let coverage = null;
    try {
      if (coverageMap && typeof coverageMap.getCoverageSummary === "function") {
        const data = coverageMap.getCoverageSummary();
        coverage = {
          statements: data.statements?.pct ?? 0,
          branches: data.branches?.pct ?? 0,
          functions: data.functions?.pct ?? 0,
          lines: data.lines?.pct ?? 0,
        };
      }
    } catch {
      coverage = null;
    }

    summary.coverage = coverage;
    summary.durationMs = Date.now() - this.startTime;
    process.stdout.write(renderDashboardReport(summary));
    this.pendingSummary = null;
  }
}
