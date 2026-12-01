import react from "@vitejs/plugin-react";
import { defineConfig } from "vitest/config";

export default defineConfig({
  plugins: [react()],
  resolve: { tsconfigPaths: true },
  test: {
    environment: "jsdom",
    setupFiles: ["./src/test/setup.ts"],
    include: ["src/**/*.test.{ts,tsx}"],
    coverage: {
      provider: "v8",
      include: ["src/**"],
      exclude: ["src/**/*.test.*", "src/test/**"],
      reporter: ["text", "json-summary"],
      // Pages are async Server Components, which Vitest can't render: the
      // Playwright tests in e2e/ cover them. Just under today's level.
      thresholds: { lines: 40 },
    },
  },
});
