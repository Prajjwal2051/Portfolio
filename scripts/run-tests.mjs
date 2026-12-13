import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { renderDashboardReport } from "./dashboard-formatter.mjs";

const args = new Set(process.argv.slice(2));
const mode = args.has("--mode=pre-push")
  ? "pre-push"
  : args.has("--mode=e2e")
  ? "e2e"
  : "all";

const cwd = process.cwd();
const tmpDir = path.join(cwd, ".test-tmp");
fs.mkdirSync(tmpDir, { recursive: true });

const vitestJsonPath = path.join(tmpDir, "vitest-results.json");
const pwJsonPath = path.join(tmpDir, "playwright-results.json");
const coverageSummaryPath = path.join(cwd, "coverage", "coverage-summary.json");

function readProjectName() {
  try {
    const pkg = JSON.parse(
      fs.readFileSync(path.join(cwd, "package.json"), "utf8")
    );
    return pkg.name || "portfolio";
  } catch {
    return "portfolio";
  }
}

function runStep(name, cmd, cmdArgs, extraEnv = {}) {
  const start = Date.now();
  const res = spawnSync(cmd, cmdArgs, {
    cwd,
    stdio: "inherit",
    env: { ...process.env, ...extraEnv },
  });
  return {
    name,
    passed: res.status === 0,
    durationMs: Date.now() - start,
    status: res.status ?? 1,
  };
}

function classifyVitestFile(filePath) {
  if (/[/\\]tests[/\\]unit[/\\]/.test(filePath)) return "Unit Tests";
  if (/[/\\]tests[/\\]integration[/\\]/.test(filePath)) return "Integration Tests";
  if (/[/\\]tests[/\\]api[/\\]/.test(filePath)) return "API Tests";
  if (/[/\\]tests[/\\]security[/\\]/.test(filePath)) return "Security Tests";
  return "Other Tests";
}

function parseVitestJson() {
  if (!fs.existsSync(vitestJsonPath)) {
    return { categories: [], failures: [], total: 0, passed: 0, failed: 0, skipped: 0 };
  }
  const raw = JSON.parse(fs.readFileSync(vitestJsonPath, "utf8"));
  const catMap = new Map();
  const failures = [];
  let total = 0;
  let passed = 0;
  let failed = 0;
  let skipped = 0;

  for (const suite of raw.testResults ?? []) {
    const label = classifyVitestFile(suite.name || "");
    if (!catMap.has(label)) {
      catMap.set(label, { label, total: 0, passed: 0, failed: 0, skipped: 0 });
    }
    const cat = catMap.get(label);

    const assertions = suite.assertionResults ?? [];
    if (suite.status === "failed" && assertions.length === 0) {
      total += 1;
      failed += 1;
      cat.total += 1;
      cat.failed += 1;
      failures.push({
        name: path.relative(cwd, suite.name || "Unknown Suite"),
        error: String(suite.message || "Suite failed to load").split("\n")[0].slice(0, 140),
      });
      continue;
    }

    for (const t of assertions) {
      total += 1;
      cat.total += 1;
      if (t.status === "passed") {
        passed += 1;
        cat.passed += 1;
      } else if (t.status === "failed") {
        failed += 1;
        cat.failed += 1;
        const msg = String(t.failureMessages?.[0] || "Assertion failed")
          .split("\n")[0]
          .trim();
        failures.push({
          name: t.fullName || t.title,
          error: msg.length > 140 ? `${msg.slice(0, 137)}...` : msg,
        });
      } else {
        skipped += 1;
        cat.skipped += 1;
      }
    }
  }

  const order = ["Unit Tests", "Integration Tests", "API Tests", "Security Tests", "Other Tests"];
  const categories = order.filter((l) => catMap.has(l)).map((l) => catMap.get(l));

  return { categories, failures, total, passed, failed, skipped };
}

