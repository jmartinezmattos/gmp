import { defineConfig } from "vitest/config";
export default defineConfig({
  // Only VITE_* variables are exposed; Neon credentials stay on the FastAPI server.
  envDir: "..",
  server: { proxy: { "/api": "http://127.0.0.1:8006" } },
  test: {
    testTimeout: 15000,
    environment: "jsdom",
    setupFiles: ["./src/test/setup.js"],
    include: ["src/**/*.test.{js,jsx}"],
    restoreMocks: true,
    unstubGlobals: true,
    coverage: {
      provider: "v8",
      include: ["src/App.jsx"],
      reporter: ["text", "html", "lcov"],
      thresholds: { statements: 75, lines: 75, functions: 70, branches: 65 },
    },
  },
});
