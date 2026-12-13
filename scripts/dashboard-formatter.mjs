/**
 * Shared terminal test dashboard formatter.
 * Dynamically renders test execution summary, category breakdown,
 * coverage percentages, execution duration, and failed test details.
 */

const supportsColor = () => {
  if (process.env.NO_COLOR) return false;
  if (process.env.FORCE_COLOR && process.env.FORCE_COLOR !== "0") return true;
  return Boolean(process.stdout.isTTY);
};

function makePalette() {
  const color = supportsColor();
  const wrap = (code) => (text) => (color ? `\x1b[${code}m${text}\x1b[0m` : String(text));
  return {
    bold: wrap("1"),
    dim: wrap("2"),
    cyan: wrap("36"),
    green: wrap("32"),
    red: wrap("31"),
    yellow: wrap("33"),
    white: wrap("37"),
  };
}

/**
 * Format and print the APPLICATION TEST REPORT dashboard.
 * @param {object} report
 * @param {string} report.project
 * @param {string} [report.environment]
 * @param {Date} [report.date]
 * @param {number} report.total
 * @param {number} report.passed
 * @param {number} report.failed
 * @param {number} report.skipped
 * @param {Array<{ label: string, total: number, passed: number, failed: number, skipped: number }>} report.categories
 * @param {{ statements: number, branches: number, functions: number, lines: number } | null} [report.coverage]
 * @param {number} report.durationMs
 * @param {Array<{ name: string, error: string }>} [report.failures]
 * @param {boolean} [report.isGitHook]
 * @param {Array<{ name: string, passed: boolean, detail?: string }>} [report.checks]
 */
export function renderDashboardReport(report) {
  const c = makePalette();
  const line = "==============================================";
  const dateStr = (report.date ?? new Date()).toLocaleString("en-US", {
    year: "numeric",
    month: "short",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
  });

  const executed = report.passed + report.failed;
  const successRate =
    executed > 0
      ? ((report.passed / executed) * 100).toFixed(1).replace(/\.0$/, "")
      : report.total === 0
      ? "0"
      : "100";

  const hasFailures =
    report.failed > 0 ||
    (report.checks ? report.checks.some((chk) => !chk.passed) : false) ||
    report.total === 0;

  const out = [];
  out.push("");
  out.push(c.cyan(line));
  out.push(c.bold("          APPLICATION TEST REPORT"));
  out.push(c.cyan(line));
  out.push("");
  out.push(`PROJECT     : ${c.bold(report.project)}`);
  out.push(`DATE        : ${dateStr}`);
  out.push(`ENVIRONMENT : ${report.environment ?? "Test"}`);

  if (report.checks && report.checks.length > 0) {
    out.push("");
    out.push(c.bold("PIPELINE CHECKS"));
    out.push("");
    for (const chk of report.checks) {
      const badge = chk.passed ? c.green("PASS") : c.red("FAIL");
      const detail = chk.detail ? ` ${c.dim(`(${chk.detail})`)}` : "";
      out.push(`${chk.name.padEnd(18)}: ${badge}${detail}`);
    }
  }

  out.push("");
  out.push(c.bold("TEST EXECUTION SUMMARY"));
  out.push("");
  out.push(`Total Tests       : ${c.bold(report.total)}`);
  out.push(`Passed            : ${c.green(report.passed)}`);
  out.push(
    `Failed            : ${report.failed > 0 ? c.red(report.failed) : c.green(0)}`
  );
  out.push(
    `Skipped           : ${report.skipped > 0 ? c.yellow(report.skipped) : 0}`
  );
  out.push(
    `Success Rate      : ${
      Number(successRate) === 100
        ? c.green(`${successRate}%`)
        : report.failed > 0
        ? c.red(`${successRate}%`)
        : c.yellow(`${successRate}%`)
    }`
  );

  if (report.categories.length > 0) {
    out.push("");
    out.push(c.bold("TEST CATEGORY BREAKDOWN"));
    out.push("");
    const maxLabel = Math.max(
      18,
      ...report.categories.map((cat) => cat.label.length + 1)
    );
    for (const cat of report.categories) {
      const totalStr = String(cat.total).padEnd(4);
      const passedStr = c.green(`${cat.passed} Passed`);
      const failedStr =
        cat.failed > 0 ? c.red(`${cat.failed} Failed`) : `${cat.failed} Failed`;
      const skippedStr =
        cat.skipped > 0 ? ` | ${c.yellow(`${cat.skipped} Skipped`)}` : "";
      out.push(
        `${cat.label.padEnd(maxLabel)}: ${totalStr}| ${passedStr} | ${failedStr}${skippedStr}`
      );
    }
  }

  if (report.coverage) {
    out.push("");
    out.push(c.bold("CODE COVERAGE"));
    out.push("");
    const fmtPct = (v) => {
      const num = Number(v ?? 0);
      const str = `${num.toFixed(1)}%`;
      if (num >= 80) return c.green(str);
      if (num >= 65) return c.yellow(str);
      return c.red(str);
    };
    out.push(`Statements        : ${fmtPct(report.coverage.statements)}`);
    out.push(`Branches          : ${fmtPct(report.coverage.branches)}`);
    out.push(`Functions         : ${fmtPct(report.coverage.functions)}`);
    out.push(`Lines             : ${fmtPct(report.coverage.lines)}`);
  }

  out.push("");
  out.push(c.bold("EXECUTION TIME"));
  out.push("");
  out.push(`Total Duration    : ${(report.durationMs / 1000).toFixed(2)} seconds`);

  if (report.failures && report.failures.length > 0) {
    out.push("");
    out.push(c.red(c.bold("FAILED TESTS")));
    out.push("");
    report.failures.forEach((f, idx) => {
      out.push(`${c.red(`${idx + 1}.`)} ${c.bold(f.name)}`);
      if (f.error) {
        out.push(`   ${c.dim(f.error)}`);
      }
    });
  }

  out.push("");
  out.push(c.cyan(line));
  if (hasFailures) {
    out.push(c.red(c.bold("STATUS: FAILED")));
    if (report.isGitHook) {
      out.push(c.red(c.bold("GIT PUSH BLOCKED")));
    }
  } else {
    out.push(c.green(c.bold("STATUS: PASSED")));
    if (report.isGitHook) {
      out.push(c.green(c.bold("GIT PUSH ALLOWED")));
    }
  }
  out.push(c.cyan(line));
  out.push("");

  return out.join("\n");
}
