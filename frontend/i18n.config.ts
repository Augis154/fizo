/** Shared by the Vite plugin and `scripts/i18n.ts`, so both generate the same `src/lib/paraglide`. */
export const paraglideOptions = {
  project: "./project.inlang",
  outdir: "./src/lib/paraglide",
  // The language chosen in the app, else the browser's, else English.
  strategy: ["localStorage", "preferredLanguage", "baseLocale"] as ["localStorage", "preferredLanguage", "baseLocale"],
  emitTsDeclarations: true,
};
