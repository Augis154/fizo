import { paraglideVitePlugin } from "@inlang/paraglide-js";
import { svelte } from "@sveltejs/vite-plugin-svelte";
import tailwindcss from "@tailwindcss/vite";
import { defineConfig } from "vite";
import path from "path";

import { paraglideOptions } from "./i18n.config.ts";

export default defineConfig({
  plugins: [paraglideVitePlugin(paraglideOptions), tailwindcss(), svelte()],
  envDir: "..",
  envPrefix: "BACKEND_",
  server: {
    // `bun run dev:host`: listen on the local network. Other devices cannot reach the API on
    // "localhost", so there BACKEND_URL is "/api" and this server forwards it to the backend.
    host: Boolean(process.env.DEV_HOST),
    proxy: {
      "/api": {
        target: `http://localhost:${process.env.PORT ?? 3000}`,
        rewrite: (url) => url.replace(/^\/api/, ""),
      },
    },
  },
  // `bun run start` serves the built app where the dev server would be, so `CORS_ORIGIN` still matches.
  // It fails rather than move to another port, which the API would refuse.
  preview: { port: 5173, strictPort: true },
  resolve: {
    alias: [
      { find: "$lib", replacement: path.resolve("./src/lib") },
      // The full build carries a class merger of its own, a second copy of what `cn` does. Lite
      // leaves merging to the caller, so always pass a variant function's result through `cn`.
      { find: /^tailwind-variants$/, replacement: "tailwind-variants/lite" },
    ],
  },
});
