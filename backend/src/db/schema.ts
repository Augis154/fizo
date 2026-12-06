import { sql } from "drizzle-orm";
import { isNull } from "drizzle-orm/sql/expressions/conditions";
import { pgEnum, snakeCase, uniqueIndex } from "drizzle-orm/pg-core";
import { uuid, varchar, text, boolean, timestamp, jsonb, integer, numeric } from "drizzle-orm/pg-core";

import { newChallengeShortId, newSpaceShortId } from "./short-id";
import type { RawMetrics, ScoreBreakdown, TemplateConfig } from "shared";

const table = snakeCase.table;

// Records are never removed by the API: deleting sets this, and every query skips those rows.
const deletedAt = () => timestamp({ withTimezone: true });


export const gender = pgEnum("gender", ["male", "female", "other"]);

export const userRole = pgEnum("user_role", ["organizer", "admin"]);

export const users = table(
  "user",
  {
    id: uuid().defaultRandom().primaryKey(),
    email: varchar({ length: 255 }).notNull(),
    passwordHash: text().notNull(),
    name: varchar({ length: 255 }).notNull(),
    role: userRole().default("organizer").notNull(),
    createdAt: timestamp().defaultNow().notNull(),
    deletedAt: deletedAt(),
  },
  // Only live accounts hold their email, so it can be registered again after the account is deleted.
  (t) => [uniqueIndex("user_email_unique").on(t.email).where(isNull(t.deletedAt))]
);

export const templates = table("template", {
  id: uuid().defaultRandom().primaryKey(),
  creatorId: uuid().references(() => users.id, { onDelete: "set null" }),
  title: varchar({ length: 255 }).notNull(),
  type: varchar({ length: 50 }).notNull(),
  isPublic: boolean().default(true).notNull(),
  config: jsonb().$type<TemplateConfig>().notNull(),
  // When the exercises or scoring rules last changed; results scored before then are frozen.
  configChangedAt: timestamp({ withTimezone: true }),
  createdAt: timestamp().defaultNow().notNull(),
  deletedAt: deletedAt(),
});

export const spaces = table("space", {
  id: uuid().defaultRandom().primaryKey(),
  organizerId: uuid()
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  shortId: varchar({ length: 32 }).notNull().unique().$defaultFn(newSpaceShortId),
  title: varchar({ length: 255 }).notNull(),
  createdAt: timestamp().defaultNow().notNull(),
  deletedAt: deletedAt(),
});

export const challenges = table(
  "challenge",
  {
    id: uuid().defaultRandom().primaryKey(),
    spaceId: uuid()
      .notNull()
      .references(() => spaces.id, { onDelete: "cascade" }),
    // The challenge's part of its share link, `/join/<space>/<challenge>`. Only unique within the space.
    shortId: varchar({ length: 6 }).notNull().$defaultFn(newChallengeShortId),
    templateId: uuid()
      .notNull()
      .references(() => templates.id),
    title: varchar({ length: 255 }).notNull(),
    startDate: timestamp({ withTimezone: true }).notNull(),
    endDate: timestamp({ withTimezone: true }).notNull(),
    createdAt: timestamp().defaultNow().notNull(),
    deletedAt: deletedAt(),
  },
  (t) => [uniqueIndex("challenge_space_short_id_unique").on(t.spaceId, t.shortId)]
);

export const participants = table(
  "participant",
  {
    id: uuid().defaultRandom().primaryKey(),
    spaceId: uuid()
      .notNull()
      .references(() => spaces.id, { onDelete: "cascade" }),
    name: varchar({ length: 255 }).notNull(),
    age: integer(),
    gender: gender(),
    createdAt: timestamp().defaultNow().notNull(),
  },
  // A participant is identified within a space by name alone, and rejoins by typing it again, so
  // names must be unique per space regardless of case.
  (t) => [uniqueIndex("participant_space_name_unique").on(t.spaceId, sql`lower(${t.name})`)]
);

export const refreshTokens = table("refresh_token", {
  id: uuid().defaultRandom().primaryKey(),
  token: varchar({ length: 64 }).notNull().unique(),
  userId: uuid().references(() => users.id, { onDelete: "cascade" }),
  participantId: uuid().references(() => participants.id, { onDelete: "cascade" }),
  expiresAt: timestamp({ withTimezone: true }).notNull(),
  createdAt: timestamp().defaultNow().notNull(),
});

export const challenge_results = table("challenge_result", {
  id: uuid().defaultRandom().primaryKey(),
  challengeId: uuid()
    .notNull()
    .references(() => challenges.id, { onDelete: "cascade" }),
  participantId: uuid()
    .notNull()
    .references(() => participants.id, { onDelete: "cascade" }),
  rawMetrics: jsonb().$type<RawMetrics>().notNull(),
  // Snapshot of how totalScore was reached, so editing a template cannot rewrite past results.
  scores: jsonb().$type<ScoreBreakdown>().notNull(),
  totalScore: numeric({ precision: 10, scale: 2 }).notNull(),
  createdAt: timestamp({ withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp({ withTimezone: true })
    .defaultNow()
    .$onUpdateFn(() => new Date())
    .notNull(),
  deletedAt: deletedAt(),
});
