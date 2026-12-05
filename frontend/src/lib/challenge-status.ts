import type { ChallengeStatus } from "shared";

import { formatDate, formatDateTime } from "$lib/format";
import { m } from "$lib/paraglide/messages";

export { challengeStatus } from "shared";

/** Heads a group of challenges of one status. */
export const STATUS_LABELS: Record<ChallengeStatus, string> = {
  active: m.status_active(),
  upcoming: m.status_upcoming(),
  finished: m.status_finished(),
};

/** Describes a single challenge, which in Lithuanian takes another word form than a group heading. */
export const STATUS_BADGES: Record<ChallengeStatus, string> = {
  active: m.status_active(),
  upcoming: m.status_badge_upcoming(),
  finished: m.status_badge_finished(),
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
    return `${formatDate(start)} – ${formatDate(new Date(end.getTime() - 1))}`;
  }
  const withTime = (date: Date) => formatDateTime(date, { dateStyle: "short", timeStyle: "short" });
  return `${withTime(start)} – ${withTime(end)}`;
};
