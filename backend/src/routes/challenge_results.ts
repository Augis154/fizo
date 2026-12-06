import { Hono } from "hono";

import * as v from "valibot";
import { validator, resolver, describeRoute } from "hono-openapi";

import db, { challenge_results } from "../db";
import { and, eq, isNull } from "drizzle-orm/sql/expressions/conditions";
import { challengeStatus, idParamSchema, updateChallengeResultSchema, challengeResultResponseSchema } from "shared";
import { bearerSecurity, loadChallengeForCaller, requireAdmin, requireSpaceMember, type Caller } from "../auth";
import { assertChallengeOpen, assertTemplateUnchanged, scoreSubmission } from "../scoring";
import { ApiError } from "../errors";

const loadResultForCaller = async (resultId: string, caller: Caller) => {
  const [result] = await db
    .select()
    .from(challenge_results)
    .where(and(eq(challenge_results.id, resultId), isNull(challenge_results.deletedAt)));
  if (!result) {
    throw new ApiError(404, "result_not_found");
  }
  const challenge = await loadChallengeForCaller(result.challengeId, caller);
  return { result, challenge };
};

const routes = new Hono()
  .get(
    "/",
    describeRoute({
      operationId: "Get All Challenge Results",
      tags: ["Challenges Results", "Admin"],
      description: "Get all challenge results (admin only). Others use GET /challenges/:id/results.",
      security: bearerSecurity,
      responses: {
        200: {
          description: "A list of challenge results",
          content: {
            "application/json": {
              schema: resolver(v.array(challengeResultResponseSchema)),
            },
          },
        },
        401: { description: "Not authenticated" },
        403: { description: "Admin role required" },
      },
    }),
    requireAdmin,
    async (c) => {
      return c.json(await db.select().from(challenge_results).where(isNull(challenge_results.deletedAt)), 200);
    }
  )
  .get(
    "/:id",
    describeRoute({
      operationId: "Get Challenge Result",
      tags: ["Challenges Results"],
      description: "Get a challenge result by its ID. Available to the space organizer and its participants.",
      security: bearerSecurity,
      responses: {
        200: {
          description: "Challenge result found",
          content: {
            "application/json": {
              schema: resolver(challengeResultResponseSchema),
            },
          },
        },
        401: { description: "Not authenticated" },
        403: { description: "No access to this result" },
        404: { description: "Challenge result not found" },
      },
    }),
    requireSpaceMember,
    validator("param", idParamSchema),
    async (c) => {
      const { result } = await loadResultForCaller(c.req.valid("param").id, c.var.caller);
      return c.json(result, 200);
    }
  )
  .patch(
    "/:id",
    describeRoute({
      operationId: "Update Challenge Result",
      tags: ["Challenges Results"],
      description:
        "Update and re-score a result. Allowed for the participant who submitted it, while the challenge is open, " +
        "and for the space organizer at any time. Nobody can once the template's config has changed.",
      security: bearerSecurity,
      responses: {
        200: {
          description: "Challenge result updated successfully",
          content: {
            "application/json": {
              schema: resolver(challengeResultResponseSchema),
            },
          },
        },
        400: { description: "Metrics do not match the challenge's template" },
        401: { description: "Not authenticated" },
        403: { description: "No permission to update this result" },
        404: { description: "Challenge result not found" },
        409: { description: "The challenge is not open to the participant, or its template has changed" },
      },
    }),
    requireSpaceMember,
    validator("param", idParamSchema),
    validator("json", updateChallengeResultSchema),
    async (c) => {
      const caller = c.var.caller;
      const { result, challenge } = await loadResultForCaller(c.req.valid("param").id, caller);
      if (caller.kind === "participant" && result.participantId !== caller.participant.id) {
        throw new ApiError(403, "result_update_not_own");
      }

      const { rawMetrics } = c.req.valid("json");
      if (rawMetrics === undefined) {
        return c.json(result, 200);
      }
      // Organizers correct results after a challenge has closed, so only participants are held to it.
      if (caller.kind === "participant") {
        assertChallengeOpen(challenge);
      }
      await assertTemplateUnchanged(challenge, result);

      const scored = await scoreSubmission(challenge, result.participantId, rawMetrics);

      const [updated] = await db
        .update(challenge_results)
        .set(scored)
        .where(eq(challenge_results.id, result.id))
        .returning();
      return c.json(updated, 200);
    }
  )
  .delete(
    "/:id",
    describeRoute({
      operationId: "Delete Challenge Result",
      tags: ["Challenges Results"],
      description:
        "Delete a result. Allowed for the participant who submitted it, until the challenge finishes, " +
        "and for the space organizer at any time.",
      security: bearerSecurity,
      responses: {
        204: { description: "Challenge result deleted successfully" },
        401: { description: "Not authenticated" },
        403: { description: "No permission to delete this result" },
        404: { description: "Challenge result not found" },
        409: { description: "The challenge has finished, so a participant can no longer delete the result" },
      },
    }),
    requireSpaceMember,
    validator("param", idParamSchema),
    async (c) => {
      const caller = c.var.caller;
      const { result, challenge } = await loadResultForCaller(c.req.valid("param").id, caller);
      if (caller.kind === "participant" && result.participantId !== caller.participant.id) {
        throw new ApiError(403, "result_delete_not_own");
      }
      // The final standings are the participants' to keep as they are; the organizer may still remove an entry.
      if (caller.kind === "participant" && challengeStatus(challenge) === "finished") {
        throw new ApiError(409, "challenge_finished");
      }

      await db.update(challenge_results).set({ deletedAt: new Date() }).where(eq(challenge_results.id, result.id));
      return c.body(null, 204);
    }
  );

export default routes;
