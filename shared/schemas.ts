import * as v from "valibot";

import { ParticipantGender } from "./enums";
import { rawMetricsSchema, templateConfigSchema } from "./template";
import { scoreBreakdownSchema } from "./scoring";

export const uuidSchema = v.pipe(v.string(), v.uuid());
export const idParamSchema = v.object({ id: uuidSchema });
export const jsonObjectSchema = v.record(v.string(), v.unknown());

// Users
export const registerUserSchema = v.object({
  email: v.pipe(v.string(), v.email()),
  password: v.pipe(v.string(), v.minLength(8)),
  name: v.pipe(v.string(), v.minLength(1), v.maxLength(255)),
});

export const loginUserSchema = v.object({
  email: v.pipe(v.string(), v.email()),
  password: v.pipe(v.string(), v.minLength(8)),
});

export const userResponseSchema = v.object({
  id: uuidSchema,
  email: v.string(),
  name: v.string(),
  role: v.picklist(["organizer", "admin"]),
  createdAt: v.string(),
});

// Auth
export const tokenPairSchema = v.object({
  accessToken: v.string(),
  refreshToken: v.string(),
});

export const refreshTokenSchema = v.object({
  refreshToken: v.pipe(v.string(), v.minLength(1)),
});

export const authResponseSchema = v.object({
  user: userResponseSchema,
  ...tokenPairSchema.entries,
});

// Spaces
export const spaceShortIdParamSchema = v.object({
  shortId: v.pipe(v.string(), v.minLength(1)),
});

export const createSpaceSchema = v.object({
  title: v.pipe(v.string(), v.minLength(1), v.maxLength(255)),
});

export const updateSpaceSchema = v.partial(createSpaceSchema);

// Participants
export const joinSpaceSchema = v.object({
  name: v.pipe(v.string(), v.minLength(1), v.maxLength(255)),
  age: v.optional(v.number()),
  gender: v.optional(v.enum(ParticipantGender)),
});

/**
 * A participant may edit their own details. Age and gender matter because table-based scoring
 * brackets on them, and the join form cannot know which of a space's challenges need them.
 */
export const updateParticipantSchema = v.partial(
  v.object({
    name: v.pipe(v.string(), v.minLength(1), v.maxLength(255)),
    age: v.nullable(v.pipe(v.number(), v.minValue(1), v.maxValue(120))),
    gender: v.nullable(v.enum(ParticipantGender)),
  })
);

export const participantResponseSchema = v.object({
  id: uuidSchema,
  spaceId: uuidSchema,
  name: v.string(),
  age: v.nullable(v.number()),
  gender: v.nullable(v.enum(ParticipantGender)),
  createdAt: v.string(),
});

export const joinSpaceResponseSchema = v.object({
  participant: participantResponseSchema,
  ...tokenPairSchema.entries,
  /**
   * `true` when the name matched a participant who had already joined, so the caller is being
   * handed back their existing identity and results rather than a new one.
   */
  rejoined: v.boolean(),
});

export const publicSpaceResponseSchema = v.object({
  shortId: v.string(),
  title: v.string(),
});

export const joinChallengeParamSchema = v.object({
  shortId: v.pipe(v.string(), v.minLength(1)),
  /** The challenge's short code. */
  challenge: v.pipe(v.string(), v.minLength(1), v.maxLength(32)),
});

/** What the join page for one challenge needs: the names, and which details scoring depends on. */
export const publicChallengeResponseSchema = v.object({
  shortId: v.string(),
  spaceTitle: v.string(),
  challengeId: uuidSchema,
  challengeTitle: v.string(),
  /** Derived from its dates, so the join page can send people on to the right place. */
  status: v.picklist(["upcoming", "active", "finished"]),
  requiresAge: v.boolean(),
  requiresGender: v.boolean(),
});

export const spaceResponseSchema = v.object({
  id: uuidSchema,
  organizerId: uuidSchema,
  shortId: v.string(),
  title: v.string(),
  createdAt: v.string(),
});

// Templates
export const createTemplateSchema = v.object({
  title: v.pipe(v.string(), v.minLength(1), v.maxLength(255)),
  type: v.pipe(v.string(), v.minLength(1), v.maxLength(50)),
  isPublic: v.boolean(),
  config: templateConfigSchema,
});

export const updateTemplateSchema = v.partial(createTemplateSchema);

