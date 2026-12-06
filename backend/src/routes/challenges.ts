import { Hono } from "hono";

import * as v from "valibot";
import { validator, resolver, describeRoute } from "hono-openapi";

import db, { challenge_results, challenges, participants, templates } from "../db";
import { and, eq, gte, isNull, lte } from "drizzle-orm/sql/expressions/conditions";
import { count } from "drizzle-orm/sql/functions/aggregate";
import { asc } from "drizzle-orm/sql/expressions/select";
import {
  idParamSchema,
  updateChallengeSchema,
  challengeResponseSchema,
  createChallengeResultSchema,
  challengeResultResponseSchema,
  leaderboardQuerySchema,
  challengeWithLinksSchema,
  paginatedLeaderboardSchema,
  templateResponseSchema,
  type Exercise,
  type ScoreBreakdown,
} from "shared";
import {
  bearerSecurity,
  loadChallengeForCaller,
  loadVisibleTemplate,
  requireAdmin,
  requireOrganizer,
  requireParticipant,
  requireSpaceMember,
} from "../auth";
import { assertChallengeOpen, assertValidPeriod, loadChallengeConfig, rankResults, scoreSubmission } from "../scoring";
import { ApiError } from "../errors";

type SortableEntry = {
  rank: number;
  totalScore: string;
  participantName: string;
  createdAt: Date;
  scores: ScoreBreakdown;
};

/** Reorders already ranked entries; ties stay in rank order. */
const sortLeaderboard = <T extends SortableEntry>(
  entries: T[],
  sort: "rank" | "score" | "name" | "createdAt" | "exercise",
  order: "asc" | "desc" | undefined,
  exercise: Exercise | undefined
) => {
  // Points where the exercise is scored, the measurement itself where it is not.
  const exerciseValue = (entry: T) => {
    const score = entry.scores.exercises.find((e) => e.key === exercise?.key);
    return score ? (score.maxPoints === null ? (score.value ?? 0) : score.points) : 0;
  };
  const compare = {
    rank: (a: T, b: T) => a.rank - b.rank,
    score: (a: T, b: T) => Number(a.totalScore) - Number(b.totalScore),
    name: (a: T, b: T) => a.participantName.localeCompare(b.participantName, "lt"),
    createdAt: (a: T, b: T) => a.createdAt.getTime() - b.createdAt.getTime(),
    exercise: (a: T, b: T) => exerciseValue(a) - exerciseValue(b),
  }[sort];

  // The default direction puts the best (or alphabetically first, or oldest) entries on top.
  const higherFirst =
    sort === "score" || (sort === "exercise" && !(exercise?.scoring.kind === "none" && !exercise.higherIsBetter));
  const direction = (order ?? (higherFirst ? "desc" : "asc")) === "asc" ? 1 : -1;

  return [...entries].sort((a, b) => direction * compare(a, b) || a.rank - b.rank);
};

const link = (href: string) => ({ href });

/** Links to the current page and its neighbours, keeping the request's filters and sorting. */
const pageLinks = (requestUrl: string, limit: number, offset: number, total: number) => {
  const { pathname, search, searchParams } = new URL(requestUrl);
  const at = (newOffset: number) => {
    const params = new URLSearchParams(searchParams);
    params.set("limit", String(limit));
    params.set("offset", String(newOffset));
    return link(`${pathname}?${params}`);
  };

  return {
    self: link(`${pathname}${search}`),
    prev: offset > 0 ? at(Math.max(0, offset - limit)) : undefined,
    next: offset + limit < total ? at(offset + limit) : undefined,
  };
};

