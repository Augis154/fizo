import { eq } from "drizzle-orm/sql/expressions/conditions";

import {
  challengeStatus,
  RuleError,
  parseRawMetricsFor,
  rankByScore,
  safeParseTemplateConfig,
  scoredBeforeTemplateChange,
  scoreResult,
  type RawMetrics,
  type ScoreBreakdown,
  type TemplateConfig,
} from "shared";

import db, { challenges, participants, templates } from "./db";
import { ApiError } from "./errors";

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
    throw new ApiError(404, "template_not_found");
  }

  const parsed = safeParseTemplateConfig(template.config);
  if (!parsed.success) {
    throw new ApiError(500, "template_invalid");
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
    throw new ApiError(404, "participant_not_found");
  }

  let metrics: RawMetrics;
  try {
    metrics = parseRawMetricsFor(config, rawMetrics);
  } catch (error) {
    if (error instanceof RuleError) {
      throw new ApiError(400, error.code, error.params);
    }
    throw error;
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
    throw new ApiError(409, status === "upcoming" ? "challenge_not_started" : "challenge_finished");
  }
};

/** Rejects an edit to a result scored before its template's config changed, whoever is editing. */
export const assertTemplateUnchanged = async (challenge: Challenge, result: { updatedAt: Date }) => {
  const [template] = await db
    .select({ configChangedAt: templates.configChangedAt })
    .from(templates)
    .where(eq(templates.id, challenge.templateId));
  if (template && scoredBeforeTemplateChange(result, template)) {
    throw new ApiError(409, "result_template_changed");
  }
};

/** Rejects a period that ends before it begins, or as it does, so would never be open. */
export const assertValidPeriod = ({ startDate, endDate }: { startDate: Date; endDate: Date }) => {
  if (endDate <= startDate) {
    throw new ApiError(400, "period_invalid");
  }
};
