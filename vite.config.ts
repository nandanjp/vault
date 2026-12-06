import { fileURLToPath } from "node:url";
import tailwindcss from "@tailwindcss/vite";
import { tanstackRouter } from "@tanstack/router-plugin/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

export default defineConfig({
  root: "web",
  plugins: [
    // Before react(): it rewrites route files for code splitting.
    tanstackRouter({
      target: "react",
      autoCodeSplitting: true,
      // Relative to `root` above.
      routesDirectory: "src/routes",
      generatedRouteTree: "src/routeTree.gen.ts",
    }),
    react(),
    tailwindcss(),
  ],
  resolve: {
    alias: {
      // Matches the tsconfig path, so components import as @/ui/button.tsx.
      "@": fileURLToPath(new URL("./web/src", import.meta.url)),
    },
  },
  build: {
    // Served by Hono from the same container; see src/app.ts.
    outDir: "../dist/public",
    emptyOutDir: true,
  },
  server: {
    // `npm run dev:web` talks to `npm run dev`.
    // Photos are served by the API server too (/media/:id/:size).
    proxy: { "/health": "http://localhost:8080", "/api": "http://localhost:8080", "/media": "http://localhost:8080" },
  },
});
