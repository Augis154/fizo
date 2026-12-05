// Dates, numbers and measurements in the language the app is shown in, rather than the browser's.
import { formatTime, type Exercise } from "shared";

import { m } from "$lib/paraglide/messages";
import { getLocale } from "$lib/paraglide/runtime";

// Changing language reloads the page, so these are fixed for as long as it is loaded. An English
// reader keeps their own regional habits, e.g. en-US or en-GB.
const formatLocale =
  getLocale() === "lt" ? "lt-LT" : (navigator.languages.find((tag) => tag.startsWith("en-")) ?? "en-GB");

const numbers = new Intl.NumberFormat(formatLocale, { maximumFractionDigits: 2, useGrouping: false });

export const formatNumber = (value: number) => numbers.format(value);

export const formatDate = (value: Date | string) => new Date(value).toLocaleDateString(formatLocale);

export const formatDateTime = (value: Date | string, options?: Intl.DateTimeFormatOptions) =>
  new Date(value).toLocaleString(formatLocale, options);

/** "5 points", with the word form the number calls for. */
export const formatPoints = (value: number) => m.score_points({ count: value, shown: formatNumber(value) });

const unitSuffix: Record<Exercise["unit"], () => string> = {
  reps: () => m.unit_suffix_reps(),
  seconds: () => m.unit_suffix_seconds(),
  kg: () => m.unit_suffix_kg(),
  meters: () => m.unit_suffix_meters(),
};

/** Renders a measurement the way its exercise is configured to be read. */
export const formatMeasurement = (exercise: Pick<Exercise, "unit" | "input">, value: number | null) => {
  if (value === null) return "—";
  if (exercise.input === "time") return formatTime(value);
  return `${formatNumber(value)} ${unitSuffix[exercise.unit]()}`;
};