const routes = new Hono()
  .get(
    "/",
    describeRoute({
      operationId: "Get Challenges",
      tags: ["Challenges", "Admin"],
      description: "Get all challenges (admin only). Others use GET /spaces/:id/challenges.",
      security: bearerSecurity,
      responses: {
        200: {
          description: "A list of challenges",
          content: {
            "application/json": {
              schema: resolver(v.array(challengeResponseSchema)),
            },
          },
        },
        401: { description: "Not authenticated" },
        403: { description: "Admin role required" },
      },
    }),
    requireAdmin,
    async (c) => {
      return c.json(await db.select().from(challenges).where(isNull(challenges.deletedAt)), 200);
    }
  )
  .get(
    "/:id",
    describeRoute({
      operationId: "Get Challenge",
      tags: ["Challenges"],
      description: "Get a challenge by its ID. Available to the space organizer and its participants.",
      security: bearerSecurity,
      responses: {
        200: {
          description: "Challenge found",
          content: {
            "application/json": {
              schema: resolver(challengeWithLinksSchema),
            },
          },
        },
        401: { description: "Not authenticated" },
        403: { description: "No access to this challenge" },
        404: { description: "Challenge not found" },
      },
    }),
    requireSpaceMember,
    validator("param", idParamSchema),
    async (c) => {
      const challenge = await loadChallengeForCaller(c.req.valid("param").id, c.var.caller);
      return c.json(
        {
          ...challenge,
          _links: {
            self: link(`/challenges/${challenge.id}`),
            space: link(`/spaces/${challenge.spaceId}`),
            template: link(`/challenges/${challenge.id}/template`),
            results: link(`/challenges/${challenge.id}/results`),
          },
        },
        200
      );
    }
  )
  .patch(
    "/:id",
    describeRoute({
      operationId: "Update Challenge",
      tags: ["Challenges"],
      description:
        "Update a challenge in a space owned by the caller. Its template can only be changed while it has no results.",
      security: bearerSecurity,
      responses: {
        200: {
          description: "Challenge updated successfully",
          content: {
            "application/json": {
              schema: resolver(challengeResponseSchema),
            },
          },
        },
        400: { description: "Invalid body, or endDate would not be after startDate" },
        401: { description: "Not authenticated" },
        403: { description: "You do not own this challenge's space" },
        404: { description: "Challenge or template not found" },
        409: { description: "The template cannot be changed, as results have been submitted" },
      },
    }),
    requireOrganizer,
    validator("param", idParamSchema),
    validator("json", updateChallengeSchema),
    async (c) => {
      const challenge = await loadChallengeForCaller(c.req.valid("param").id, {
        kind: "organizer",
        ...c.var.organizer,
      });
      const updatedData = c.req.valid("json");
      if (Object.keys(updatedData).length === 0) {
        return c.json(challenge, 200);
      }
      // Either date may be changed alone, so the new one is checked against the stored one.
      if (updatedData.startDate || updatedData.endDate) {
        assertValidPeriod({ ...challenge, ...updatedData });
      }
      // Sending the current template again changes nothing, so it is let through.
      if (updatedData.templateId && updatedData.templateId !== challenge.templateId) {
        await loadVisibleTemplate(updatedData.templateId, c.var.organizer);
        // Results were entered for the old template's exercises, and could no longer be edited under another.
        const [submitted] = await db
          .select({ count: count() })
          .from(challenge_results)
          .where(and(eq(challenge_results.challengeId, challenge.id), isNull(challenge_results.deletedAt)));
        if (submitted.count > 0) {
          throw new ApiError(409, "challenge_has_results");
        }
      }

      const [updated] = await db.update(challenges).set(updatedData).where(eq(challenges.id, challenge.id)).returning();
      return c.json(updated, 200);
    }
  )
  .delete(
    "/:id",
    describeRoute({
      operationId: "Delete Challenge",
      tags: ["Challenges"],
      description: "Delete a challenge in a space owned by the caller",
      security: bearerSecurity,
      responses: {
        204: { description: "Challenge deleted successfully" },
        401: { description: "Not authenticated" },
        403: { description: "You do not own this challenge's space" },
        404: { description: "Challenge not found" },
      },
    }),
    requireOrganizer,
    validator("param", idParamSchema),
    async (c) => {
      const challenge = await loadChallengeForCaller(c.req.valid("param").id, {
        kind: "organizer",
        ...c.var.organizer,
      });
      await db.update(challenges).set({ deletedAt: new Date() }).where(eq(challenges.id, challenge.id));
      return c.body(null, 204);
    }
  )
  .get(
    "/:id/template",
    describeRoute({
      operationId: "Get Challenge Template",
      tags: ["Challenges"],
      description:
        "Get the template a challenge uses, including its exercises and scoring rules. " +
        "Available to the space organizer and its participants, who need it to fill in a result.",
      security: bearerSecurity,
      responses: {
        200: {
          description: "Template found",
          content: {
            "application/json": {
              schema: resolver(templateResponseSchema),
            },
          },
        },
        401: { description: "Not authenticated" },
        403: { description: "No access to this challenge" },
        404: { description: "Challenge or template not found" },
      },
    }),
    requireSpaceMember,
    validator("param", idParamSchema),
    async (c) => {
      const challenge = await loadChallengeForCaller(c.req.valid("param").id, c.var.caller);

      const [template] = await db.select().from(templates).where(eq(templates.id, challenge.templateId));
      if (!template) {
        throw new ApiError(404, "template_not_found");
      }
      return c.json(template, 200);
    }
  )
  .get(
    "/:id/results",
    describeRoute({
      operationId: "Get Challenge Results",
      tags: ["Challenges"],
      description:
        "Get the results of a challenge (leaderboard), each with the participant who submitted it, paged " +
        "optionally filtered by participant gender, age range or participant id, and reducible to each " +
        "participant's best attempt. Ordered by rank by default (the template decides whether high or low " +
        "scores rank first). Available to the space organizer and " +
        "its participants.",
      security: bearerSecurity,
      responses: {
        200: {
          description: "A page of challenge results",
          content: {
            "application/json": {
              schema: resolver(paginatedLeaderboardSchema),
            },
          },
        },
        400: { description: "Invalid query parameters" },
        401: { description: "Not authenticated" },
        403: { description: "No access to this challenge" },
        404: { description: "Challenge not found" },
      },
    }),
    requireSpaceMember,
    validator("param", idParamSchema),
    validator("query", leaderboardQuerySchema),
    async (c) => {
      const challenge = await loadChallengeForCaller(c.req.valid("param").id, c.var.caller);
      const query = c.req.valid("query");
      const config = await loadChallengeConfig(challenge);

      const exercise = config.exercises.find((e) => e.key === query.exercise);
      if (query.sort === "exercise" && !exercise) {
        throw new ApiError(400, "sort_needs_exercise");
      }

      // participantId is applied after ranking, so a single participant's rank stays meaningful.
      const filters = and(
        eq(challenge_results.challengeId, challenge.id),
        isNull(challenge_results.deletedAt),
        query.gender ? eq(participants.gender, query.gender) : undefined,
        query.minAge !== undefined ? gte(participants.age, query.minAge) : undefined,
        query.maxAge !== undefined ? lte(participants.age, query.maxAge) : undefined
      );

      const rows = await db
        .select({
          id: challenge_results.id,
          challengeId: challenge_results.challengeId,
          participantId: challenge_results.participantId,
          rawMetrics: challenge_results.rawMetrics,
          totalScore: challenge_results.totalScore,
          scores: challenge_results.scores,
          createdAt: challenge_results.createdAt,
          updatedAt: challenge_results.updatedAt,
          participantName: participants.name,
          participantAge: participants.age,
          participantGender: participants.gender,
        })
        .from(challenge_results)
        .innerJoin(participants, eq(participants.id, challenge_results.participantId))
        .where(filters)
        .orderBy(asc(challenge_results.createdAt));

      // Ranking and best-attempt selection need the whole filtered set, so paging happens here.
      const ranked = rankResults(config, rows, query.best === "true");
      const matching = query.participantId
        ? ranked.filter((entry) => entry.participantId === query.participantId)
        : ranked;
      const sorted = sortLeaderboard(matching, query.sort, query.order, exercise);

      return c.json(
        {
          items: sorted
            .slice(query.offset, query.offset + query.limit)
            .map((entry) => ({ ...entry, _links: { self: link(`/challenge-results/${entry.id}`) } })),
          total: matching.length,
          rankedTotal: ranked.length,
          limit: query.limit,
          offset: query.offset,
          _links: {
            ...pageLinks(c.req.url, query.limit, query.offset, matching.length),
            challenge: link(`/challenges/${challenge.id}`),
            template: link(`/challenges/${challenge.id}/template`),
          },
        },
        200
      );
    }
  )
  .post(
    "/:id/results",
    describeRoute({
      operationId: "Create Challenge Result",
      tags: ["Challenges"],
      description:
        "Submit a result for a challenge as the authenticated participant. Only while the challenge is open, " +
        "from its startDate up to its endDate.",
      security: bearerSecurity,
      responses: {
        201: {
          description: "Result created successfully",
          content: {
            "application/json": {
              schema: resolver(challengeResultResponseSchema),
            },
          },
        },
        400: { description: "Metrics do not match the challenge's template" },
        401: { description: "Not authenticated" },
        403: { description: "Participant role required, or challenge is not in the participant's space" },
        404: { description: "Challenge not found" },
        409: { description: "The challenge is not open for results" },
      },
    }),
    requireParticipant,
    validator("param", idParamSchema),
    validator("json", createChallengeResultSchema),
    async (c) => {
      const participant = c.var.participant;
      const challenge = await loadChallengeForCaller(c.req.valid("param").id, { kind: "participant", participant });
      assertChallengeOpen(challenge);

      const scored = await scoreSubmission(challenge, participant.id, c.req.valid("json").rawMetrics);

      const [created] = await db
        .insert(challenge_results)
        .values({ challengeId: challenge.id, participantId: participant.id, ...scored })
        .returning();

      return c.json(created, 201);
    }
  );

export default routes;
