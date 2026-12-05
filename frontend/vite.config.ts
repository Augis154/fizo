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
  resolve: {
    alias: {
      $lib: path.resolve("./src/lib"),
    },
  },
});
