import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";
import path from "path";

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },
  test: {
    environment: "jsdom",
    globals: true,
    setupFiles: ["./tests/setup.ts"],
    include: ["tests/{unit,integration,api,security}/**/*.test.{ts,tsx}"],
    exclude: ["tests/e2e/**", "node_modules/**", "dist/**"],
    css: false,
    clearMocks: true,
    restoreMocks: true,
    reporters: process.env.VITEST_DASHBOARD_RAW
      ? ["default"]
      : ["./scripts/vitest-dashboard-reporter.mjs"],
    coverage: {
      provider: "v8",
      reporter: ["text", "json-summary", "html"],
      reportsDirectory: "./coverage",
      include: ["src/**/*.{ts,tsx}"],
      exclude: [
        "src/main.tsx",
        "src/vite-env.d.ts",
        "src/types/**",
        "src/components/ui/**",
        "src/components/animate-ui/**",
        "src/components/shared/CursorTrail.tsx",
        "src/components/shared/Fireflies.tsx",
        "src/components/shared/NoiseOverlay.tsx",
        "src/components/shared/ParticleField.tsx",
        "src/components/shared/SootSprites.tsx",
        "src/components/shared/FlyingCompanion.tsx",
      ],
      thresholds: {
        statements: 75,
        branches: 70,
        functions: 70,
        lines: 75,
      },
    },
  },
});
