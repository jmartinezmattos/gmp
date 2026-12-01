import { defineConfig, loadEnv } from "vite";

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, "..", "VITE_");
  return {
    envDir: "..",
    define: {
      "import.meta.env.VITE_API_URL": JSON.stringify(
        env.VITE_API_URL ||
          (mode === "production" ? "https://gmp-backend.vercel.app" : ""),
      ),
    },
    server: { proxy: { "/api": "http://127.0.0.1:8006" } },
    test: {
      environment: "jsdom",
      setupFiles: ["../frontend/src/test/setup.js"],
      include: ["src/**/*.test.{js,jsx}"],
      testTimeout: 15000,
      restoreMocks: true,
      unstubGlobals: true,
    },
  };
});
