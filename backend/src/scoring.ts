import { HTTPException } from "hono/http-exception";
import { eq } from "drizzle-orm/sql/expressions/conditions";

import {
  challengeStatus,
  parseRawMetricsFor,
  rankByScore,
  safeParseTemplateConfig,
  scoreResult,
  type RawMetrics,
  type ScoreBreakdown,
  type TemplateConfig,
} from "shared";

import db, { challenges, participants, templates } from "./db";

/**
 * Scoring on the write path. The browser computes the same numbers with the same `shared` code for
 * its live preview, but only what is stored here counts.
 */

type Challenge = typeof challenges.$inferSelect;

/**
 * Reads the config of the template a challenge uses. Configs predating the current schema are
 * rejected loudly rather than scored as zero.
 */
export const loadChallengeConfig = async (challenge: Challenge): Promise<TemplateConfig> => {
  const [template] = await db
    .select({ config: templates.config })
    .from(templates)
    .where(eq(templates.id, challenge.templateId));
  if (!template) {
    throw new HTTPException(404, { message: "Challenge template not found" });
  }

  const parsed = safeParseTemplateConfig(template.config);
  if (!parsed.success) {
    throw new HTTPException(500, { message: "This challenge's template has an invalid configuration" });
  }
  return parsed.output;
};

/**
 * Validates a submission against the challenge's template and scores it. The returned object is
 * spread straight into an insert or update of `challenge_result`.
 */
export const scoreSubmission = async (challenge: Challenge, participantId: string, rawMetrics: RawMetrics) => {
  const config = await loadChallengeConfig(challenge);

  const [participant] = await db
    .select({ age: participants.age, gender: participants.gender })
    .from(participants)
    .where(eq(participants.id, participantId));
  if (!participant) {
    throw new HTTPException(404, { message: "Participant not found" });
  }

  let metrics: RawMetrics;
  try {
    metrics = parseRawMetricsFor(config, rawMetrics);
  } catch (error) {
    throw new HTTPException(400, { message: error instanceof Error ? error.message : "Invalid result" });
  }

  const scores = scoreResult(config, metrics, participant);

  return { rawMetrics: metrics, scores, totalScore: scores.total.toFixed(2) };
};

type Rankable = { participantId: string; totalScore: string; scores: ScoreBreakdown };

/**
 * Ranks leaderboard rows, best first, optionally keeping only each participant's best attempt.
 * Rows should arrive oldest first, so that the earlier of two equal results ranks higher.
 */
export const rankResults = <T extends Rankable>(config: TemplateConfig, rows: T[], bestOnly: boolean) => {
  const lowerIsBetter = config.aggregate.kind === "rawTimeSum";
  // Under rawTimeSum a total of 0 means nothing was performed, so it must rank last.
  const value = (row: T) => {
    const total = Number(row.totalScore);
    return lowerIsBetter && total <= 0 ? Number.MAX_VALUE : total;
  };

  const sorted = rankByScore(rows, value, lowerIsBetter);
  const seen = new Set<string>();
  const kept = bestOnly
    ? sorted.filter((row) => !seen.has(row.participantId) && Boolean(seen.add(row.participantId)))
    : sorted;

  return kept.map((row, index) => ({ ...row, rank: index + 1 }));
};

/** Rejects a participant's submission before a challenge starts or after it ends. */
export const assertChallengeOpen = (challenge: Challenge) => {
  const status = challengeStatus(challenge);
  if (status !== "active") {
    throw new HTTPException(409, {
      message: status === "upcoming" ? "This challenge has not started yet" : "This challenge has finished",
    });
  }
};

/** Rejects a period that ends before it begins, or as it does, so would never be open. */
export const assertValidPeriod = ({ startDate, endDate }: { startDate: Date; endDate: Date }) => {
  if (endDate <= startDate) {
    throw new HTTPException(400, { message: "A challenge has to end after it starts" });
  }
};