export const templateResponseSchema = v.object({
  id: uuidSchema,
  creatorId: v.nullable(uuidSchema),
  title: v.string(),
  type: v.string(),
  isPublic: v.boolean(),
  config: templateConfigSchema,
  /** When the exercises or scoring rules last changed; `null` if never. */
  configChangedAt: v.nullable(v.string()),
  createdAt: v.string(),
});

// Challenges

/** An exact instant. A bare date or a time without an offset would mean different moments in different zones. */
const instantSchema = v.pipe(
  v.string(),
  v.isoTimestamp("Use an ISO timestamp with a time zone, e.g. 2026-12-01T00:00:00+02:00"),
  v.toDate()
);

export const createChallengeSchema = v.object({
  templateId: uuidSchema,
  title: v.pipe(v.string(), v.minLength(1), v.maxLength(255)),
  startDate: instantSchema,
  endDate: instantSchema,
});

export const updateChallengeSchema = v.partial(createChallengeSchema);

export const challengeResponseSchema = v.object({
  id: uuidSchema,
  spaceId: uuidSchema,
  shortId: v.string(),
  templateId: uuidSchema,
  title: v.string(),
  startDate: v.date(),
  endDate: v.date(),
  createdAt: v.string(),
});

// Hypermedia
export const linkSchema = v.object({ href: v.string() });

export const challengeWithLinksSchema = v.object({
  ...challengeResponseSchema.entries,
  _links: v.object({ self: linkSchema, space: linkSchema, template: linkSchema, results: linkSchema }),
});

// Challenge Results
export const createChallengeResultSchema = v.object({
  rawMetrics: rawMetricsSchema,
});

export const updateChallengeResultSchema = v.partial(createChallengeResultSchema);

export const challengeResultResponseSchema = v.object({
  id: uuidSchema,
  challengeId: uuidSchema,
  participantId: uuidSchema,
  rawMetrics: rawMetricsSchema,
  /** Numeric column, so it comes back as a string. */
  totalScore: v.string(),
  /** Snapshot of the per-exercise points as scored at submission time. */
  scores: scoreBreakdownSchema,
  createdAt: v.string(),
  updatedAt: v.string(),
});

/** A leaderboard row: a result plus the participant it belongs to. */
export const leaderboardEntrySchema = v.object({
  ...challengeResultResponseSchema.entries,
  participantName: v.string(),
  participantAge: v.nullable(v.number()),
  participantGender: v.nullable(v.enum(ParticipantGender)),
});

// Paging and filtering of the leaderboard (query strings arrive as text, hence the conversions).
const intParam = (min: number, max: number) =>
  v.pipe(
    v.string(),
    v.regex(/^\d+$/, "Must be a non-negative integer"),
    v.transform(Number),
    v.minValue(min),
    v.maxValue(max)
  );

export const MAX_PAGE_SIZE = 100;

export const leaderboardQuerySchema = v.object({
  limit: v.optional(intParam(1, MAX_PAGE_SIZE), "20"),
  offset: v.optional(intParam(0, 1_000_000), "0"),
  gender: v.optional(v.enum(ParticipantGender)),
  minAge: v.optional(intParam(0, 150)),
  maxAge: v.optional(intParam(0, 150)),
  participantId: v.optional(uuidSchema),
  // Keep only each participant's best attempt.
  best: v.optional(v.picklist(["true", "false"]), "false"),
  // `rank` is best first by the template's own rule; `exercise` sorts by the exercise named below.
  sort: v.optional(v.picklist(["rank", "score", "name", "createdAt", "exercise"]), "rank"),
  exercise: v.optional(v.string()),
  order: v.optional(v.picklist(["asc", "desc"])),
});

export const rankedLeaderboardEntrySchema = v.object({
  ...leaderboardEntrySchema.entries,
  // Position among all entries matching the gender, age and best filters.
  rank: v.number(),
  _links: v.object({ self: linkSchema }),
});

export const paginatedLeaderboardSchema = v.object({
  items: v.array(rankedLeaderboardEntrySchema),
  total: v.number(),
  // Number of ranked entries, ignoring the participantId filter and paging.
  rankedTotal: v.number(),
  limit: v.number(),
  offset: v.number(),
  // `prev` and `next` are left out when there is no such page.
  _links: v.object({
    self: linkSchema,
    prev: v.optional(linkSchema),
    next: v.optional(linkSchema),
    challenge: linkSchema,
    template: linkSchema,
  }),
});
