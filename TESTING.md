# Testing & Quality Assurance Guide

This document describes the automated testing architecture, tooling, commands, pre-push Git hook enforcement, and CI/CD pipeline for the **Portfolio** web application.

---

## 1. Testing Architecture

The application is a client-side **Vite + React 18 + TypeScript** Single-Page Application (SPA) with no backend database or internal REST server. Instead, it integrates with public third-party APIs (GitHub, LeetCode, Hashnode GraphQL, and an optional Spotify endpoint) and browser APIs (`localStorage`, `sessionStorage`, `navigator.clipboard`, `matchMedia`, `IntersectionObserver`, Lenis smooth scrolling, and View Transitions).

The test suite is organized by responsibility under `tests/`:

```
tests/
├── setup.ts                # Global jsdom & browser API polyfills/cleanup
├── helpers/
│   └── test-utils.tsx      # Shared providers (Theme, Tooltip, MemoryRouter) & response helpers
├── unit/                   # Pure utilities, data invariants, stores, and custom React hooks
├── integration/            # Multi-component UI flows, routing, modals, toasts, and layout
├── api/                    # External client-side API contracts & resilience (mocked fetch)
├── security/               # Static security scans, header audits, and runtime XSS checks
└── e2e/                    # Full-browser user journeys via Playwright + Chromium
```

Supporting test infrastructure scripts live in `scripts/`:

- `scripts/dashboard-formatter.mjs`: Formats the unified terminal `APPLICATION TEST REPORT`.
- `scripts/vitest-dashboard-reporter.mjs`: Custom Vitest reporter wired into `vitest.config.ts`.
- `scripts/run-tests.mjs`: Unified CLI runner for `--mode=pre-push`, `--mode=e2e`, and `--mode=all`.

---

## 2. Frameworks and Tools Used

| Tool | Purpose |
| --- | --- |
| **Vitest** (`^3.2.0`) | Unit, integration, API contract, and security test runner |
| **@vitest/coverage-v8** | V8 code coverage (`Statements`, `Branches`, `Functions`, `Lines`) |
| **jsdom** | Simulated browser DOM environment for fast headless Vitest suites |
| **@testing-library/react** & **@testing-library/user-event** | Behavior-driven React component and interaction testing |
| **@testing-library/jest-dom** | DOM assertion matchers (`toBeInTheDocument`, `toHaveAttribute`, etc.) |
| **@playwright/test** | Cross-viewport (Desktop & Mobile) Chromium E2E testing against `vite preview` |
| **Husky** | Git `pre-push` hook automation (`prepare` script installs automatically on clone) |
| **ESLint** & **TypeScript (`tsc`)** | Static analysis and strict type verification across `src/` and `tests/` |

---

## 3. Installation Instructions

On a fresh clone:

```bash
npm install
npx playwright install chromium
```

`npm install` automatically runs `"prepare": "husky"`, which configures Git `core.hooksPath` to `.husky/` so the `pre-push` hook is active immediately.

---

## 4. Executing Individual Test Suites

| Command | Scope |
| --- | --- |
| `npm run test` | Runs all Vitest suites (`unit`, `integration`, `api`, `security`) |
| `npm run test:unit` | Runs unit tests (`tests/unit/`) |
| `npm run test:integration` | Runs component & workflow integration tests (`tests/integration/`) |
| `npm run test:api` | Runs external API contract & resilience tests (`tests/api/`) |
| `npm run test:security` | Runs security header, static sink, link safety, and XSS tests (`tests/security/`) |
| `npm run test:e2e` | Builds production bundle and runs Playwright E2E across Desktop & Mobile |
| `npm run lint` | Runs ESLint across source and test files |
| `npm run typecheck` | Runs `tsc -b` and strict type checking on `tsconfig.test.json` |

---

## 5. Executing All Tests

To run the complete end-to-end verification pipeline (ESLint, TypeScript typecheck, Vitest suites with V8 coverage, production build, and Playwright E2E) and print a single combined terminal dashboard:

```bash
npm run test:all
```

---

## 6. Generating Coverage Reports

Run:

```bash
npm run test:coverage
```

This generates:
- Terminal summary inside the `APPLICATION TEST REPORT` dashboard
- Detailed per-file table in terminal
- HTML & JSON reports in `coverage/` (open `coverage/index.html` in a browser to inspect uncovered lines/branches)

