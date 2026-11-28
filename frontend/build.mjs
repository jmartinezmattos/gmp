import { build } from "vite";
await build();
await build({
  build: {
    copyPublicDir: false,
    ssr: "src/entry-server.jsx",
    outDir: ".server",
    emptyOutDir: true,
    rollupOptions: { output: { entryFileNames: "render.js" } },
  },
});