function parsePlaywrightJson() {
  if (!fs.existsSync(pwJsonPath)) {
    return { category: null, failures: [], total: 0, passed: 0, failed: 0, skipped: 0 };
  }
  const raw = JSON.parse(fs.readFileSync(pwJsonPath, "utf8"));
  let total = 0;
  let passed = 0;
  let failed = 0;
  let skipped = 0;
  const failures = [];

  function walkSuites(suites, prefix = []) {
    for (const suite of suites ?? []) {
      const nextPrefix = suite.title ? [...prefix, suite.title] : prefix;
      for (const spec of suite.specs ?? []) {
        for (const test of spec.tests ?? []) {
          total += 1;
          const results = test.results ?? [];
          const lastResult = results[results.length - 1];
          const status = test.status || lastResult?.status || "skipped";
          if (status === "expected" || status === "passed") {
            passed += 1;
          } else if (status === "skipped" || status === "pending") {
            skipped += 1;
          } else {
            failed += 1;
            const err = lastResult?.error?.message || "Playwright E2E failure";
            const shortErr = String(err).split("\n")[0].trim();
            failures.push({
              name: [...nextPrefix, spec.title, test.projectName].filter(Boolean).join(" > "),
              error: shortErr.length > 140 ? `${shortErr.slice(0, 137)}...` : shortErr,
            });
          }
        }
      }
      walkSuites(suite.suites, nextPrefix);
    }
  }

  walkSuites(raw.suites);
  return {
    category: { label: "E2E Tests", total, passed, failed, skipped },
    failures,
    total,
    passed,
    failed,
    skipped,
  };
}

function readCoverage() {
  if (!fs.existsSync(coverageSummaryPath)) return null;
  try {
    const json = JSON.parse(fs.readFileSync(coverageSummaryPath, "utf8"));
    const total = json.total;
    if (!total) return null;
    return {
      statements: total.statements?.pct ?? 0,
      branches: total.branches?.pct ?? 0,
      functions: total.functions?.pct ?? 0,
      lines: total.lines?.pct ?? 0,
    };
  } catch {
    return null;
  }
}

function cleanup() {
  try {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  } catch {
    // ignore
  }
}

const overallStart = Date.now();
const checks = [];
let vitestData = { categories: [], failures: [], total: 0, passed: 0, failed: 0, skipped: 0 };
let e2eData = { category: null, failures: [], total: 0, passed: 0, failed: 0, skipped: 0 };
let coverageData = null;

