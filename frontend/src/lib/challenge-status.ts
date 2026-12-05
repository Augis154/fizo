import type { ChallengeStatus } from "shared";

export { challengeStatus } from "shared";

/** What each status is called on screen, to organisers and participants alike. */
export const STATUS_LABELS: Record<ChallengeStatus, string> = {
  active: "Open now",
  upcoming: "Upcoming",
  finished: "Finished",
};

const isMidnight = (date: Date) => date.getHours() === 0 && date.getMinutes() === 0 && date.getSeconds() === 0;

/**
 * When a challenge runs, in the viewer's time zone. Midnight to midnight reads as whole days; anyone
 * for whom it is not, e.g. abroad from the organiser, is shown the times as well.
 */
export const formatChallengePeriod = ({ startDate, endDate }: { startDate: string; endDate: string }) => {
  const start = new Date(startDate);
  const end = new Date(endDate);
  if (isMidnight(start) && isMidnight(end)) {
    // The end is exclusive, so the last day is the one before that midnight.
    return `${start.toLocaleDateString()} – ${new Date(end.getTime() - 1).toLocaleDateString()}`;
  }
  const withTime = (date: Date) => date.toLocaleString(undefined, { dateStyle: "short", timeStyle: "short" });
  return `${withTime(start)} – ${withTime(end)}`;
};
