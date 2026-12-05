export type ChallengeStatus = "active" | "upcoming" | "finished";

/**
 * A challenge's status follows from its dates and is not stored. Both are exact instants, chosen by
 * whoever creates it: it is open from `startDate` up to, but not including, `endDate`. Comparing
 * instants gives the same answer on the server and in every browser, whatever its time zone.
 *
 * For a challenge running over whole days, send midnight at the start of the first day and midnight
 * at the end of the last one, in the organiser's own time zone.
 */
export const challengeStatus = (
  challenge: { startDate: Date | string; endDate: Date | string },
  now: Date = new Date()
): ChallengeStatus => {
  if (now < new Date(challenge.startDate)) return "upcoming";
  if (now >= new Date(challenge.endDate)) return "finished";
  return "active";
};
