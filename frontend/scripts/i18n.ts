// Generates `src/lib/paraglide` from `messages/`, after checking that every locale has the same
// messages with the same parameters. Paraglide itself would silently fall back to English.
import { compile } from "@inlang/paraglide-js";

import { paraglideOptions } from "../i18n.config.ts";
import settings from "../project.inlang/settings.json";

const root = new URL("..", import.meta.url).pathname;
process.chdir(root);

const placeholders = (message: unknown) => [...new Set(JSON.stringify(message).match(/\{\w+\}/g) ?? [])].sort().join();

const read = async (locale: string): Promise<Record<string, unknown>> => Bun.file(`messages/${locale}.json`).json();
const base = await read(settings.baseLocale);
const problems: string[] = [];

for (const locale of settings.locales) {
  const messages = await read(locale);
  for (const key of new Set([...Object.keys(base), ...Object.keys(messages)])) {
    if (!(key in messages)) problems.push(`${locale}: "${key}" is missing`);
    else if (!(key in base)) problems.push(`${locale}: "${key}" is not in ${settings.baseLocale}`);
    else if (key !== "$schema" && placeholders(messages[key]) !== placeholders(base[key])) {
      problems.push(`${locale}: "${key}" has different parameters`);
    }
  }
}

if (problems.length > 0) {
  console.error(problems.join("\n"));
  process.exit(1);
}

await compile(paraglideOptions);