try {
  if (mode === "e2e") {
    const buildRes = runStep("Build", "npm", ["run", "build"]);
    checks.push({
      name: "Production Build",
      passed: buildRes.passed,
      detail: `${(buildRes.durationMs / 1000).toFixed(2)}s`,
    });
    if (buildRes.passed) {
      const e2eRes = runStep(
        "E2E",
        "npx",
        ["playwright", "test"],
        { PW_JSON_OUTPUT: pwJsonPath }
      );
      e2eData = parsePlaywrightJson();
      checks.push({
        name: "E2E Suite",
        passed: e2eRes.passed,
        detail: `${(e2eRes.durationMs / 1000).toFixed(2)}s`,
      });
    }
  } else {
    // Mandatory pre-push or full-suite checks
    const lintRes = runStep("ESLint", "npm", ["run", "lint"]);
    checks.push({
      name: "ESLint",
      passed: lintRes.passed,
      detail: `${(lintRes.durationMs / 1000).toFixed(2)}s`,
    });
    if (!lintRes.passed) {
      process.stdout.write(
        renderDashboardReport({
          project: readProjectName(),
          environment: "Test",
          total: 0,
          passed: 0,
          failed: 0,
          skipped: 0,
          categories: [],
          checks,
          durationMs: Date.now() - overallStart,
          failures: [{ name: "ESLint", error: "Linting failed. Fix errors before pushing." }],
          isGitHook: mode === "pre-push",
        })
      );
      process.exitCode = 1;
      cleanup();
      process.exit(1);
    }

    const typeRes = runStep("Typecheck", "npm", ["run", "typecheck"]);
    checks.push({
      name: "TypeScript",
      passed: typeRes.passed,
      detail: `${(typeRes.durationMs / 1000).toFixed(2)}s`,
    });
    if (!typeRes.passed) {
      process.stdout.write(
        renderDashboardReport({
          project: readProjectName(),
          environment: "Test",
          total: 0,
          passed: 0,
          failed: 0,
          skipped: 0,
          categories: [],
          checks,
          durationMs: Date.now() - overallStart,
          failures: [{ name: "TypeScript", error: "Type checking failed." }],
          isGitHook: mode === "pre-push",
        })
      );
      process.exitCode = 1;
      cleanup();
      process.exit(1);
    }

    const vitestRes = runStep(
      "Vitest",
      "npx",
      [
        "vitest",
        "run",
        "--coverage",
        "--reporter=json",
        `--outputFile=${vitestJsonPath}`,
      ],
      { VITEST_DASHBOARD_RAW: "1", DASHBOARD_SKIP: "1" }
    );
    vitestData = parseVitestJson();
    coverageData = readCoverage();
    checks.push({
      name: "Automated Tests",
      passed: vitestRes.passed,
      detail: `${(vitestRes.durationMs / 1000).toFixed(2)}s`,
    });

    if (!vitestRes.passed) {
      process.stdout.write(
        renderDashboardReport({
          project: readProjectName(),
          environment: "Test",
          total: vitestData.total,
          passed: vitestData.passed,
          failed: vitestData.failed,
          skipped: vitestData.skipped,
          categories: vitestData.categories,
          coverage: coverageData,
          checks,
          durationMs: Date.now() - overallStart,
          failures: vitestData.failures,
          isGitHook: mode === "pre-push",
        })
      );
      cleanup();
      process.exit(1);
    }

    const buildRes = runStep("Build", "npm", ["run", "build"]);
    checks.push({
      name: "Production Build",
      passed: buildRes.passed,
      detail: `${(buildRes.durationMs / 1000).toFixed(2)}s`,
    });
    if (!buildRes.passed) {
      process.stdout.write(
        renderDashboardReport({
          project: readProjectName(),
          environment: "Test",
          total: vitestData.total,
          passed: vitestData.passed,
          failed: vitestData.failed,
          skipped: vitestData.skipped,
          categories: vitestData.categories,
          coverage: coverageData,
          checks,
          durationMs: Date.now() - overallStart,
          failures: [{ name: "Production Build", error: "tsc -b && vite build failed." }],
          isGitHook: mode === "pre-push",
        })
      );
      cleanup();
      process.exit(1);
    }

    if (mode === "all") {
      const e2eRes = runStep(
        "E2E",
        "npx",
        ["playwright", "test"],
        { PW_JSON_OUTPUT: pwJsonPath }
      );
      e2eData = parsePlaywrightJson();
      checks.push({
        name: "E2E Suite",
        passed: e2eRes.passed,
        detail: `${(e2eRes.durationMs / 1000).toFixed(2)}s`,
      });
    }
  }

  const allCategories = [...vitestData.categories];
  if (e2eData.category) allCategories.push(e2eData.category);

  const total = vitestData.total + e2eData.total;
  const passed = vitestData.passed + e2eData.passed;
  const failed = vitestData.failed + e2eData.failed;
  const skipped = vitestData.skipped + e2eData.skipped;
  const failures = [...vitestData.failures, ...e2eData.failures];

  process.stdout.write(
    renderDashboardReport({
      project: readProjectName(),
      environment: "Test",
      total,
      passed,
      failed,
      skipped,
      categories: allCategories,
      coverage: coverageData,
      checks,
      durationMs: Date.now() - overallStart,
      failures,
      isGitHook: mode === "pre-push",
    })
  );

  const anyCheckFailed = checks.some((c) => !c.passed);
  if (failed > 0 || anyCheckFailed || total === 0) {
    process.exitCode = 1;
  }
} finally {
  cleanup();
}
