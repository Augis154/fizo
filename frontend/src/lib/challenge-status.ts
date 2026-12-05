export type ChallengeStatus = "active" | "upcoming" | "finished";

/** What each status is called on screen, to organisers and participants alike. */
export const STATUS_LABELS: Record<ChallengeStatus, string> = {
  active: "Open now",
  upcoming: "Upcoming",
  finished: "Finished",
};

/** `status` is organiser-set, so trust it but fall back to the dates when it is not a known one. */
export const challengeStatus = (challenge: { status: string; startDate: string; endDate: string }): ChallengeStatus => {
  if (challenge.status === "active" || challenge.status === "upcoming" || challenge.status === "finished") {
    return challenge.status;
  }
  const now = Date.now();
  if (new Date(challenge.startDate).getTime() > now) return "upcoming";
  if (new Date(challenge.endDate).getTime() < now) return "finished";
  return "active";
};
