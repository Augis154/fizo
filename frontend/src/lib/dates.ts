// Challenges run over whole days in the organiser's own time zone, while the API takes exact instants
// with an exclusive end (see `shared/challenge.ts`). These convert to and from `<input type="date">`.

const pad = (value: number) => String(value).padStart(2, "0");

/** The local calendar day of an instant, as a date input's value. */
export const toDateInput = (instant: Date | string) => {
  const date = new Date(instant);
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
};

/** Midnight at the start of the first day. */
export const periodStart = (firstDay: string) => new Date(`${firstDay}T00:00:00`).toISOString();

/** Midnight at the end of the last day. Counted in calendar days, so a clock change cannot shift it. */
export const periodEnd = (lastDay: string) => {
  const date = new Date(`${lastDay}T00:00:00`);
  date.setDate(date.getDate() + 1);
  return date.toISOString();
};

/** The last day a period covers: its end is exclusive, so the one just before it. */
export const lastDayOf = (endDate: Date | string) => toDateInput(new Date(new Date(endDate).getTime() - 1));