Coverage thresholds enforced in `vitest.config.ts`:
- Statements: `75%`
- Branches: `70%`
- Functions: `70%`
- Lines: `75%`

---

## 7. How the Pre-Push Hook Works

The Git `pre-push` hook is defined in `.husky/pre-push` and invokes:

```bash
npm run test:pre-push
```

Before every `git push`, the hook runs sequentially and stops immediately if any mandatory step fails:

1. **ESLint** (`npm run lint`)
2. **TypeScript Typecheck** (`npm run typecheck`)
3. **Automated Tests + Coverage** (`Vitest`: `unit`, `integration`, `api`, `security`)
4. **Production Build Verification** (`npm run build`)

- If any check or test fails, the terminal report prints `STATUS: FAILED` and `GIT PUSH BLOCKED` with a non-zero exit code, aborting the push.
- If all checks pass, it prints `STATUS: PASSED` and `GIT PUSH ALLOWED` and permits the push to proceed.
- Slower full-browser Playwright E2E tests are kept in `npm run test:e2e` / `npm run test:all` and in the GitHub Actions CI workflow (`.github/workflows/ci.yml`) to keep local pushes fast while still guaranteeing full E2E coverage in CI.

---

## 8. Interpreting Terminal Reports

Every test run prints an `APPLICATION TEST REPORT` generated dynamically from actual framework results:

- **PIPELINE CHECKS**: Pass/fail status and duration of lint, typecheck, test suite, build, and E2E stages (when orchestrated via `run-tests.mjs`).
- **TEST EXECUTION SUMMARY**: Total, Passed (green), Failed (red), Skipped (yellow), and Success Rate (`passed / (passed + failed)`).
- **TEST CATEGORY BREAKDOWN**: Counts split by `Unit Tests`, `Integration Tests`, `API Tests`, `Security Tests`, and `E2E Tests`.
- **CODE COVERAGE**: Actual V8 `Statements`, `Branches`, `Functions`, and `Lines` percentages (green `>= 80%`, yellow `>= 65%`, red `< 65%`).
- **EXECUTION TIME**: Total elapsed wall-clock duration in seconds.
- **FAILED TESTS**: Numbered list of failed test names with concise first-line error summaries.
- **STATUS**: Overall `PASSED` or `FAILED` verdict (and `GIT PUSH ALLOWED` / `GIT PUSH BLOCKED` during pre-push runs).

---

## 9. Known Limitations

- **External APIs are mocked in tests**: GitHub, LeetCode, Hashnode, and Spotify endpoints are stubbed in Vitest (`tests/api/`) and Playwright (`tests/e2e/`) to prevent rate-limiting and network flakiness; live third-party API schema changes are not checked offline.
- **Canvas & WebGL animations**: `canvas-confetti`, `page-mascot`, and ambient particle effects (`ParticleField`, `Fireflies`, `SootSprites`, `CursorTrail`) are visual-only decorative layers excluded from coverage thresholds and mocked where appropriate.
- **Unused legacy components**: `src/components/shared/TagBadge.tsx` and `src/components/layout/MobileHeader.tsx` remain in the codebase unused by `App.tsx`/`Layout.tsx`.
- **No backend / load testing**: Since there is no backend server or database, load/stress testing tools like `k6` are intentionally omitted.

---

## 10. How to Add New Tests

1. **Choose the right directory**:
   - Pure helper/hook/data logic → `tests/unit/<name>.test.ts(x)`
   - Component interaction or multi-component flow → `tests/integration/<name>.test.tsx`
   - External HTTP/GraphQL client behavior → `tests/api/<name>.test.tsx`
   - Security header, static sink, or sanitization rule → `tests/security/<name>.test.tsx`
   - Full-browser user flow → `tests/e2e/<name>.spec.ts`
2. **Use `tests/helpers/test-utils.tsx`** (`renderWithProviders`, `mockMatchMedia`, `createJsonResponse`) so theme/router/tooltip context and storage polyfills stay consistent.
3. **Keep tests isolated and deterministic**: Clear `localStorage`/`sessionStorage` when modifying storage, stub `fetch` rather than hitting live URLs, and clean up fake timers (`vi.useRealTimers()`).
4. **Verify locally** with `npm run typecheck`, `npm run lint`, and `npm run test:coverage` (and `npm run test:e2e` for browser changes).
